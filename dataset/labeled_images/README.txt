This folder stores finalized labeled annotation files.

After majority voting reaches consensus (>50% agreement),
final annotations are saved in MongoDB and exported here.

Files are stored as JSON in the following format:
{
  "image_id": "...",
  "filename": "image.jpg",
  "final_boxes": [
    {
      "label": "person",
      "x": 100, "y": 50, "w": 200, "h": 300,
      "votes": 3,
      "agreement_pct": 75.0
    }
  ],
  "finalized_at": "2024-01-01T00:00:00"
}
