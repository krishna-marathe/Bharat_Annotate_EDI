"""
task_allocator.py - Smart task allocation for VisionForge AI

Routes annotation tasks to appropriate users based on:
- Image difficulty (easy/medium/hard)
- Annotator trust score
- Current annotation load
- Avoiding double-annotation by the same user
"""
import logging
from typing import List, Dict, Any, Optional

logger = logging.getLogger(__name__)

# Minimum trust score required to access hard images
HARD_THRESHOLD = 0.7
MEDIUM_THRESHOLD = 0.4

# How many users should annotate each image before voting
MIN_ANNOTATORS = 3
MAX_ANNOTATORS = 5


def can_annotate(user: dict, image: dict, strict_trust: bool = True) -> Dict[str, Any]:
    """
    Check if a user is eligible to annotate a specific image.

    Args:
        strict_trust: If True, enforce trust score gating by difficulty.
                      If False, skip trust checks (fallback mode).

    Returns: { eligible: bool, reason: str }
    """
    user_id = str(user.get("_id", ""))
    assigned_to = [str(uid) for uid in image.get("assigned_to", [])]
    difficulty = image.get("difficulty", "easy")
    trust = user.get("trust_score", 0.5)
    annotation_count = image.get("annotation_count", 0)

    # Check if user already annotated this image
    if user_id in assigned_to:
        return {"eligible": False, "reason": "Already annotated by you"}

    # Check if image has enough annotations
    if annotation_count >= MAX_ANNOTATORS:
        return {"eligible": False, "reason": "Image has enough annotators"}

    # Trust score gating by difficulty (only in strict mode)
    if strict_trust:
        if difficulty == "hard" and trust < HARD_THRESHOLD:
            return {
                "eligible": False,
                "reason": f"Hard images require trust score ≥ {HARD_THRESHOLD} (yours: {trust:.2f})",
            }
        if difficulty == "medium" and trust < MEDIUM_THRESHOLD:
            return {
                "eligible": False,
                "reason": f"Medium images require trust score ≥ {MEDIUM_THRESHOLD} (yours: {trust:.2f})",
            }

    return {"eligible": True, "reason": "Eligible"}


def get_next_task(user: dict, available_images: List[dict]) -> Optional[dict]:
    """
    Select the best next image to annotate for this user.

    Strategy:
    1. Prioritize images with closest to MIN_ANNOTATORS (need votes soon)
    2. Match image difficulty to user's trust score
    3. Skip images the user has already annotated
    4. If trust-score filtering blocks everything, fall back to allow all difficulties
    """
    trust = user.get("trust_score", 0.5)
    user_id = str(user.get("_id", ""))

    # First try: strict trust-score filtering
    eligible = [
        img for img in available_images
        if can_annotate(user, img, strict_trust=True)["eligible"]
    ]

    # Fallback: if nothing passes trust filter, allow ALL difficulties
    # This prevents new users from being stuck with no tasks
    if not eligible:
        eligible = [
            img for img in available_images
            if can_annotate(user, img, strict_trust=False)["eligible"]
        ]

    if not eligible:
        return None

    def priority_score(img: dict) -> float:
        """
        Lower score = higher priority.
        Prioritize:
        - Images close to voting threshold (need one more annotator)
        - Difficulty matching user trust
        """
        count = img.get("annotation_count", 0)
        diff = img.get("difficulty", "easy")

        # Closeness to MIN_ANNOTATORS (0 = needs MIN, good)
        votes_needed = max(0, MIN_ANNOTATORS - count)

        # Difficulty preference – high trust users get hard tasks
        diff_pref = {"easy": 0, "medium": 1, "hard": 2}[diff]
        trust_pref = 2 if trust >= HARD_THRESHOLD else (1 if trust >= MEDIUM_THRESHOLD else 0)
        diff_mismatch = abs(diff_pref - trust_pref)

        return votes_needed * 10 + diff_mismatch

    eligible.sort(key=priority_score)
    return eligible[0]


def get_pending_images_for_user(user: dict, all_images: List[dict]) -> List[dict]:
    """
    Return all images the user can still annotate, sorted by priority.
    """
    trust = user.get("trust_score", 0.5)

    eligible = [
        img for img in all_images
        if can_annotate(user, img)["eligible"]
           and img.get("status") in ("pending", "in_progress")
    ]

    # Sort: hard for high-trust users first, easy for new users first
    def sort_key(img):
        diff_order = {"hard": 0, "medium": 1, "easy": 2}
        if trust >= HARD_THRESHOLD:
            return diff_order.get(img.get("difficulty", "easy"), 2)
        return -diff_order.get(img.get("difficulty", "easy"), 2)

    eligible.sort(key=sort_key)
    return eligible
