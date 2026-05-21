# VisionForge AI 🔮
## Multilingual AI Human Annotation Platform

> An AI-assisted, majority-voted, multilingual image annotation platform for building high-quality Indian datasets across 10 languages.

---

## ✨ Features

| Feature | Description |
|---|---|
| 🤖 **AI-Assisted Annotation** | YOLOv8 suggests bounding boxes automatically |
| 🗳️ **Majority Voting** | Labels finalized only when >50% annotators agree |
| 🌐 **10 Indian Languages** | Hindi, Marathi, Tamil, Telugu, Kannada, Malayalam, Bengali, Gujarati, Punjabi, English |
| 🏆 **Reward System** | Points, badges, streaks, daily challenges, leaderboard |
| 🛡️ **Trust Scores** | Per-user reliability score based on annotation accuracy |
| 🧠 **Smart Task Allocation** | Hard images routed to high-trust annotators |
| 📊 **Dashboard** | Real-time platform and user statistics |
| ⚙️ **Admin Panel** | Dataset management, user management, quality analytics |

---

## 🏗️ Project Structure

```
VisionForge-AI/
├── backend/
│   ├── main.py               # FastAPI app – all API routes
│   ├── database.py           # MongoDB connection (Motor async)
│   ├── auth.py               # JWT authentication
│   ├── ai_model.py           # YOLOv8 inference + mock fallback
│   ├── voting_system.py      # IoU clustering + majority vote
│   ├── reward_system.py      # Points, badges, streaks
│   ├── translation_system.py # 10 Indian language dictionaries
│   ├── task_allocator.py     # Smart task routing
│   ├── dataset_loader.py     # Sample dataset seeder
│   ├── requirements.txt
│   └── .env
│
├── frontend/
│   ├── pages/
│   │   ├── index.js          # Login / Register
│   │   ├── dashboard.js      # Annotator dashboard
│   │   ├── annotate.js       # Annotation UI
│   │   ├── leaderboard.js    # Leaderboard
│   │   └── admin.js          # Admin panel
│   ├── components/
│   │   ├── Navbar.js         # Top navigation
│   │   └── BoundingBoxCanvas.js  # Canvas drawing + AI box viewer
│   ├── context/
│   │   └── LanguageContext.js    # i18n language state
│   ├── utils/
│   │   └── api.js            # Axios client with JWT interceptors
│   ├── styles/
│   │   └── globals.css       # Premium dark-mode design system
│   ├── package.json
│   └── .env.local
│
└── dataset/
    ├── unlabeled_images/     # Upload images here
    └── labeled_images/       # Finalized annotation outputs
```

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **MongoDB** running locally on port `27017`
  - Install: https://www.mongodb.com/try/download/community
  - Or use MongoDB Atlas (update `MONGODB_URL` in `backend/.env`)

---

### 1. Backend Setup

```bash
cd VisionForge-AI/backend

# Create virtual environment (recommended)
python -m venv venv

# Activate it
# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt

# (Optional) Download YOLOv8 model manually
# It auto-downloads on first run. Requires internet.
# pip install ultralytics
# python -c "from ultralytics import YOLO; YOLO('yolov8n.pt')"

# Start the backend server
uvicorn main:app --reload --port 8000
```

Backend will be available at: **http://localhost:8000**  
API Docs (Swagger UI): **http://localhost:8000/docs**

---

### 2. Seed Sample Dataset (Optional)

```bash
# While backend virtual environment is active:
cd VisionForge-AI/backend
python dataset_loader.py
```

This downloads 10 sample images and populates MongoDB automatically.

---

### 3. Frontend Setup

```bash
cd VisionForge-AI/frontend

# Install dependencies
npm install

# Start development server
npm run dev
```

Frontend will be available at: **http://localhost:3000**

---

### 4. First Login

1. Open **http://localhost:3000**
2. Click **Sign up** and register with any username/email
3. To create an **Admin** account, select **Role: Admin** during registration
4. Login and start annotating!

---

## 🌐 API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login, returns JWT token |
| GET | `/api/auth/me` | Get current user profile |
| POST | `/api/images/upload` | Upload image(s) |
| GET | `/api/images` | List images (with filters) |
| GET | `/api/images/{id}` | Get image + AI suggestions |
| GET | `/api/tasks/next` | Get next annotation task |
| POST | `/api/annotations/submit` | Submit annotation |
| GET | `/api/annotations/{image_id}` | Get all annotations for image |
| GET | `/api/leaderboard` | Get top annotators |
| GET | `/api/dashboard/stats` | Platform statistics |
| GET | `/api/rewards/daily-challenge` | Daily challenge status |
| GET | `/api/translations/{lang}` | Get translations for language |
| GET | `/api/admin/images` | Admin: list all images |
| GET | `/api/admin/users` | Admin: list all users |
| GET | `/api/admin/analytics` | Admin: quality analytics |
| DELETE | `/api/admin/images/{id}` | Admin: delete image |
| PUT | `/api/admin/users/{username}/role` | Admin: change user role |

---

## 🗳️ Majority Voting Algorithm

```
1. Each image requires ≥ 3 annotators
2. All bounding boxes are clustered by spatial overlap (IoU ≥ 0.4)
3. Within each cluster, the most-voted label is selected
4. If votes > 50% of annotators → label ACCEPTED
5. All accepted boxes → saved as final annotation
6. If no majority → image re-queued for annotation
```

---

## 🌐 Supported Languages

| Code | Language | Native |
|---|---|---|
| en | English | English |
| hi | Hindi | हिन्दी |
| mr | Marathi | मराठी |
| ta | Tamil | தமிழ் |
| te | Telugu | తెలుగు |
| kn | Kannada | ಕನ್ನಡ |
| ml | Malayalam | മലയാളം |
| bn | Bengali | বাংলা |
| gu | Gujarati | ગુજરાતી |
| pa | Punjabi | ਪੰਜਾਬੀ |

---

## 🏆 Reward System

| Action | Points |
|---|---|
| Submit annotation | +10 |
| Matches majority vote | +15 bonus |
| Conflicts with majority | -5 |
| Complete daily challenge (5 images) | +20 |
| Consecutive daily streak | +5 × streak |

**Badges:**
- 🌱 Beginner – 50 points
- ⚡ Active – 200 points
- 🎯 Expert – 500 points
- 👑 Master – 1000 points
- 🛡️ Trusted – Trust score ≥ 70%
- 🔥 Daily Warrior – 7-day streak
- 🤝 Team Player – 10 consensus matches

---

## 🧠 AI Model

- **Model:** YOLOv8 Nano (`yolov8n.pt`) – fastest and smallest variant
- **Library:** [Ultralytics](https://docs.ultralytics.com/)
- **Fallback:** If model fails to load (no GPU/internet), a seeded **mock detector** returns realistic suggestions for development
- **Difficulty Classification:**
  - Easy: ≤ 2 objects, avg confidence ≥ 75%
  - Medium: ≤ 4 objects, avg confidence ≥ 55%
  - Hard: >4 objects or low confidence

---

## 🗄️ Database Schema

**MongoDB Collections:**

- `users` – Profile, points, badges, trust score, streak
- `images` – Upload path, status, difficulty, AI detections
- `annotations` – Per-user annotation submissions
- `final_annotations` – Majority-voted final labels

---

## 🔧 Environment Variables

### Backend (`backend/.env`)
```
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=visionforge_ai
SECRET_KEY=your-secret-key
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=1440
UPLOAD_DIR=../dataset/unlabeled_images
LABELED_DIR=../dataset/labeled_images
```

### Frontend (`frontend/.env.local`)
```
NEXT_PUBLIC_API_URL=http://localhost:8000
```

---

## 📦 Running in Production

### Backend
```bash
uvicorn main:app --host 0.0.0.0 --port 8000 --workers 4
```

### Frontend
```bash
npm run build
npm start
```

---

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/new-language`
3. Add translations to `backend/translation_system.py`
4. Submit a Pull Request

---

*Built with ❤️ for advancing AI annotation*
