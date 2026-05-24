from sqlalchemy.orm import Session
from sqlalchemy import and_
from models import User, Vehicle, Challan, Stats
from schemas import UserRegister, UserLogin, VehicleCreate, ChallanPayRequest
from utils import hash_password, verify_password, create_access_token
from config import VEHICLE_PRICES, INITIAL_BALANCE
from datetime import datetime


class AuthService:
    """Authentication and user management"""

    @staticmethod
    def register_user(db: Session, user_register: UserRegister):
        """Register a new user"""
        # Check if user already exists
        existing_user = db.query(User).filter(
            User.username == user_register.username
        ).first()
        if existing_user:
            raise ValueError("Username already exists")

        existing_email = db.query(User).filter(
            User.email == user_register.email
        ).first()
        if existing_email:
            raise ValueError("Email already exists")

        # Create new user
        hashed_password = hash_password(user_register.password)
        new_user = User(
            username=user_register.username,
            email=user_register.email,
            hashed_password=hashed_password,
            balance=INITIAL_BALANCE,
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)

        # Create stats entry
        stats = Stats(user_id=new_user.id)
        db.add(stats)
        db.commit()

        return new_user

    @staticmethod
    def login_user(db: Session, user_login: UserLogin):
        """Login a user and return token"""
        user = db.query(User).filter(User.username == user_login.username).first()

        if not user or not verify_password(user_login.password, user.hashed_password):
            raise ValueError("Invalid username or password")

        # Create JWT token
        access_token = create_access_token(data={"sub": str(user.id)})

        return {
            "access_token": access_token,
            "token_type": "bearer",
            "user": user,
        }

    @staticmethod
    def get_user_by_id(db: Session, user_id: int):
        """Get user by ID"""
        return db.query(User).filter(User.id == user_id).first()


class VehicleService:
    """Vehicle management"""

    @staticmethod
    def get_user_vehicles(db: Session, user_id: int):
        """Get all vehicles owned by user"""
        return db.query(Vehicle).filter(Vehicle.user_id == user_id).all()

    @staticmethod
    def buy_vehicle(db: Session, user_id: int, vehicle_type: str):
        """Buy a vehicle"""
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise ValueError("User not found")

        # Check if vehicle type exists
        if vehicle_type not in VEHICLE_PRICES:
            raise ValueError(f"Vehicle type '{vehicle_type}' not found")

        price = VEHICLE_PRICES[vehicle_type]

        # Check if user has enough balance
        if user.balance < price:
            raise ValueError(f"Insufficient balance. Required: {price}, Available: {user.balance}")

        # Deduct balance
        user.balance -= price

        # Create vehicle
        vehicle_name = f"{vehicle_type.replace('_', ' ').title()}"
        new_vehicle = Vehicle(
            user_id=user_id,
            vehicle_type=vehicle_type,
            vehicle_name=vehicle_name,
            price=price,
        )
        db.add(new_vehicle)

        # Update stats
        stats = db.query(Stats).filter(Stats.user_id == user_id).first()
        if stats:
            stats.vehicles_owned += 1

        db.commit()
        db.refresh(new_vehicle)
        return new_vehicle

    @staticmethod
    def select_vehicle(db: Session, user_id: int, vehicle_id: int):
        """Select a vehicle for gameplay"""
        # Deselect all user's vehicles
        db.query(Vehicle).filter(Vehicle.user_id == user_id).update({"is_selected": False})

        # Select the specified vehicle
        vehicle = db.query(Vehicle).filter(
            and_(Vehicle.id == vehicle_id, Vehicle.user_id == user_id)
        ).first()

        if not vehicle:
            raise ValueError("Vehicle not found")

        vehicle.is_selected = True
        db.commit()
        db.refresh(vehicle)
        return vehicle

    @staticmethod
    def get_available_vehicles():
        """Get all available vehicles for purchase"""
        return [
            {
                "id": 1,
                "vehicle_type": "basic_sedan",
                "vehicle_name": "Basic Sedan",
                "price": VEHICLE_PRICES["basic_sedan"],
                "description": "A reliable and fuel-efficient sedan",
            },
            {
                "id": 2,
                "vehicle_type": "sports_car",
                "vehicle_name": "Sports Car",
                "price": VEHICLE_PRICES["sports_car"],
                "description": "High-performance sports vehicle",
            },
            {
                "id": 3,
                "vehicle_type": "suv",
                "vehicle_name": "SUV",
                "price": VEHICLE_PRICES["suv"],
                "description": "Spacious and comfortable SUV",
            },
            {
                "id": 4,
                "vehicle_type": "electric_car",
                "vehicle_name": "Electric Car",
                "price": VEHICLE_PRICES["electric_car"],
                "description": "Eco-friendly electric vehicle",
            },
        ]


class ChallanService:
    """Challan management"""

    @staticmethod
    def get_user_challans(db: Session, user_id: int, only_pending: bool = False):
        """Get challans for user"""
        query = db.query(Challan).filter(Challan.user_id == user_id)
        if only_pending:
            query = query.filter(Challan.is_paid == False)
        return query.all()

    @staticmethod
    def get_pending_amount(db: Session, user_id: int) -> float:
        """Get total pending challan amount"""
        challans = db.query(Challan).filter(
            and_(Challan.user_id == user_id, Challan.is_paid == False)
        ).all()
        return sum(c.amount for c in challans)

    @staticmethod
    def has_pending_challans(db: Session, user_id: int) -> bool:
        """Check whether the user still has unpaid challans."""
        return (
            db.query(Challan)
            .filter(and_(Challan.user_id == user_id, Challan.is_paid == False))
            .first()
            is not None
        )

    @staticmethod
    def pay_challan(db: Session, user_id: int, challan_id: int):
        """Pay a challan"""
        challan = db.query(Challan).filter(
            and_(Challan.id == challan_id, Challan.user_id == user_id)
        ).first()

        if not challan:
            raise ValueError("Challan not found")

        if challan.is_paid:
            raise ValueError("Challan already paid")

        user = db.query(User).filter(User.id == user_id).first()
        if user.balance < challan.amount:
            raise ValueError("Insufficient balance to pay challan")

        # Deduct from balance
        user.balance -= challan.amount

        # Mark as paid
        challan.is_paid = True
        challan.paid_at = datetime.utcnow()

        # Update stats
        stats = db.query(Stats).filter(Stats.user_id == user_id).first()
        if stats:
            stats.total_fines_paid += challan.amount

        db.commit()
        return challan

    @staticmethod
    def create_challan(
        db: Session,
        user_id: int,
        violation_type: str,
        amount: float,
        scenario_description: str,
    ):
        """Create a new challan"""
        challan = Challan(
            user_id=user_id,
            violation_type=violation_type,
            amount=amount,
            scenario_description=scenario_description,
        )
        db.add(challan)

        # Update user violation count
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user.total_violations += 1

        # Update stats
        stats = db.query(Stats).filter(Stats.user_id == user_id).first()
        if stats:
            stats.total_violations += 1

        db.commit()
        db.refresh(challan)
        return challan


class StatsService:
    """Statistics and dashboard"""

    @staticmethod
    def get_user_stats(db: Session, user_id: int):
        """Get user statistics"""
        return db.query(Stats).filter(Stats.user_id == user_id).first()

    @staticmethod
    def update_game_stats(
        db: Session,
        user_id: int,
        correct_actions: int,
        wrong_actions: int,
    ):
        """Update statistics after game completion"""
        stats = db.query(Stats).filter(Stats.user_id == user_id).first()
        user = db.query(User).filter(User.id == user_id).first()

        if stats:
            stats.total_games_played += 1
            stats.correct_actions += correct_actions
            stats.wrong_actions += wrong_actions

        if user:
            user.total_games += 1

        db.commit()

    @staticmethod
    def reward_user_balance(db: Session, user_id: int, amount: float):
        """Credit the user for successful simulation clears."""
        user = db.query(User).filter(User.id == user_id).first()
        if not user:
            raise ValueError("User not found")

        user.balance += amount
        db.commit()
        db.refresh(user)
        return user

    @staticmethod
    def get_dashboard_data(db: Session, user_id: int):
        """Get complete dashboard data"""
        user = db.query(User).filter(User.id == user_id).first()
        stats = db.query(Stats).filter(Stats.user_id == user_id).first()
        
        # Create stats if not exists
        if not stats:
            stats = Stats(user_id=user_id)
            db.add(stats)
            db.commit()
            db.refresh(stats)
        
        vehicles = db.query(Vehicle).filter(Vehicle.user_id == user_id).all()
        pending_challans = db.query(Challan).filter(
            and_(Challan.user_id == user_id, Challan.is_paid == False)
        ).all()
        pending_amount = sum(c.amount for c in pending_challans)
        can_recover_by_driving = pending_amount > 0 and user.balance < pending_amount
        has_vehicle = len(vehicles) > 0

        return {
            "user": user,
            "stats": stats,
            "vehicles": vehicles,
            "pending_challans": pending_challans,
            "pending_amount": pending_amount,
            "next_game_ready": has_vehicle and (pending_amount == 0 or can_recover_by_driving),
            "start_block_reason": (
                f"Pay Rs {pending_amount:.0f} in pending challans before starting the next drive."
                if pending_amount > 0 and not can_recover_by_driving
                else None
            ),
        }
