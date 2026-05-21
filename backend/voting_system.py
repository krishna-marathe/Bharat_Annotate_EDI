"""
voting_system.py - Majority voting algorithm for VisionForge AI

Collects annotations from multiple users and finalizes labels
only when >50% of annotators agree on a label for a bounding box.
"""
from datetime import datetime
from collections import Counter
from typing import List, Dict, Any
import logging

logger = logging.getLogger(__name__)


def compute_iou(box1: dict, box2: dict) -> float:
    """
    Compute Intersection over Union (IoU) between two bounding boxes.
    Boxes: {x, y, w, h} where (x,y) is top-left corner, w/h are dimensions.
    """
    x1, y1, w1, h1 = box1["x"], box1["y"], box1["w"], box1["h"]
    x2, y2, w2, h2 = box2["x"], box2["y"], box2["w"], box2["h"]

    # Intersection bounds
    xi1 = max(x1, x2)
    yi1 = max(y1, y2)
    xi2 = min(x1 + w1, x2 + w2)
    yi2 = min(y1 + h1, y2 + h2)

    inter_w = max(0, xi2 - xi1)
    inter_h = max(0, yi2 - yi1)
    intersection = inter_w * inter_h

    # Union area
    union = w1 * h1 + w2 * h2 - intersection
    if union == 0:
        return 0.0
    return intersection / union


def cluster_boxes(all_boxes: List[dict], iou_threshold: float = 0.4) -> List[List[dict]]:
    """
    Group bounding boxes from multiple annotators into spatial clusters.
    Boxes that overlap significantly (IoU > threshold) belong to the same object.
    Returns a list of clusters, each cluster being a list of annotation boxes.
    """
    clusters: List[List[dict]] = []

    for box in all_boxes:
        matched = False
        for cluster in clusters:
            # Use the first box in the cluster as reference
            if compute_iou(box, cluster[0]) >= iou_threshold:
                cluster.append(box)
                matched = True
                break
        if not matched:
            clusters.append([box])

    return clusters


def vote_on_label(cluster: List[dict]) -> Dict[str, Any]:
    """
    Given a cluster of boxes for the same object, vote on the winning label.
    Returns the winning label if it has >50% votes, else None.
    """
    labels = [box.get("label", "unknown").lower() for box in cluster]
    total = len(labels)
    if total == 0:
        return None

    label_counts = Counter(labels)
    winner_label, winner_votes = label_counts.most_common(1)[0]
    agreement_pct = winner_votes / total

    return {
        "label": winner_label,
        "votes": winner_votes,
        "total": total,
        "agreement_pct": round(agreement_pct * 100, 1),
        "accepted": agreement_pct > 0.5,
        "voters": [box.get("user_id") for box in cluster],
    }


def process_annotations(image_id: str, annotations: List[dict]) -> Dict[str, Any]:
    """
    Main voting pipeline:
    1. Collect all boxes from all annotators.
    2. Cluster spatially overlapping boxes.
    3. Vote on labels within each cluster.
    4. Accept clusters with >50% agreement.

    Parameters:
        image_id: MongoDB image ID string
        annotations: list of annotation docs from DB
            [{ user_id, boxes: [{label, x, y, w, h}] }, ...]

    Returns: voting result dict with accepted_boxes and status
    """
    # Flatten all boxes, tagging each with the user_id who drew it
    all_boxes = []
    annotator_count = len(annotations)

    for annotation in annotations:
        user_id = str(annotation.get("user_id", ""))
        username = annotation.get("username", "")
        for box in annotation.get("boxes", []):
            all_boxes.append({**box, "user_id": user_id, "username": username})

    if not all_boxes:
        logger.warning(f"No boxes found for image {image_id}")
        return {"status": "no_annotations", "accepted_boxes": [], "rejected_boxes": []}

    # Cluster spatially overlapping boxes
    clusters = cluster_boxes(all_boxes)
    logger.info(f"Image {image_id}: {len(all_boxes)} boxes → {len(clusters)} clusters from {annotator_count} annotators")

    accepted_boxes = []
    rejected_boxes = []

    for cluster in clusters:
        result = vote_on_label(cluster)
        if result and result["accepted"]:
            # Compute average bounding box coordinates for accepted cluster
            avg_box = {
                "x": round(sum(b["x"] for b in cluster) / len(cluster), 2),
                "y": round(sum(b["y"] for b in cluster) / len(cluster), 2),
                "w": round(sum(b["w"] for b in cluster) / len(cluster), 2),
                "h": round(sum(b["h"] for b in cluster) / len(cluster), 2),
                "label": result["label"],
                "votes": result["votes"],
                "total": result["total"],
                "agreement_pct": result["agreement_pct"],
                "voters": result["voters"],
            }
            accepted_boxes.append(avg_box)
        else:
            # Record the rejected cluster for re-annotation
            rejected_boxes.append({
                "cluster_size": len(cluster),
                "label_counts": dict(Counter([b.get("label") for b in cluster])),
                "boxes": cluster,
            })

    # Determine overall status
    if accepted_boxes and not rejected_boxes:
        status = "finalized"
    elif accepted_boxes and rejected_boxes:
        status = "partial"
    else:
        status = "needs_reannotation"

    return {
        "image_id": image_id,
        "status": status,
        "annotator_count": annotator_count,
        "accepted_boxes": accepted_boxes,
        "rejected_boxes": rejected_boxes,
        "finalized_at": datetime.utcnow().isoformat(),
    }


def should_trigger_voting(annotation_count: int, min_annotators: int = 3) -> bool:
    """
    Trigger voting only when the minimum number of annotators have submitted.
    Default: require at least 3 annotators.
    """
    return annotation_count >= min_annotators
