from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from config import DATABASE_URL, INITIAL_BALANCE, VEHICLE_PRICES
from models import Base, User, Vehicle

# Create SQLite engine
engine = create_engine(
    DATABASE_URL,
    connect_args={"check_same_thread": False} if "sqlite" in DATABASE_URL else {},
)

# Create session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def init_db():
    """Initialize database tables."""
    Base.metadata.create_all(bind=engine)
    _repair_existing_users()
    print("[OK] Database tables created successfully.")


def get_db():
    """Dependency to get database session."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def _repair_existing_users():
    """Make older local-dev accounts playable after balance changes."""
    db = SessionLocal()
    try:
        cheapest_vehicle_price = min(VEHICLE_PRICES.values())
        users = db.query(User).all()

        for user in users:
            owns_vehicle = (
                db.query(Vehicle).filter(Vehicle.user_id == user.id).first() is not None
            )
            if not owns_vehicle and user.balance < cheapest_vehicle_price:
                user.balance = INITIAL_BALANCE

        db.commit()
    finally:
        db.close()
