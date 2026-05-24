from typing import Dict, Tuple
from scenario_engine import ScenarioEngine


class RuleEvaluationResult:
    """Result of rule evaluation"""

    def __init__(
        self,
        is_correct: bool,
        message: str,
        challan_generated: bool = False,
        challan_amount: float = 0,
        violation_type: str = None,
        points_earned: int = 0,
    ):
        self.is_correct = is_correct
        self.message = message
        self.challan_generated = challan_generated
        self.challan_amount = challan_amount
        self.violation_type = violation_type
        self.points_earned = points_earned


class RuleEngine:
    """Evaluates user actions against scenario rules"""

    # Points system
    CORRECT_ACTION_POINTS = 100
    WRONG_ACTION_PENALTY = -50

    def __init__(self):
        self.scenario_engine = ScenarioEngine()

    def evaluate_action(self, scenario: Dict, user_action: str) -> RuleEvaluationResult:
        """
        Evaluate user's action against the current scenario

        Args:
            scenario: Current scenario dictionary
            user_action: User's chosen action

        Returns:
            RuleEvaluationResult object with evaluation details
        """

        correct_action = scenario.get("correct_action")
        violation_type = scenario.get("violation_if_wrong")
        fine_amount = scenario.get("fine_amount", 0)

        # Check if action is correct
        if user_action.upper() == correct_action.upper():
            return RuleEvaluationResult(
                is_correct=True,
                message=f"✅ Correct! You chose '{user_action}' - excellent driving!",
                challan_generated=False,
                points_earned=self.CORRECT_ACTION_POINTS,
            )
        else:
            return RuleEvaluationResult(
                is_correct=False,
                message=f"❌ Wrong! You should have '{correct_action}' instead of '{user_action}'",
                challan_generated=True,
                challan_amount=fine_amount,
                violation_type=violation_type,
                points_earned=self.WRONG_ACTION_PENALTY,
            )

    def validate_action(self, action: str) -> bool:
        """Validate if action is a valid choice"""
        valid_actions = self.scenario_engine.get_all_actions()
        return action.upper() in [a.upper() for a in valid_actions]

    @staticmethod
    def get_violation_description(violation_type: str) -> str:
        """Get human-readable violation description"""
        violation_descriptions = {
            "SIGNAL_VIOLATION": "Traffic Signal Violation - Jumped red light",
            "RASH_DRIVING": "Rash Driving - Dangerous maneuver",
            "OVERSPEED": "Over-speeding - Speed limit exceeded",
            "WRONG_LANE": "Wrong Lane Change - Improper lane usage",
            "NO_STOP": "No Stop at Mandatory Stop - Failed to stop",
        }
        return violation_descriptions.get(
            violation_type, "General Violation - Rule broken"
        )


class ChallanSystem:
    """Manages challan (fine) generation and payment"""

    def __init__(self):
        self.pending_challans = []

    def generate_challan(
        self,
        user_id: int,
        violation_type: str,
        amount: float,
        scenario_description: str,
    ) -> Dict:
        """
        Generate a challan for a user

        Args:
            user_id: ID of user
            violation_type: Type of violation
            amount: Fine amount
            scenario_description: Description of scenario

        Returns:
            Challan dict
        """
        challan = {
            "user_id": user_id,
            "violation_type": violation_type,
            "amount": amount,
            "scenario_description": scenario_description,
            "is_paid": False,
        }
        self.pending_challans.append(challan)
        return challan

    def get_pending_challans(self, user_id: int) -> list:
        """Get all pending challans for a user"""
        return [c for c in self.pending_challans if c["user_id"] == user_id and not c["is_paid"]]

    def mark_challan_as_paid(self, challan_id: int) -> bool:
        """Mark a challan as paid"""
        if challan_id < len(self.pending_challans):
            self.pending_challans[challan_id]["is_paid"] = True
            return True
        return False

    def get_total_pending_amount(self, user_id: int) -> float:
        """Get total pending challan amount for a user"""
        pending = self.get_pending_challans(user_id)
        return sum(c["amount"] for c in pending)