"""
ai_model.py - YOLOv8 object detection inference for VisionForge AI

Uses Ultralytics YOLOv8 to detect objects in uploaded images and
return suggested bounding box annotations.

Falls back to a mock detector if the model is not available,
enabling frontend development without GPU/model requirements.
"""
import os
import logging
from pathlib import Path
from typing import List, Dict, Any
from PIL import Image

logger = logging.getLogger(__name__)

# Model singleton – loaded once on startup
_model = None
_model_name = "yolov8n.pt"  # YOLOv8 nano (fastest, smallest)


def load_model(model_name: str = "yolov8n.pt"):
    """
    Load the YOLOv8 model.
    Downloads automatically on first run if not cached.
    """
    global _model, _model_name
    try:
        from ultralytics import YOLO
        _model = YOLO(model_name)
        _model_name = model_name
        logger.info(f"YOLOv8 model '{model_name}' loaded successfully.")
    except Exception as e:
        logger.warning(f"Could not load YOLOv8 ({e}). Using mock detector.")
        _model = None


def _mock_detect(image_path: str) -> List[Dict[str, Any]]:
    """
    Mock detector for development/testing without a GPU.
    Returns realistic-looking fake boxes based on image dimensions.
    """
    try:
        with Image.open(image_path) as img:
            w, h = img.size
    except Exception:
        w, h = 640, 480

    # Return two mock detections to simulate real output
    mock_labels = ["person", "car", "dog", "bicycle", "cat", "bird", "truck"]
    import random
    random.seed(abs(hash(image_path)) % 9999)

    results = []
    num_boxes = random.randint(1, 3)
    for i in range(num_boxes):
        bx = random.uniform(0.05, 0.5)
        by = random.uniform(0.05, 0.5)
        bw = random.uniform(0.1, 0.35)
        bh = random.uniform(0.1, 0.35)
        label = random.choice(mock_labels)
        results.append({
            "label": label,
            "confidence": round(random.uniform(0.55, 0.97), 2),
            "x": round(bx * w, 1),
            "y": round(by * h, 1),
            "w": round(bw * w, 1),
            "h": round(bh * h, 1),
            "x_norm": round(bx, 4),
            "y_norm": round(by, 4),
            "w_norm": round(bw, 4),
            "h_norm": round(bh, 4),
            "source": "mock",
        })

    return results


def detect_objects(image_path: str, confidence_threshold: float = 0.4) -> List[Dict[str, Any]]:
    """
    Run object detection on an image and return suggested annotations.

    Parameters:
        image_path: absolute path to the image file
        confidence_threshold: minimum confidence score to include (0-1)

    Returns:
        List of detection dicts:
        [
          {
            label: str,       # COCO class name
            confidence: float,
            x: float,         # pixel coords (top-left)
            y: float,
            w: float,         # pixel dimensions
            h: float,
            x_norm: float,    # relative [0,1]
            y_norm: float,
            w_norm: float,
            h_norm: float,
            source: "yolo" | "mock"
          },
          ...
        ]
    """
    if not Path(image_path).exists():
        logger.error(f"Image not found: {image_path}")
        return []

    if _model is None:
        logger.info("Using mock detector (YOLOv8 not loaded).")
        return _mock_detect(image_path)

    try:
        results = _model(image_path, conf=confidence_threshold, verbose=False)
        detections = []

        with Image.open(image_path) as img:
            img_w, img_h = img.size

        for result in results:
            for box in result.boxes:
                conf = float(box.conf[0])
                if conf < confidence_threshold:
                    continue

                cls_id = int(box.cls[0])
                label = result.names.get(cls_id, "unknown")

                # xyxy format → convert to xywh
                x1, y1, x2, y2 = box.xyxy[0].tolist()
                bx, by = x1, y1
                bw, bh = x2 - x1, y2 - y1

                detections.append({
                    "label": label,
                    "confidence": round(conf, 3),
                    "x": round(bx, 1),
                    "y": round(by, 1),
                    "w": round(bw, 1),
                    "h": round(bh, 1),
                    "x_norm": round(bx / img_w, 4),
                    "y_norm": round(by / img_h, 4),
                    "w_norm": round(bw / img_w, 4),
                    "h_norm": round(bh / img_h, 4),
                    "source": "yolo",
                })

        logger.info(f"YOLOv8 detected {len(detections)} objects in {image_path}")
        return detections

    except Exception as e:
        logger.error(f"YOLOv8 inference failed: {e}. Falling back to mock.")
        return _mock_detect(image_path)


def classify_difficulty(detections: List[Dict]) -> str:
    """
    Estimate annotation difficulty based on detection count and confidence.
    Used by the smart task allocator to route hard images to trusted annotators.
    """
    if not detections:
        return "hard"  # No AI hint → harder to annotate

    avg_conf = sum(d["confidence"] for d in detections) / len(detections)
    count = len(detections)

    if count <= 2 and avg_conf >= 0.75:
        return "easy"
    elif count <= 4 and avg_conf >= 0.55:
        return "medium"
    else:
        return "hard"
