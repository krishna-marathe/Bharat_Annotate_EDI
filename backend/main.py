"""
main.py - VisionForge AI FastAPI Application

Entry point for the backend API server.
Includes all routes for:
  - Authentication (register/login)
  - Image management (upload, list, get)
  - AI inference (detect objects)
  - Annotation submission and voting
  - Rewards and leaderboard
  - Admin panel operations
  - Multilingual support
"""
import os
import shutil
import logging
from pathlib import Path
from datetime import datetime
from typing import List, Optional

from fastapi import FastAPI, Depends, HTTPException, status, File, UploadFile, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, EmailStr
from bson import ObjectId
from motor.motor_asyncio import AsyncIOMotorDatabase

from database import connect_db, close_db, get_db
from auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_user,
    get_current_admin,
)
from ai_model import load_model, detect_objects, classify_difficulty
from voting_system import process_annotations, should_trigger_voting
from reward_system import (
    process_annotation_result,
    update_streak,
    get_daily_challenge_status,
    check_badge_eligibility,
    get_badge_details,
)
from task_allocator import get_next_task, can_annotate, get_pending_images_for_user, MAX_ANNOTATORS
from translation_system import (
    translate_label,
    get_all_translations,
    SUPPORTED_LANGUAGES,
    get_ui_string,
)
from dotenv import load_dotenv

load_dotenv()

# ─── App Setup ────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "../dataset/unlabeled_images"))
LABELED_DIR = Path(os.getenv("LABELED_DIR", "../dataset/labeled_images"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
LABELED_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(
    title="VisionForge AI API",
    description="Multilingual AI-assisted Human Annotation Platform",
    version="1.0.0",
)

# Allow all origins in dev; restrict in production
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded images as static files
app.mount("/images", StaticFiles(directory=str(UPLOAD_DIR)), name="images")


# ─── STARTUP / SHUTDOWN ───────────────────────────────────────────────────────
@app.on_event("startup")
async def startup():
    await connect_db()
    load_model()  # Load YOLOv8 model at startup (or fall back to mock)


@app.on_event("shutdown")
async def shutdown():
    await close_db()


# ─── UTILS ─────────────────────────────────────────────────────────────────────
def doc_to_dict(doc: dict) -> dict:
    """Convert MongoDB document to JSON-serializable dict."""
    if doc is None:
        return None
    result = {}
    for k, v in doc.items():
        if isinstance(v, ObjectId):
            result[k] = str(v)
        elif isinstance(v, datetime):
            result[k] = v.isoformat()
        elif isinstance(v, list):
            result[k] = [doc_to_dict(i) if isinstance(i, dict) else (str(i) if isinstance(i, ObjectId) else i) for i in v]
        elif isinstance(v, dict):
            result[k] = doc_to_dict(v)
        else:
            result[k] = v
    return result


# ─── PYDANTIC MODELS ──────────────────────────────────────────────────────────
class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    role: Optional[str] = "annotator"  # "annotator" | "admin"


class LoginRequest(BaseModel):
    username: str
    password: str


class BoundingBox(BaseModel):
    label: str
    label_translated: Optional[str] = ""
    x: float
    y: float
    w: float
    h: float


class AnnotationSubmit(BaseModel):
    image_id: str
    boxes: List[BoundingBox]
    ai_assisted: Optional[bool] = False
    language: Optional[str] = "en"


# ─── ROOT ─────────────────────────────────────────────────────────────────────
@app.get("/")
async def root():
    return {"message": "VisionForge AI API v1.0.0", "docs": "/docs"}


# ─── AUTH ROUTES ─────────────────────────────────────────────────────────────
@app.get("/api/auth/admin-exists", summary="Check if an admin account already exists")
async def admin_exists():
    db: AsyncIOMotorDatabase = get_db()
    admin = await db.users.find_one({"role": "admin"})
    return {"exists": admin is not None}


@app.post("/api/auth/register", summary="Register a new user")
async def register(req: RegisterRequest):
    db: AsyncIOMotorDatabase = get_db()
    # Check uniqueness
    if await db.users.find_one({"username": req.username}):
        raise HTTPException(400, "Username already exists")
    if await db.users.find_one({"email": req.email}):
        raise HTTPException(400, "Email already registered")

    # Determine role – only ONE admin is allowed
    requested_role = req.role if req.role in ("annotator", "admin") else "annotator"
    if requested_role == "admin":
        existing_admin = await db.users.find_one({"role": "admin"})
        if existing_admin:
            raise HTTPException(400, "An admin account already exists. Only one admin is allowed.")

    user_doc = {
        "username": req.username,
        "email": req.email,
        "hashed_password": get_password_hash(req.password),
        "role": requested_role,
        "points": 0,
        "badges": [],
        "trust_score": 0.5,
        "daily_streak": 0,
        "last_annotated_date": None,
        "correct_annotations": 0,
        "total_annotations": 0,
        "consensus_matches": 0,
        "daily_annotation_count": {},
        "created_at": datetime.utcnow(),
    }
    result = await db.users.insert_one(user_doc)
    token = create_access_token({
        "sub": req.username,
        "role": user_doc["role"],
        "user_id": str(result.inserted_id),
    })
    return {"access_token": token, "token_type": "bearer", "role": user_doc["role"], "username": req.username}


@app.post("/api/auth/login", summary="Login and get JWT token")
async def login(req: LoginRequest):
    db: AsyncIOMotorDatabase = get_db()
    user = await db.users.find_one({"username": req.username})
    if not user or not verify_password(req.password, user["hashed_password"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid credentials")

    token = create_access_token({
        "sub": user["username"],
        "role": user.get("role", "annotator"),
        "user_id": str(user["_id"]),
    })
    return {
        "access_token": token,
        "token_type": "bearer",
        "role": user.get("role", "annotator"),
        "username": user["username"],
    }


@app.get("/api/auth/me", summary="Get current user profile")
async def get_me(current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    user = await db.users.find_one({"username": current_user["username"]})
    if not user:
        raise HTTPException(404, "User not found")
    user = doc_to_dict(user)
    user.pop("hashed_password", None)
    return user


# ─── TRANSLATION ROUTES ───────────────────────────────────────────────────────
@app.get("/api/translations/languages", summary="List supported languages")
async def list_languages():
    return SUPPORTED_LANGUAGES


@app.get("/api/translations/{lang}", summary="Get label translations for a language")
async def get_translations(lang: str):
    translations = get_all_translations(lang)
    return {"lang": lang, "translations": translations}


# ─── IMAGE ROUTES ─────────────────────────────────────────────────────────────
@app.post("/api/images/upload", summary="Upload image(s) for annotation")
async def upload_image(
    files: List[UploadFile] = File(...),
    current_user: dict = Depends(get_current_user),
):
    db: AsyncIOMotorDatabase = get_db()

    # Only admins can upload images
    user_doc = await db.users.find_one({"username": current_user["username"]})
    if not user_doc or user_doc.get("role") != "admin":
        raise HTTPException(403, "Only admins can upload images")

    uploaded = []

    for file in files:
        # Validate file type
        if not file.content_type.startswith("image/"):
            raise HTTPException(400, f"File {file.filename} is not an image")

        # Save file
        safe_name = f"{datetime.utcnow().strftime('%Y%m%d%H%M%S%f')}_{file.filename.replace(' ', '_')}"
        dest = UPLOAD_DIR / safe_name
        with open(dest, "wb") as f:
            shutil.copyfileobj(file.file, f)

        # Run AI detection
        detections = detect_objects(str(dest))
        difficulty = classify_difficulty(detections)

        # Save to DB
        img_doc = {
            "filename": safe_name,
            "original_name": file.filename,
            "path": str(dest),
            "status": "pending",
            "difficulty": difficulty,
            "annotation_count": 0,
            "assigned_to": [],
            "ai_detections": detections,
            "uploaded_at": datetime.utcnow(),
            "uploaded_by": current_user["username"],
        }
        result = await db.images.insert_one(img_doc)
        uploaded.append({
            "image_id": str(result.inserted_id),
            "filename": safe_name,
            "difficulty": difficulty,
            "ai_suggestions": len(detections),
        })

    return {"uploaded": len(uploaded), "images": uploaded}


@app.get("/api/images", summary="List images (with filters)")
async def list_images(
    status: Optional[str] = Query(None, description="Filter by status: pending|in_progress|annotated|final"),
    difficulty: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    current_user: dict = Depends(get_current_user),
):
    db: AsyncIOMotorDatabase = get_db()
    query = {}
    if status:
        query["status"] = status
    if difficulty:
        query["difficulty"] = difficulty

    skip = (page - 1) * limit
    cursor = db.images.find(query).skip(skip).limit(limit).sort("uploaded_at", -1)
    images = [doc_to_dict(img) async for img in cursor]
    total = await db.images.count_documents(query)

    return {"images": images, "total": total, "page": page, "pages": (total + limit - 1) // limit}


@app.get("/api/images/{image_id}", summary="Get a single image with AI suggestions")
async def get_image(image_id: str, lang: str = "en", current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    try:
        oid = ObjectId(image_id)
    except Exception:
        raise HTTPException(400, "Invalid image ID")

    img = await db.images.find_one({"_id": oid})
    if not img:
        raise HTTPException(404, "Image not found")

    # Translate AI labels to requested language
    detections = img.get("ai_detections", [])
    for d in detections:
        d["label_translated"] = translate_label(d.get("label", ""), lang)

    # Check eligibility
    user_doc = await db.users.find_one({"username": current_user["username"]})
    eligibility = can_annotate(user_doc or {}, img, strict_trust=False)

    return {**doc_to_dict(img), "ai_detections": detections, "eligibility": eligibility}


@app.get("/api/tasks/next", summary="Get the next task for this annotator")
async def get_next(lang: str = "en", current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    user_doc = await db.users.find_one({"username": current_user["username"]})
    if not user_doc:
        raise HTTPException(404, "User not found")

    user_oid = user_doc["_id"]

    # Get all pending/in_progress images
    # The Python-side task_allocator.get_next_task() handles per-user filtering
    # (checking assigned_to, trust score, difficulty) to ensure each annotator
    # gets unique images that don't overlap with others
    cursor = db.images.find({
        "status": {"$in": ["pending", "in_progress"]},
    }).limit(200)
    images = [doc async for doc in cursor]
    logger.info(f"Found {len(images)} candidate images for user {current_user['username']}")

    next_img = get_next_task(user_doc, images)
    if not next_img:
        return {"message": "No tasks available right now. Check back soon!", "image": None}

    # Translate labels
    detections = next_img.get("ai_detections", [])
    for d in detections:
        d["label_translated"] = translate_label(d.get("label", ""), lang)

    return {"image": doc_to_dict(next_img), "ai_suggestions": detections}


# ─── ANNOTATION ROUTES ────────────────────────────────────────────────────────
@app.post("/api/annotations/submit", summary="Submit annotation for an image")
async def submit_annotation(
    req: AnnotationSubmit,
    current_user: dict = Depends(get_current_user),
):
    db: AsyncIOMotorDatabase = get_db()

    # Fetch image
    try:
        oid = ObjectId(req.image_id)
    except Exception:
        raise HTTPException(400, "Invalid image ID")

    img = await db.images.find_one({"_id": oid})
    if not img:
        raise HTTPException(404, "Image not found")

    # Fetch user
    user = await db.users.find_one({"username": current_user["username"]})
    if not user:
        raise HTTPException(404, "User not found")

    # Check eligibility
    eligibility = can_annotate(user, img, strict_trust=False)
    if not eligibility["eligible"]:
        raise HTTPException(403, eligibility["reason"])

    # Save annotation
    annotation_doc = {
        "image_id": oid,
        "user_id": user["_id"],
        "username": user["username"],
        "boxes": [b.dict() for b in req.boxes],
        "ai_assisted": req.ai_assisted,
        "language": req.language,
        "submitted_at": datetime.utcnow(),
    }
    await db.annotations.insert_one(annotation_doc)

    # Update image: increment count and add user to assigned_to
    new_count = img.get("annotation_count", 0) + 1
    new_status = "in_progress" if new_count < 3 else "annotated"
    await db.images.update_one(
        {"_id": oid},
        {"$inc": {"annotation_count": 1}, "$addToSet": {"assigned_to": user["_id"]}, "$set": {"status": new_status}},
    )

    # Update user streak
    streak_update = update_streak(user)
    
    # Update daily annotation count
    today = datetime.utcnow().date().isoformat()
    today_key = f"daily_annotation_count.{today}"
    
    await db.users.update_one(
        {"_id": user["_id"]},
        {
            "$set": {
                "daily_streak": streak_update["daily_streak"],
                "last_annotated_date": streak_update["last_annotated_date"],
            },
            "$inc": {today_key: 1, "points": 10, "total_annotations": 1},
        },
    )

    # Check daily challenge
    updated_user = await db.users.find_one({"_id": user["_id"]})
    challenge = get_daily_challenge_status(updated_user)

    # Trigger voting if enough annotators
    voting_result = None
    if should_trigger_voting(new_count):
        ann_cursor = db.annotations.find({"image_id": oid})
        all_annotations = [ann async for ann in ann_cursor]
        voting_result = process_annotations(req.image_id, all_annotations)

        if voting_result["status"] in ("finalized", "partial"):
            # Save final annotation
            final_doc = {
                "image_id": oid,
                "filename": img.get("filename"),
                "final_boxes": voting_result["accepted_boxes"],
                "rejected_boxes": voting_result["rejected_boxes"],
                "status": voting_result["status"],
                "annotator_count": voting_result["annotator_count"],
                "finalized_at": datetime.utcnow(),
            }
            await db.final_annotations.replace_one({"image_id": oid}, final_doc, upsert=True)

            if voting_result["status"] == "finalized":
                await db.images.update_one({"_id": oid}, {"$set": {"status": "final"}})
            
            # Reward users who matched majority
            for ann in all_annotations:
                matched = _check_user_matched(ann, voting_result["accepted_boxes"])
                ann_user = await db.users.find_one({"_id": ann["user_id"]})
                if ann_user:
                    reward = process_annotation_result(ann_user, matched)
                    # Award new badges
                    badge_updates = {}
                    if reward.get("new_badges"):
                        existing = ann_user.get("badges", [])
                        new_b = [b.get("key") for b in reward["new_badges"]]
                        badge_updates["badges"] = existing + [{"key": k, **get_badge_details(k)} for k in new_b]
                    
                    update_set = {
                        "trust_score": reward["new_trust_score"],
                        "correct_annotations": reward["correct_annotations"],
                        "total_annotations": reward["total_annotations"],
                    }
                    if badge_updates:
                        update_set.update(badge_updates)
                    
                    points_adj = reward["points_delta"] - 10  # subtract base already added
                    await db.users.update_one(
                        {"_id": ann["user_id"]},
                        {"$set": update_set, "$inc": {"points": points_adj, "consensus_matches": (1 if matched else 0)}},
                    )
        else:
            # No majority - reset for re-annotation
            await db.images.update_one({"_id": oid}, {"$set": {"status": "pending", "annotation_count": 0, "assigned_to": []}})

    # Check for new badges
    final_user = await db.users.find_one({"_id": user["_id"]})
    new_badge_keys = check_badge_eligibility(final_user)
    new_badges = []
    if new_badge_keys:
        badge_list = [get_badge_details(k) for k in new_badge_keys]
        existing = final_user.get("badges", [])
        await db.users.update_one(
            {"_id": user["_id"]},
            {"$set": {"badges": existing + [{"key": k, **get_badge_details(k)} for k in new_badge_keys]}},
        )
        new_badges = badge_list

    return {
        "success": True,
        "message": "Annotation submitted successfully",
        "points_earned": 10 + streak_update.get("streak_points_bonus", 0),
        "streak": streak_update["daily_streak"],
        "daily_challenge": challenge,
        "new_badges": new_badges,
        "voting_result": voting_result,
    }


def _check_user_matched(annotation: dict, accepted_boxes: list) -> Optional[bool]:
    """Check if user's labels match the accepted majority labels."""
    if not accepted_boxes:
        return None
    user_labels = {b.get("label", "").lower() for b in annotation.get("boxes", [])}
    majority_labels = {b.get("label", "").lower() for b in accepted_boxes}
    if not user_labels:
        return None
    overlap = user_labels & majority_labels
    return len(overlap) / len(user_labels) > 0.5


@app.get("/api/annotations/{image_id}", summary="Get annotations for an image")
async def get_annotations(image_id: str, current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    try:
        oid = ObjectId(image_id)
    except Exception:
        raise HTTPException(400, "Invalid image ID")

    cursor = db.annotations.find({"image_id": oid})
    annotations = [doc_to_dict(ann) async for ann in cursor]
    final = await db.final_annotations.find_one({"image_id": oid})
    return {"annotations": annotations, "final": doc_to_dict(final)}


# ─── REWARD / LEADERBOARD ROUTES ──────────────────────────────────────────────
@app.get("/api/leaderboard", summary="Get top annotators")
async def leaderboard(limit: int = Query(20, ge=1, le=100)):
    db: AsyncIOMotorDatabase = get_db()
    cursor = db.users.find({"role": "annotator"}).sort("points", -1).limit(limit)
    users = []
    async for u in cursor:
        u = doc_to_dict(u)
        u.pop("hashed_password", None)
        users.append(u)
    return {"leaderboard": users}


@app.get("/api/rewards/daily-challenge", summary="Get daily challenge status")
async def daily_challenge(current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    user = await db.users.find_one({"username": current_user["username"]})
    if not user:
        raise HTTPException(404, "User not found")
    return get_daily_challenge_status(user)


# ─── DASHBOARD / STATS ROUTES ─────────────────────────────────────────────────
@app.get("/api/dashboard/stats", summary="Get platform-wide statistics")
async def dashboard_stats(current_user: dict = Depends(get_current_user)):
    db: AsyncIOMotorDatabase = get_db()
    total = await db.images.count_documents({})
    pending = await db.images.count_documents({"status": "pending"})
    in_progress = await db.images.count_documents({"status": "in_progress"})
    annotated = await db.images.count_documents({"status": {"$in": ["annotated", "final"]}})
    final = await db.images.count_documents({"status": "final"})
    total_users = await db.users.count_documents({"role": "annotator"})
    total_annotations = await db.annotations.count_documents({})

    return {
        "total_images": total,
        "pending_images": pending,
        "in_progress": in_progress,
        "annotated_images": annotated,
        "finalized_images": final,
        "total_annotators": total_users,
        "total_annotations": total_annotations,
    }


# ─── ADMIN ROUTES ─────────────────────────────────────────────────────────────
@app.get("/api/admin/images", summary="Admin: list all images with full details")
async def admin_list_images(
    status: Optional[str] = None,
    page: int = 1,
    limit: int = 50,
    admin: dict = Depends(get_current_admin),
):
    db: AsyncIOMotorDatabase = get_db()
    query = {"status": status} if status else {}
    skip = (page - 1) * limit
    cursor = db.images.find(query).skip(skip).limit(limit).sort("uploaded_at", -1)
    images = [doc_to_dict(img) async for img in cursor]
    total = await db.images.count_documents(query)
    return {"images": images, "total": total}


@app.delete("/api/admin/images/{image_id}", summary="Admin: delete an image")
async def admin_delete_image(image_id: str, admin: dict = Depends(get_current_admin)):
    db: AsyncIOMotorDatabase = get_db()
    try:
        oid = ObjectId(image_id)
    except Exception:
        raise HTTPException(400, "Invalid image ID")
    
    img = await db.images.find_one({"_id": oid})
    if not img:
        raise HTTPException(404, "Image not found")
    
    # Remove physical file
    try:
        Path(img["path"]).unlink(missing_ok=True)
    except Exception as e:
        logger.warning(f"Could not delete file: {e}")
    
    await db.images.delete_one({"_id": oid})
    await db.annotations.delete_many({"image_id": oid})
    await db.final_annotations.delete_one({"image_id": oid})
    return {"success": True, "message": "Image deleted"}


@app.get("/api/admin/analytics", summary="Admin: annotation quality analytics")
async def admin_analytics(admin: dict = Depends(get_current_admin)):
    db: AsyncIOMotorDatabase = get_db()
    
    # Aggregate annotation stats per image
    pipeline = [
        {"$group": {
            "_id": "$image_id",
            "annotator_count": {"$sum": 1},
            "avg_boxes": {"$avg": {"$size": "$boxes"}},
        }},
        {"$group": {
            "_id": None,
            "avg_annotators": {"$avg": "$annotator_count"},
            "avg_boxes_per_image": {"$avg": "$avg_boxes"},
            "total_annotated_images": {"$sum": 1},
        }},
    ]
    result = await db.annotations.aggregate(pipeline).to_list(1)
    stats = result[0] if result else {}
    stats.pop("_id", None)

    # Top annotators by accuracy
    cursor = db.users.find({"role": "annotator", "total_annotations": {"$gt": 0}}).sort("trust_score", -1).limit(10)
    top_annotators = []
    async for u in cursor:
        top_annotators.append({
            "username": u["username"],
            "trust_score": u.get("trust_score", 0),
            "total_annotations": u.get("total_annotations", 0),
            "points": u.get("points", 0),
        })

    return {"annotation_stats": stats, "top_annotators": top_annotators}


@app.get("/api/admin/users", summary="Admin: list all users")
async def admin_list_users(admin: dict = Depends(get_current_admin)):
    db: AsyncIOMotorDatabase = get_db()
    cursor = db.users.find({}).sort("points", -1)
    users = []
    async for u in cursor:
        u = doc_to_dict(u)
        u.pop("hashed_password", None)
        users.append(u)
    return {"users": users}


@app.put("/api/admin/users/{username}/role", summary="Admin: change user role")
async def admin_change_role(
    username: str,
    role: str = Query(..., description="New role: annotator|admin"),
    admin: dict = Depends(get_current_admin),
):
    db: AsyncIOMotorDatabase = get_db()
    if role not in ("annotator", "admin"):
        raise HTTPException(400, "Invalid role")
    result = await db.users.update_one({"username": username}, {"$set": {"role": role}})
    if result.matched_count == 0:
        raise HTTPException(404, "User not found")
    return {"success": True, "username": username, "new_role": role}


@app.get("/api/admin/annotator/{username}/work", summary="Admin: view annotator's submitted work")
async def admin_annotator_work(username: str, admin: dict = Depends(get_current_admin)):
    db: AsyncIOMotorDatabase = get_db()

    # Verify annotator exists
    user = await db.users.find_one({"username": username})
    if not user:
        raise HTTPException(404, "Annotator not found")

    # Get all annotations by this user
    cursor = db.annotations.find({"username": username}).sort("submitted_at", -1)
    annotations = []
    async for ann in cursor:
        # Fetch the image details for each annotation
        image_filename = None
        if ann.get("image_id"):
            try:
                img = await db.images.find_one({"_id": ObjectId(ann["image_id"])})
                if img:
                    image_filename = img.get("filename")
            except Exception:
                pass

        boxes = ann.get("boxes", [])
        labels = list(set(b.get("label", "unknown") for b in boxes))

        annotations.append({
            "image_id": str(ann.get("image_id", "")),
            "image_filename": image_filename,
            "box_count": len(boxes),
            "boxes": boxes,
            "labels": labels,
            "ai_assisted": ann.get("ai_assisted", False),
            "submitted_at": ann.get("submitted_at"),
        })

    return {"username": username, "annotations": annotations}
