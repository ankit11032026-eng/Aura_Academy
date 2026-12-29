# 🌟 AURA ACADEMY - Ultra-Futuristic School Management Platform

An **enterprise-grade, fully-featured online school management system** built with **MERN Stack** and **React Native-ready API-first architecture**. Features include live classes, interactive whiteboard, AI-powered exam generation, complete LMS, and multi-role authentication.

---

## 📋 Table of Contents
- [Architecture Overview](#-architecture-overview)
- [Project Structure](#-project-structure)
- [Core Features](#-core-features)
- [Tech Stack](#-tech-stack)
- [Installation & Setup](#-installation--setup)
- [Environment Variables](#-environment-variables)
- [API Routes](#-api-routes)
- [Database Schema](#-database-schema)
- [Mobile App Integration](#-mobile-app-readiness)

---

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                     CLIENT LAYER                                 │
├──────────────────┬──────────────────┬──────────────────┐─────────┤
│  React Web       │  React Native    │  Mobile Browser  │ Tablets │
│  (SPA)           │  (iOS/Android)   │  (Responsive)    │ (PWA)   │
└────────┬─────────┴──────────┬───────┴──────────┬──────┴────┬────┘
         │                    │                  │           │
         └────────────────────┴──────────────────┴───────────┘
                              │
                ┌─────────────▼──────────────┐
                │   API Gateway (REST/WS)   │
                │  (JWT Auth + Rate Limit)  │
                └─────────────┬──────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
    ┌────▼────┐          ┌────▼────┐         ┌────▼────┐
    │  Auth   │          │   Core  │         │ Real-   │
    │  Routes │          │   REST  │         │ Time    │
    │ (JWT)   │          │ Routes  │         │ Socket  │
    └────┬────┘          └────┬────┘         └────┬────┘
         │                    │                    │
         └────────────────────┼────────────────────┘
                              │
                   ┌──────────▼──────────┐
                   │  MongoDB Atlas      │
                   │  (All Collections)  │
                   └─────────────────────┘
                              │
         ┌────────────────────┼────────────────────┐
         │                    │                    │
    ┌────▼────┐          ┌────▼────┐         ┌────▼────┐
    │   AWS   │          │ Gemini  │         │ Jitsi   │
    │    S3   │          │   API   │         │  Meet   │
    │ (Files) │          │(AI Exam)│         │(Classes)│
    └─────────┘          └─────────┘         └─────────┘
```

---

## 📁 Project Structure

```
AURA_ACADEMY/
├── backend/
│   ├── config/
│   │   ├── db.js                 # MongoDB connection
│   │   ├── gemini.js             # Gemini AI config
│   │   └── s3.js                 # AWS S3 config
│   ├── models/
│   │   ├── User.js               # Base user schema
│   │   ├── StudentProfile.js      # Student-specific fields
│   │   ├── Class.js              # Class/Grade structure
│   │   ├── Note.js               # E-Notes storage
│   │   ├── Exam.js               # Exam questions
│   │   ├── ExamSubmission.js      # Student answers
│   │   └── LiveClass.js          # Class sessions
│   ├── middleware/
│   │   ├── authMiddleware.js      # JWT verification
│   │   └── roleMiddleware.js      # RBAC handler
│   ├── controllers/
│   │   ├── authController.js      # Login/Register
│   │   ├── examController.js      # Exam operations
│   │   ├── geminiController.js    # AI question gen
│   │   ├── classController.js     # Class management
│   │   └── noteController.js      # E-Notes ops
│   ├── routes/
│   │   ├── authRoutes.js          # Auth endpoints
│   │   ├── examRoutes.js          # Exam endpoints
│   │   ├── classRoutes.js         # Class endpoints
│   │   └── noteRoutes.js          # Note endpoints
│   ├── socket/
│   │   └── whiteboardSocket.js    # Real-time whiteboard
│   ├── utils/
│   │   ├── tokenGenerator.js      # JWT utilities
│   │   └── validators.js          # Input validation
│   ├── server.js                  # Entry point
│   ├── package.json               # Dependencies
│   └── .env                       # Configuration
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Auth/
│   │   │   │   ├── LoginPortal.jsx     # Multi-role login
│   │   │   │   └── RegisterCard.jsx    # Registration
│   │   │   ├── LiveClass/
│   │   │   │   ├── VideoStream.jsx     # Jitsi embed
│   │   │   │   └── Whiteboard.jsx      # Fabric.js canvas
│   │   │   ├── Exams/
│   │   │   │   ├── AIGenerator.jsx     # Gemini form
│   │   │   │   ├── ExamPreview.jsx     # Question review
│   │   │   │   └── TestEngine.jsx      # Live test UI
│   │   │   ├── Dashboard/
│   │   │   │   ├── AdminDash.jsx       # Super admin view
│   │   │   │   ├── TeacherDash.jsx     # Teacher view
│   │   │   │   ├── StudentDash.jsx     # Student view
│   │   │   │   └── ParentDash.jsx      # Parent view
│   │   │   └── Shared/
│   │   │       ├── GlassCard.jsx       # UI component
│   │   │       └── TopNav.jsx          # Navigation
│   │   ├── pages/
│   │   ├── hooks/
│   │   │   ├── useAuth.js              # Auth logic
│   │   │   └── useSocket.js            # Socket hook
│   │   ├── context/
│   │   │   └── AuthContext.jsx         # Global auth state
│   │   ├── utils/
│   │   │   ├── api.js                  # API calls
│   │   │   └── validators.js           # Validation helpers
│   │   ├── styles/
│   │   │   └── globals.css             # Tailwind config
│   │   └── App.jsx
│   ├── public/
│   ├── package.json
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── docs/
│   ├── ARCHITECTURE.md            # Detailed architecture
│   ├── API_REFERENCE.md           # API documentation
│   └── DEPLOYMENT.md              # Deployment guide
│
└── .gitignore
```

---

## ✨ Core Features

### 🔐 Authentication & Multi-Role System
- **4 Distinct Portals**: Admin, Teacher, Student, Parent
- **JWT + Refresh Tokens**: Secure, stateless authentication
- **RBAC**: Role-based access control with middleware
- **OTP Verification**: Optional 2FA for enhanced security

### 📺 Live Class Engine
- **Jitsi Meet Integration**: HD video conferencing with recording
- **Real-Time Whiteboard**: Fabric.js multi-user drawing canvas
- **Auto-Attendance**: Automatic marking on class join
- **Class Controls**: Mute/unmute, hand raise, screen share

### 🎓 E-Notes & Digital Library
- **Multi-Format Support**: PDF, PPT, DOCX uploads
- **Cloud Storage**: AWS S3 / Cloudinary integration
- **Organized Hierarchy**: Class → Subject → Chapter → Topic
- **Viewer Restrictions**: Screenshot/download toggles

### 📝 Exams & Assessment
- **MCQ Test Engine**: Live timer, auto-scoring, pagination
- **Anti-Cheating**: Tab-switch detection, context-menu disable
- **Offline Exams**: Timetable, manual marking, PDF generation
- **Marksheet Portal**: Auto-generated term reports

### 🤖 AI Question Generator
- **Gemini 1.5 Flash API**: Powered by Google's latest LLM
- **Smart Parameters**: Subject, Class, Chapter, Count, Difficulty
- **JSON Schema Validation**: Structured output guarantees
- **Editable Preview**: Modify questions before saving

### 👥 Parent-Student Portal
- **Real-Time Tracking**: Attendance, marks, progress
- **Fee Payment**: Razorpay integration
- **Direct Messaging**: Teacher-parent communication
- **Report Cards**: Digital, downloadable marksheets

---

## 🛠️ Tech Stack

**Backend:**
- Node.js + Express.js
- MongoDB + Mongoose
- Socket.io (Real-time whiteboard)
- Google Gemini API (AI)
- AWS S3 + Cloudinary (File storage)
- JWT + bcrypt (Security)

**Frontend:**
- React 18 + Vite
- Tailwind CSS + Glassmorphism
- Fabric.js (Whiteboard)
- Jitsi Meet IFrame API
- Zustand (State management)
- React Query (Data fetching)

**Mobile:**
- React Native (Zero backend changes)
- Expo (Optional)
- React Native Socket.io
- React Native WebView (For embedded content)

**DevOps:**
- Docker (Containerization)
- AWS EC2 / Railway / Render (Hosting)
- MongoDB Atlas (Cloud DB)

---

## 🚀 Installation & Setup

### Prerequisites
```bash
Node.js >= 18.0.0
MongoDB >= 5.0
npm or yarn
AWS S3 account
Google Gemini API key
```

### Backend Setup
```bash
cd backend
npm install

# Create .env file
cp .env.example .env

# Start development server
npm run dev

# Build for production
npm run build
```

### Frontend Setup
```bash
cd frontend
npm install

# Create .env file
cp .env.example .env

# Development
npm run dev

# Build for production
npm run build
```

---

## 🔐 Environment Variables

### Backend (.env)
```
# Server
PORT=5000
NODE_ENV=development

# MongoDB
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/aura_academy

# JWT
JWT_SECRET=your_super_secret_jwt_key_min_32_chars
JWT_REFRESH_SECRET=your_refresh_secret_key
JWT_EXPIRE=24h

# Gemini AI
GEMINI_API_KEY=your_gemini_api_key

# AWS S3
AWS_ACCESS_KEY_ID=your_access_key
AWS_SECRET_ACCESS_KEY=your_secret_key
AWS_S3_BUCKET=aura-academy-bucket
AWS_REGION=us-east-1

# Jitsi Meet
JITSI_DOMAIN=meet.jit.si
JITSI_API_DOMAIN=api.jitsi.net

# Razorpay
RAZORPAY_KEY_ID=your_key_id
RAZORPAY_KEY_SECRET=your_key_secret

# Email (Optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
```

### Frontend (.env)
```
VITE_API_URL=http://localhost:5000
VITE_SOCKET_URL=http://localhost:5000
VITE_JITSI_DOMAIN=meet.jit.si
VITE_GEMINI_API_KEY=your_gemini_api_key
```

---

## 🌐 Core API Routes

### Authentication
```
POST   /api/auth/admin/register        - Super Admin registration
POST   /api/auth/login                 - Universal login
POST   /api/auth/refresh-token         - Token refresh
POST   /api/auth/logout                - Logout
GET    /api/auth/me                    - Current user profile
```

### Classes
```
GET    /api/classes                    - List all classes
POST   /api/classes                    - Create class (admin)
GET    /api/classes/:id                - Get class details
PUT    /api/classes/:id                - Update class
DELETE /api/classes/:id                - Delete class
```

### E-Notes
```
POST   /api/notes/upload               - Upload note (teacher)
GET    /api/notes                      - List notes
GET    /api/notes/:id                  - Get note details
DELETE /api/notes/:id                  - Delete note
GET    /api/notes/download/:id         - Download note
```

### Exams
```
POST   /api/exams                      - Create exam (teacher)
GET    /api/exams                      - List exams
GET    /api/exams/:id                  - Get exam details
POST   /api/exams/:id/submit           - Submit exam (student)
GET    /api/exams/:id/results          - Get results
DELETE /api/exams/:id                  - Delete exam
```

### AI Question Generator
```
POST   /api/gemini/generate-questions  - Generate questions with Gemini
POST   /api/gemini/generate-and-preview - Generate + preview
POST   /api/gemini/save-exam           - Save generated exam
```

### Live Classes
```
POST   /api/live-classes/start         - Start class (teacher)
GET    /api/live-classes/:id           - Get class details
POST   /api/live-classes/:id/attendance - Mark attendance
GET    /api/live-classes/:id/recordings - Get recordings
```

---

## 💾 Database Schema Overview

### Users Collection
- _id, email, phone, password (hashed)
- role (admin/teacher/student/parent)
- profile (name, avatar, bio)
- isVerified, createdAt, updatedAt

### StudentProfile Collection
- _id, userId (ref), rollNumber, class (ref)
- subjects, dateOfBirth, parentContact
- academicYear

### Class Collection
- _id, name, section, academicYear
- subjects [array], teachers [array of refs]
- schedule, createdAt

### Note Collection
- _id, title, description, fileUrl (S3/Cloudinary)
- class (ref), subject, chapter, topic
- uploadedBy (teacher ref), downloadCount

### Exam Collection
- _id, title, subject, class (ref)
- questions [array], totalMarks, duration
- startTime, endTime, createdBy (teacher ref)

### ExamSubmission Collection
- _id, examId (ref), studentId (ref)
- answers [array], submittedAt, score
- flaggedQuestions [array]

### LiveClass Collection
- _id, classId (ref), teacherId (ref)
- startTime, endTime, jitsiRoomId
- attendees [array], recordingUrl
- whiteboardData [array of snapshots]

---

## 📱 Mobile App Readiness

All APIs are **100% React Native compatible**. No backend modifications needed!

### Integration Steps
```javascript
// React Native Setup
import axios from 'axios';
import io from 'socket.io-client';

const API_URL = 'https://api.auraacademy.com';
const SOCKET_URL = 'https://api.auraacademy.com';

const api = axios.create({
  baseURL: API_URL,
  timeout: 10000,
});

const socket = io(SOCKET_URL, {
  transports: ['websocket', 'polling'],
});

// Use same services, hooks, and state management
// Just replace React components with React Native
```

### Key React Native Adaptations
- Replace React components with React Native equivalents
- Use `react-native-socket.io` for WebSocket events
- Replace `fetch` with `axios` (already configured)
- Use `react-native-gesture-handler` for touch events
- Use `expo-camera` for video/camera features
- Whiteboard: Use `react-native-skia` instead of Fabric.js
- File uploads: Use `react-native-document-picker`

---

## 📦 Deployment

### Docker Deployment
```bash
docker build -t aura-academy .
docker run -p 5000:5000 --env-file .env aura-academy
```

### Cloud Hosting
- **Frontend**: Vercel, Netlify, AWS CloudFront
- **Backend**: Railway, Render, AWS EC2, DigitalOcean
- **Database**: MongoDB Atlas (Free tier available)
- **Storage**: AWS S3, Cloudinary

---

## 🤝 Contributing

This is a template project. Contributions welcome!

1. Fork the repository
2. Create feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit changes (`git commit -m 'Add AmazingFeature'`)
4. Push to branch (`git push origin feature/AmazingFeature`)
5. Open Pull Request

---

## 📄 License

MIT License - See LICENSE file for details

---

## 🎯 Roadmap

- [ ] Mobile app (React Native) release
- [ ] Advanced analytics dashboard
- [ ] Blockchain-based credentials
- [ ] AR/VR classroom experience
- [ ] Advanced plagiarism detection
- [ ] Video analytics & engagement tracking
- [ ] ML-based personalized learning paths
- [ ] Multi-language support (i18n)

---

## 📞 Support

For issues, feature requests, or contributions:
- GitHub Issues: [Issues](https://github.com/aura-academy/platform/issues)
- Email: support@auraacademy.com
- Discord: [Join Community](https://discord.gg/auraacademy)

---

**Made with ❤️ by the AURA Academy Team | Futuristic Education Technology | 2024**
