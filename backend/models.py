from sqlalchemy import Column, Integer, String, Float, Boolean, DateTime, ForeignKey, Enum
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import relationship
from datetime import datetime
import enum

from config import INITIAL_BALANCE

Base = declarative_base()


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    email = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    balance = Column(Float, default=INITIAL_BALANCE)
    total_games = Column(Integer, default=0)
    total_violations = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationships
    vehicles = relationship("Vehicle", back_populates="owner")
    challans = relationship("Challan", back_populates="user")
    stats = relationship("Stats", back_populates="user", uselist=False)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    vehicle_type = Column(String)  # basic_sedan, sports_car, suv, electric_car
    vehicle_name = Column(String)
    price = Column(Float)
    is_selected = Column(Boolean, default=False)
    purchased_at = Column(DateTime, default=datetime.utcnow)

    # Relationship
    owner = relationship("User", back_populates="vehicles")


class Challan(Base):
    __tablename__ = "challans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    violation_type = Column(String)
    amount = Column(Float)
    scenario_description = Column(String)
    is_paid = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)

    # Relationship
    user = relationship("User", back_populates="challans")


class Stats(Base):
    __tablename__ = "stats"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    total_games_played = Column(Integer, default=0)
    total_violations = Column(Integer, default=0)
    total_fines_paid = Column(Float, default=0)
    correct_actions = Column(Integer, default=0)
    wrong_actions = Column(Integer, default=0)
    vehicles_owned = Column(Integer, default=0)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Relationship
    user = relationship("User", back_populates="stats")
