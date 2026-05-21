"""
reward_system.py - Points, badges and leaderboard system for VisionForge AI

Points Logic:
  +10  for any submitted annotation
  +15  bonus if annotation matches the final majority label
  -5   if annotation conflicts with the final majority consensus
  +20  for completing the daily challenge

Badge Unlocks:
  "Beginner"       → 50 points
  "Active"         → 200 points
  "Trusted"        → trust_score >= 0.7
  "Expert"         → 500 points  
  "Master"         → 1000 points
  "Daily Warrior"  → 7-day streak
"""
from datetime import datetime, timedelta
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)

# ─── BADGE DEFINITIONS ────────────────────────────────────────────────────────
BADGES = {
    "beginner":      {"name": "Beginner",      "icon": "🌱", "description": "Earned 50 points"},
    "active":        {"name": "Active",         "icon": "⚡", "description": "Earned 200 points"},
    "trusted":       {"name": "Trusted",        "icon": "🛡️", "description": "Trust score ≥ 0.7"},
    "expert":        {"name": "Expert",         "icon": "🎯", "description": "Earned 500 points"},
    "master":        {"name": "Master",         "icon": "👑", "description": "Earned 1000 points"},
    "daily_warrior": {"name": "Daily Warrior",  "icon": "🔥", "description": "7-day annotation streak"},
    "team_player":   {"name": "Team Player",    "icon": "🤝", "description": "10 consensus matches"},
}

# ─── POINT VALUES ─────────────────────────────────────────────────────────────
POINTS = {
    "annotation_submitted": 10,    # base points per submission
    "majority_match_bonus": 15,    # bonus if annotation matched majority vote
    "majority_conflict":   -5,     # penalty if annotation conflicted
    "daily_challenge":     20,     # bonus for completing daily challenge
    "streak_bonus":        5,      # bonus per streak day beyond 1
}


def calculate_trust_score(correct: int, total: int) -> float:
    """
    Compute trust score as the ratio of correct annotations to total.
    Returns float in [0, 1]. Returns 0.5 for new users with no history.
    """
    if total == 0:
        return 0.5
    return round(min(1.0, correct / max(total, 1)), 4)


def check_badge_eligibility(user: dict) -> List[str]:
    """
    Return a list of badge keys the user has earned but hasn't received yet.
    Checks points, trust score, and streak.
    """
    earned = []
    current_badges = [b.get("key") if isinstance(b, dict) else b for b in user.get("badges", [])]
    points = user.get("points", 0)
    trust = user.get("trust_score", 0.5)
    streak = user.get("daily_streak", 0)
    consensus_matches = user.get("consensus_matches", 0)

    checks = [
        ("beginner",      points >= 50),
        ("active",        points >= 200),
        ("expert",        points >= 500),
        ("master",        points >= 1000),
        ("trusted",       trust >= 0.7),
        ("daily_warrior", streak >= 7),
        ("team_player",   consensus_matches >= 10),
    ]

    for badge_key, condition in checks:
        if condition and badge_key not in current_badges:
            earned.append(badge_key)

    return earned


def get_badge_details(badge_key: str) -> dict:
    """Return badge metadata dict for a given badge key."""
    info = BADGES.get(badge_key, {"name": badge_key.title(), "icon": "🏅", "description": ""})
    return {**info, "key": badge_key}


def process_annotation_result(user: dict, matched_majority: bool | None) -> Dict[str, Any]:
    """
    Calculate points delta after an annotation is compared to the final majority.
    
    Parameters:
        user: user document from DB
        matched_majority: True if matched, False if conflicted, None if not yet determined
    
    Returns:
        dict with points_delta, new_points, new_trust_score, new_badges
    """
    points_delta = POINTS["annotation_submitted"]

    if matched_majority is True:
        points_delta += POINTS["majority_match_bonus"]
    elif matched_majority is False:
        points_delta += POINTS["majority_conflict"]  # negative

    new_points = max(0, user.get("points", 0) + points_delta)

    # Update accuracy counters
    correct = user.get("correct_annotations", 0)
    total = user.get("total_annotations", 0) + 1
    if matched_majority is True:
        correct += 1

    new_trust = calculate_trust_score(correct, total)

    # Check for new badges
    updated_user = {
        **user,
        "points": new_points,
        "trust_score": new_trust,
        "correct_annotations": correct,
        "total_annotations": total,
        "consensus_matches": user.get("consensus_matches", 0) + (1 if matched_majority else 0),
    }
    new_badges = check_badge_eligibility(updated_user)

    return {
        "points_delta": points_delta,
        "new_points": new_points,
        "new_trust_score": new_trust,
        "new_badges": [get_badge_details(b) for b in new_badges],
        "correct_annotations": correct,
        "total_annotations": total,
    }


def update_streak(user: dict) -> Dict[str, Any]:
    """
    Update the user's daily annotation streak.
    Returns updated streak info.
    """
    now = datetime.utcnow().date()
    last_date = user.get("last_annotated_date")

    current_streak = user.get("daily_streak", 0)
    points_bonus = 0

    if last_date:
        if isinstance(last_date, str):
            last_date = datetime.fromisoformat(last_date).date()
        elif hasattr(last_date, 'date'):
            last_date = last_date.date()

        if last_date == now:
            # Already annotated today, no streak change
            pass
        elif last_date == now - timedelta(days=1):
            # Consecutive day
            current_streak += 1
            points_bonus = POINTS["streak_bonus"] * current_streak
        else:
            # Streak broken
            current_streak = 1
    else:
        current_streak = 1

    return {
        "daily_streak": current_streak,
        "last_annotated_date": now.isoformat(),
        "streak_points_bonus": points_bonus,
    }


def get_daily_challenge_status(user: dict) -> Dict[str, Any]:
    """
    Check if the user has completed today's daily challenge.
    Daily challenge: annotate 5 images in one day.
    """
    today = datetime.utcnow().date().isoformat()
    today_count = user.get("daily_annotation_count", {}).get(today, 0)
    target = 5  # annotations needed
    completed = today_count >= target

    return {
        "date": today,
        "target": target,
        "current": min(today_count, target),
        "completed": completed,
        "reward_points": POINTS["daily_challenge"] if completed else 0,
    }
