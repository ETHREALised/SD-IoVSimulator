from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.orm import Session
from datetime import datetime, timedelta

from database import init_db, get_db
from schemas import (
    UserRegister,
    UserLogin,
    TokenResponse,
    UserResponse,
    VehicleResponse,
    ChallanResponse,
    StatsResponse,
    DashboardResponse,
    ScenarioResponse,
    ActionSubmission,
    ActionResult,
    SimulationEventSubmission,
    SimulationEventResult,
    GameEndResponse,
)
from services import AuthService, VehicleService, ChallanService, StatsService
from scenario_engine import ScenarioEngine
from rule_engine import RuleEngine
from utils import decode_access_token
from config import APP_NAME, DEBUG, HOST, PORT

# Initialize database
init_db()

# Create FastAPI app
app = FastAPI(
    title=APP_NAME,
    description="A smart driving simulator with SDN-like controller",
    version="1.0.0",
)

# Setup CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Security
security = HTTPBearer()

# Game state (in-memory for simplicity)
game_sessions = {}
scenario_engine = ScenarioEngine()
rule_engine = RuleEngine()


# ===== Helper Functions =====
def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security), db: Session = Depends(get_db)):
    """Get current authenticated user from JWT token"""
    token = credentials.credentials
    payload = decode_access_token(token)

    if payload is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication credentials",
        )

    user_id = int(payload.get("sub"))
    user = AuthService.get_user_by_id(db, user_id)

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )

    return user


# ===== Authentication Routes =====
@app.post("/register", response_model=TokenResponse)
def register(user_register: UserRegister, db: Session = Depends(get_db)):
    """Register a new user"""
    try:
        user = AuthService.register_user(db, user_register)
        access_token = create_token({"sub": str(user.id)})
        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": UserResponse.model_validate(user),
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/login", response_model=TokenResponse)
def login(user_login: UserLogin, db: Session = Depends(get_db)):
    """Login a user"""
    try:
        result = AuthService.login_user(db, user_login)
        return {
            "access_token": result["access_token"],
            "token_type": "bearer",
            "user": UserResponse.model_validate(result["user"]),
        }
    except ValueError as e:
        raise HTTPException(status_code=401, detail=str(e))


@app.get("/me", response_model=UserResponse)
def get_current_user_info(current_user = Depends(get_current_user)):
    """Get current user info"""
    return UserResponse.model_validate(current_user)


# ===== Game Routes =====
@app.post("/start-game")
def start_game(current_user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Start a new game session"""
    pending_amount = ChallanService.get_pending_amount(db, current_user.id)
    recovery_mode = pending_amount > 0 and current_user.balance < pending_amount
    if pending_amount > 0 and current_user.balance >= pending_amount:
        raise HTTPException(
            status_code=400,
            detail=f"Pay your pending challans first. Outstanding amount: Rs {pending_amount:.0f}",
        )

    # Check if user has a selected vehicle
    vehicles = VehicleService.get_user_vehicles(db, current_user.id)
    selected_vehicle = next((v for v in vehicles if v.is_selected), None)

    if not selected_vehicle and len(vehicles) == 0:
        raise HTTPException(
            status_code=400,
            detail="Please buy a vehicle first",
        )

    if not selected_vehicle and len(vehicles) > 0:
        # Auto-select first vehicle
        selected_vehicle = VehicleService.select_vehicle(db, current_user.id, vehicles[0].id)

    # Create game session
    session_id = len(game_sessions) + 1
    game_sessions[session_id] = {
        "user_id": current_user.id,
        "vehicle_id": selected_vehicle.id,
        "started_at": datetime.utcnow(),
        "scenarios_completed": 0,
        "correct_actions": 0,
        "wrong_actions": 0,
        "total_fines": 0,
        "points_earned": 0,
        "coins_earned": 0,
    }

    # Generate first scenario
    scenario = scenario_engine.generate_scenario()

    return {
        "session_id": session_id,
        "vehicle_id": selected_vehicle.id,
        "message": "Game started! Respond to traffic scenarios.",
        "recovery_mode": recovery_mode,
        "pending_amount": pending_amount,
        "first_scenario": scenario,
    }


@app.get("/get-scenario/{session_id}", response_model=ScenarioResponse)
def get_scenario(session_id: int):
    """Get current scenario for a game session"""
    if session_id not in game_sessions:
        raise HTTPException(status_code=404, detail="Game session not found")

    scenario = scenario_engine.get_current_scenario()
    if not scenario:
        scenario = scenario_engine.generate_scenario()

    return scenario


@app.post("/submit-action/{session_id}", response_model=ActionResult)
def submit_action(
    session_id: int,
    action_submission: ActionSubmission,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Submit action for current scenario"""
    if session_id not in game_sessions:
        raise HTTPException(status_code=404, detail="Game session not found")

    session = game_sessions[session_id]

    if session["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    # Validate action
    if not rule_engine.validate_action(action_submission.action):
        raise HTTPException(status_code=400, detail="Invalid action")

    # Get current scenario
    scenario = scenario_engine.get_current_scenario()
    if not scenario:
        raise HTTPException(status_code=400, detail="No active scenario")

    # Evaluate action
    evaluation = rule_engine.evaluate_action(scenario, action_submission.action)

    # Update session
    session["scenarios_completed"] += 1
    session["points_earned"] += evaluation.points_earned

    if evaluation.is_correct:
        session["correct_actions"] += 1
    else:
        session["wrong_actions"] += 1

    # Generate challan if needed
    challan_id = None
    if evaluation.challan_generated:
        challan = ChallanService.create_challan(
            db,
            current_user.id,
            evaluation.violation_type,
            evaluation.challan_amount,
            scenario.get("description"),
        )
        session["total_fines"] += evaluation.challan_amount
        challan_id = challan.id

    # Generate next scenario
    next_scenario = scenario_engine.generate_scenario()

    return ActionResult(
        success=evaluation.is_correct,
        message=evaluation.message,
        action_taken=action_submission.action,
        correct_action=scenario.get("correct_action"),
        challan_generated=evaluation.challan_generated,
        challan_amount=evaluation.challan_amount if evaluation.challan_generated else None,
        challan_id=challan_id,
        points_earned=int(evaluation.points_earned),
    )


@app.post("/simulation-event/{session_id}", response_model=SimulationEventResult)
def submit_simulation_event(
    session_id: int,
    event_submission: SimulationEventSubmission,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Record a real-time simulation event and generate challans when needed."""
    if session_id not in game_sessions:
        raise HTTPException(status_code=404, detail="Game session not found")

    session = game_sessions[session_id]

    if session["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    session["scenarios_completed"] += 1
    session["points_earned"] += event_submission.points_earned
    coins_earned = 0

    if event_submission.success:
        session["correct_actions"] += 1
        coins_earned = max(20, round(max(event_submission.points_earned, 0) * 0.45, 2))
        credited_user = StatsService.reward_user_balance(db, current_user.id, coins_earned)
        session["coins_earned"] += coins_earned
    else:
        session["wrong_actions"] += 1
        credited_user = current_user

    challan_id = None
    challan_amount = None

    if (
        not event_submission.success
        and event_submission.violation_type
        and event_submission.challan_amount
        and event_submission.challan_amount > 0
    ):
        challan = ChallanService.create_challan(
            db,
            current_user.id,
            event_submission.violation_type,
            event_submission.challan_amount,
            event_submission.description,
        )
        challan_id = challan.id
        challan_amount = challan.amount
        session["total_fines"] += challan.amount

    outcome = "cleared" if event_submission.success else "violation logged"
    message = f"{event_submission.event_type}: {outcome}. {event_submission.action_taken}"

    return SimulationEventResult(
        success=event_submission.success,
        message=message,
        challan_generated=challan_id is not None,
        challan_amount=challan_amount,
        challan_id=challan_id,
        points_earned=event_submission.points_earned,
        coins_earned=coins_earned,
        balance_after_event=credited_user.balance,
    )


@app.post("/end-game/{session_id}", response_model=GameEndResponse)
def end_game(
    session_id: int,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """End game session and update stats"""
    if session_id not in game_sessions:
        raise HTTPException(status_code=404, detail="Game session not found")

    session = game_sessions[session_id]

    if session["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Unauthorized")

    # Update user stats
    StatsService.update_game_stats(
        db,
        current_user.id,
        session["correct_actions"],
        session["wrong_actions"],
    )

    # Refresh user to get updated balance
    db.refresh(current_user)

    # Clean up session
    del game_sessions[session_id]
    scenario_engine.reset()

    return GameEndResponse(
        session_id=session_id,
        total_scenarios_completed=session["scenarios_completed"],
        correct_actions=session["correct_actions"],
        wrong_actions=session["wrong_actions"],
        total_fines_generated=session["total_fines"],
        points_earned=session["points_earned"],
        coins_earned=session["coins_earned"],
        balance_after_game=current_user.balance,
        message="Game ended! Check your dashboard for details.",
    )


# ===== Vehicle Routes =====
@app.get("/vehicles", response_model=list[VehicleResponse])
def get_vehicles(current_user = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get user's vehicles"""
    vehicles = VehicleService.get_user_vehicles(db, current_user.id)
    return [VehicleResponse.model_validate(v) for v in vehicles]


@app.get("/available-vehicles")
def get_available_vehicles():
    """Get all available vehicles for purchase"""
    return VehicleService.get_available_vehicles()


@app.post("/buy-vehicle/{vehicle_type}", response_model=VehicleResponse)
def buy_vehicle(
    vehicle_type: str,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Buy a vehicle"""
    try:
        vehicle = VehicleService.buy_vehicle(db, current_user.id, vehicle_type)
        db.refresh(current_user)
        return VehicleResponse.model_validate(vehicle)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/select-vehicle/{vehicle_id}", response_model=VehicleResponse)
def select_vehicle(
    vehicle_id: int,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Select a vehicle for gameplay"""
    try:
        vehicle = VehicleService.select_vehicle(db, current_user.id, vehicle_id)
        return VehicleResponse.model_validate(vehicle)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ===== Challan Routes =====
@app.get("/challans", response_model=list[ChallanResponse])
def get_challans(
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get user's challans"""
    challans = ChallanService.get_user_challans(db, current_user.id)
    return [ChallanResponse.model_validate(c) for c in challans]


@app.get("/challans/pending")
def get_pending_challans(
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get pending challans"""
    pending_amount = ChallanService.get_pending_amount(db, current_user.id)
    challans = ChallanService.get_user_challans(db, current_user.id, only_pending=True)

    return {
        "pending_count": len(challans),
        "pending_amount": pending_amount,
        "challans": [ChallanResponse.model_validate(c) for c in challans],
    }


@app.post("/pay-challan/{challan_id}", response_model=ChallanResponse)
def pay_challan(
    challan_id: int,
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Pay a challan"""
    try:
        challan = ChallanService.pay_challan(db, current_user.id, challan_id)
        db.refresh(current_user)
        return ChallanResponse.model_validate(challan)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


# ===== Dashboard Routes =====
@app.get("/dashboard", response_model=DashboardResponse)
def get_dashboard(
    current_user = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get user dashboard data"""
    dashboard_data = StatsService.get_dashboard_data(db, current_user.id)

    return DashboardResponse(
        user=UserResponse.model_validate(dashboard_data["user"]),
        stats=StatsResponse.model_validate(dashboard_data["stats"]),
        active_vehicles=[VehicleResponse.model_validate(v) for v in dashboard_data["vehicles"]],
        pending_challans=[ChallanResponse.model_validate(c) for c in dashboard_data["pending_challans"]],
        balance=dashboard_data["user"].balance,
        next_game_ready=dashboard_data["next_game_ready"],
        pending_challan_amount=dashboard_data["pending_amount"],
        start_block_reason=dashboard_data["start_block_reason"],
    )


# ===== Health Check =====
@app.get("/")
def root():
    """Helpful root endpoint for local development."""
    return {
        "app": APP_NAME,
        "status": "ok",
        "docs_url": "/docs",
        "health_url": "/health",
        "message": "Backend is running. Open /docs for the API reference.",
    }


@app.get("/health")
def health_check():
    """Health check endpoint"""
    return {"status": "ok", "message": "SD-IOV Smart Driving Simulator is running"}


# ===== Utility Functions =====
def create_token(data: dict):
    """Create JWT token"""
    from utils import create_access_token
    return create_access_token(data)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host=HOST, port=PORT, reload=DEBUG)
