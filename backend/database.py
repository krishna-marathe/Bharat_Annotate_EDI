"""
database.py - MongoDB connection and collection definitions for VisionForge AI
"""
import os
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

load_dotenv()

MONGODB_URL = os.getenv("MONGODB_URL", "mongodb://localhost:27017")
DATABASE_NAME = os.getenv("DATABASE_NAME", "visionforge_ai")

# Global MongoDB client
client: AsyncIOMotorClient = None
db = None


async def connect_db():
    """Connect to MongoDB on startup."""
    global client, db
    client = AsyncIOMotorClient(MONGODB_URL)
    db = client[DATABASE_NAME]
    # Create indexes for performance
    await db.users.create_index("username", unique=True)
    await db.users.create_index("email", unique=True)
    await db.images.create_index("status")
    await db.annotations.create_index([("image_id", 1), ("user_id", 1)])
    await db.final_annotations.create_index("image_id", unique=True)
    print(f"Connected to MongoDB: {MONGODB_URL}/{DATABASE_NAME}")


async def close_db():
    """Close MongoDB connection on shutdown."""
    global client
    if client:
        client.close()
        print("MongoDB connection closed.")


def get_db():
    """Return the database instance."""
    return db


# ─── COLLECTION SCHEMAS (documented, not enforced) ────────────────────────────
# users:
#   _id, username, email, hashed_password, role (annotator|admin),
#   points, badges [], trust_score (0-1), daily_streak, created_at
#
# images:
#   _id, filename, path, status (pending|in_progress|annotated|final),
#   difficulty (easy|medium|hard), annotation_count, assigned_to [],
#   uploaded_at, uploaded_by
#
# annotations:
#   _id, image_id, user_id, username, boxes [
#     {label, label_translated, x, y, w, h}
#   ], ai_assisted (bool), submitted_at, language
#
# final_annotations:
#   _id, image_id, filename, final_boxes [
#     {label, votes, voters []}
#   ], agreement_pct, finalized_at
#
# leaderboard: (computed from users collection)
