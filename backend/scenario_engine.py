import random
from enum import Enum
from typing import Dict, Tuple


class ScenarioType(Enum):
    """Available scenario types"""
    TRAFFIC_LIGHT = "TRAFFIC_LIGHT"
    AMBULANCE_APPROACH = "AMBULANCE_APPROACH"
    OVERSPEED_ZONE = "OVERSPEED_ZONE"
    ROADBLOCK = "ROADBLOCK"
    UTURN_RESTRICTION = "UTURN_RESTRICTION"
    PEDESTRIAN_CROSSING = "PEDESTRIAN_CROSSING"
    LANE_BLOCKING = "LANE_BLOCKING"


class ActionType(Enum):
    """Available actions"""
    STOP = "STOP"
    SLOW_DOWN = "SLOW_DOWN"
    CHANGE_LANE = "CHANGE_LANE"
    CONTINUE = "CONTINUE"
    HONK = "HONK"
    EMERGENCY_BRAKE = "EMERGENCY_BRAKE"


# Scenario definitions with correct actions and descriptions
SCENARIO_DATABASE = {
    ScenarioType.TRAFFIC_LIGHT.value: {
        "message": "🚦 Red traffic light ahead!",
        "description": "A red traffic light is blocking your path. What should you do?",
        "correct_action": ActionType.STOP.value,
        "violation_if_wrong": "SIGNAL_VIOLATION",
        "fine_amount": 400,
    },
    ScenarioType.AMBULANCE_APPROACH.value: {
        "message": "🚑 Ambulance approaching with siren!",
        "description": "An ambulance is coming towards you with emergency lights. Please clear the way.",
        "correct_action": ActionType.CHANGE_LANE.value,
        "violation_if_wrong": "RASH_DRIVING",
        "fine_amount": 600,
    },
    ScenarioType.OVERSPEED_ZONE.value: {
        "message": "⚠️ School Zone - Reduce Speed!",
        "description": "You are entering a school zone with speed limit 30 km/h.",
        "correct_action": ActionType.SLOW_DOWN.value,
        "violation_if_wrong": "OVERSPEED",
        "fine_amount": 500,
    },
    ScenarioType.ROADBLOCK.value: {
        "message": "🚧 Road under construction ahead!",
        "description": "There is a roadblock ahead. Change your lane immediately.",
        "correct_action": ActionType.CHANGE_LANE.value,
        "violation_if_wrong": "WRONG_LANE",
        "fine_amount": 300,
    },
    ScenarioType.UTURN_RESTRICTION.value: {
        "message": "❌ No U-Turn Ahead!",
        "description": "You see a sign indicating no U-turn zone. Continue straight.",
        "correct_action": ActionType.CONTINUE.value,
        "violation_if_wrong": "NO_STOP",
        "fine_amount": 350,
    },
    ScenarioType.PEDESTRIAN_CROSSING.value: {
        "message": "🚶 Pedestrian crossing detected!",
        "description": "A pedestrian is crossing the road ahead.",
        "correct_action": ActionType.STOP.value,
        "violation_if_wrong": "RASH_DRIVING",
        "fine_amount": 600,
    },
    ScenarioType.LANE_BLOCKING.value: {
        "message": "🚗 Lane blocked by accident!",
        "description": "There's an accident blocking your lane.",
        "correct_action": ActionType.CHANGE_LANE.value,
        "violation_if_wrong": "WRONG_LANE",
        "fine_amount": 300,
    },
}


class ScenarioEngine:
    """Generates and manages game scenarios"""

    def __init__(self):
        self.scenario_counter = 0
        self.current_scenario = None

    def generate_scenario(self) -> Dict:
        """Generate a random scenario"""
        self.scenario_counter += 1

        # Pick random scenario type
        scenario_type = random.choice(list(ScenarioType)).value
        scenario_data = SCENARIO_DATABASE[scenario_type]

        self.current_scenario = {
            "scenario_id": self.scenario_counter,
            "scenario_type": scenario_type,
            "message": scenario_data["message"],
            "description": scenario_data["description"],
            "correct_action": scenario_data["correct_action"],
            "violation_if_wrong": scenario_data["violation_if_wrong"],
            "fine_amount": scenario_data["fine_amount"],
        }

        return self.current_scenario

    def get_current_scenario(self) -> Dict:
        """Get the current active scenario"""
        return self.current_scenario

    def reset(self):
        """Reset scenario counter"""
        self.scenario_counter = 0
        self.current_scenario = None

    @staticmethod
    def get_all_scenarios() -> Dict:
        """Get all available scenarios"""
        return SCENARIO_DATABASE

    @staticmethod
    def get_all_actions() -> list:
        """Get all available actions"""
        return [action.value for action in ActionType]