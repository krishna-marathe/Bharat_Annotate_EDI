"""
dataset_loader.py - Sample dataset seeder for VisionForge AI

Run this script to populate the database with sample placeholder images
using publicly available test images from the web (Lorem Picsum).

Usage:
    python dataset_loader.py

This will:
  1. Download 10 sample placeholder images to dataset/unlabeled_images/
  2. Run YOLOv8 detection on each
  3. Insert image records into MongoDB
"""
import asyncio
import os
import urllib.request
from pathlib import Path
from datetime import datetime

# Ensure we can import backend modules
import sys
sys.path.insert(0, os.path.dirname(__file__))

from database import connect_db, get_db, close_db
from ai_model import load_model, detect_objects, classify_difficulty
from dotenv import load_dotenv

load_dotenv()

UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", "../dataset/unlabeled_images"))
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

# Sample images from Lorem Picsum (free stock photos)
SAMPLE_IMAGE_URLS = [
    ("https://picsum.photos/seed/street/640/480",   "street_scene.jpg"),
    ("https://picsum.photos/seed/market/640/480",   "market_scene.jpg"),
    ("https://picsum.photos/seed/park/640/480",     "park_scene.jpg"),
    ("https://picsum.photos/seed/traffic/640/480",  "traffic_scene.jpg"),
    ("https://picsum.photos/seed/animals/640/480",  "animals_scene.jpg"),
    ("https://picsum.photos/seed/city/640/480",     "city_scene.jpg"),
    ("https://picsum.photos/seed/village/640/480",  "village_scene.jpg"),
    ("https://picsum.photos/seed/school/640/480",   "school_scene.jpg"),
    ("https://picsum.photos/seed/temple/640/480",   "temple_scene.jpg"),
    ("https://picsum.photos/seed/farm/640/480",     "farm_scene.jpg"),
]


async def seed_dataset():
    """Download sample images and insert them into MongoDB."""
    await connect_db()
    db = get_db()
    load_model()  # Load YOLOv8 (or mock fallback)

    print(f"\n🌱 VisionForge AI - Dataset Seeder")
    print(f"   Saving images to: {UPLOAD_DIR.resolve()}\n")

    inserted = 0
    for url, filename in SAMPLE_IMAGE_URLS:
        dest = UPLOAD_DIR / filename

        # Download if not already present
        if not dest.exists():
            print(f"⬇️  Downloading {filename}…", end=" ")
            try:
                urllib.request.urlretrieve(url, str(dest))
                print("✅")
            except Exception as e:
                print(f"❌ Failed: {e}")
                continue
        else:
            print(f"✅ {filename} already exists, skipping download.")

        # Check if already in DB
        existing = await db.images.find_one({"filename": filename})
        if existing:
            print(f"   ↳ Already in DB, skipping insert.\n")
            continue

        # Run AI detection
        print(f"🔍 Running detection on {filename}…", end=" ")
        detections = detect_objects(str(dest))
        difficulty = classify_difficulty(detections)
        print(f"Found {len(detections)} objects. Difficulty: {difficulty}")

        # Insert into DB
        img_doc = {
            "filename": filename,
            "original_name": filename,
            "path": str(dest),
            "status": "pending",
            "difficulty": difficulty,
            "annotation_count": 0,
            "assigned_to": [],
            "ai_detections": detections,
            "uploaded_at": datetime.utcnow(),
            "uploaded_by": "system",
        }
        await db.images.insert_one(img_doc)
        inserted += 1
        print(f"   ↳ Inserted into database.\n")

    print(f"\n✅ Done! {inserted} new image(s) added to dataset.")
    print(f"   Open VisionForge AI and go to 'Annotate' to start labeling!\n")
    await close_db()


if __name__ == "__main__":
    asyncio.run(seed_dataset())
