import os
from dotenv import load_dotenv

load_dotenv()

# Database
DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./sd_iov.db")

# JWT
SECRET_KEY = os.getenv("SECRET_KEY", "your-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 30

# App
APP_NAME = "SD-IOV Smart Driving Simulator"
DEBUG = os.getenv("DEBUG", "True") == "True"
HOST = os.getenv("HOST", "127.0.0.1")
PORT = int(os.getenv("PORT", "8000"))

# Game Constants
INITIAL_BALANCE = 25000  # Starting money so a new user can buy the entry vehicle
GAME_DURATION = 5  # minutes per game session
SCENARIOS_PER_GAME = 5  # Number of scenarios per game

# Fine Amounts
FINE_AMOUNTS = {
    "OVERSPEED": 500,
    "WRONG_LANE": 300,
    "SIGNAL_VIOLATION": 400,
    "RASH_DRIVING": 600,
    "NO_STOP": 350
}

# Vehicle Prices
VEHICLE_PRICES = {
    "basic_sedan": 20000,
    "sports_car": 50000,
    "suv": 35000,
    "electric_car": 45000
}
