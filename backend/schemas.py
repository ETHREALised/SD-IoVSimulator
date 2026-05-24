from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional, List


# ===== Auth Schemas =====
class UserRegister(BaseModel):
    username: str
    email: EmailStr
    password: str


class UserLogin(BaseModel):
    username: str
    password: str


class UserResponse(BaseModel):
    id: int
    username: str
    email: str
    balance: float
    total_games: int
    total_violations: int
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse


# ===== Vehicle Schemas =====
class VehicleBase(BaseModel):
    vehicle_type: str
    vehicle_name: str
    price: float


class VehicleCreate(VehicleBase):
    pass


class VehicleResponse(VehicleBase):
    id: int
    user_id: int
    is_selected: bool
    purchased_at: datetime

    class Config:
        from_attributes = True


# ===== Challan Schemas =====
class ChallanBase(BaseModel):
    violation_type: str
    amount: float
    scenario_description: str


class ChallanCreate(ChallanBase):
    pass


class ChallanResponse(ChallanBase):
    id: int
    user_id: int
    is_paid: bool
    created_at: datetime
    paid_at: Optional[datetime]

    class Config:
        from_attributes = True


class ChallanPayRequest(BaseModel):
    challan_id: int


# ===== Stats Schemas =====
class StatsResponse(BaseModel):
    id: int
    user_id: int
    total_games_played: int
    total_violations: int
    total_fines_paid: float
    correct_actions: int
    wrong_actions: int
    vehicles_owned: int
    updated_at: datetime

    class Config:
        from_attributes = True


# ===== Game Scenario Schemas =====
class ScenarioResponse(BaseModel):
    scenario_id: int
    scenario_type: str
    message: str
    correct_action: str
    description: str


class ActionSubmission(BaseModel):
    scenario_id: int
    action: str
    vehicle_id: int


class ActionResult(BaseModel):
    success: bool
    message: str
    action_taken: str
    correct_action: str
    challan_generated: bool
    challan_amount: Optional[float] = None
    challan_id: Optional[int] = None
    points_earned: int


class SimulationEventSubmission(BaseModel):
    event_type: str
    description: str
    action_taken: str
    success: bool
    points_earned: int = 0
    violation_type: Optional[str] = None
    challan_amount: Optional[float] = None


class SimulationEventResult(BaseModel):
    success: bool
    message: str
    challan_generated: bool
    challan_amount: Optional[float] = None
    challan_id: Optional[int] = None
    points_earned: int
    coins_earned: float = 0
    balance_after_event: float


class GameSession(BaseModel):
    session_id: int
    user_id: int
    started_at: datetime
    total_scenarios: int
    correct_actions: int
    wrong_actions: int
    total_fines: float


class GameEndResponse(BaseModel):
    session_id: int
    total_scenarios_completed: int
    correct_actions: int
    wrong_actions: int
    total_fines_generated: float
    points_earned: int
    coins_earned: float
    balance_after_game: float
    message: str


# ===== Dashboard Schemas =====
class DashboardResponse(BaseModel):
    user: UserResponse
    stats: StatsResponse
    active_vehicles: List[VehicleResponse]
    pending_challans: List[ChallanResponse]
    balance: float
    next_game_ready: bool
    pending_challan_amount: float
    start_block_reason: Optional[str] = None
