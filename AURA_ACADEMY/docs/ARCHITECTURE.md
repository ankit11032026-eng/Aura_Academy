# 🏗️ AURA Academy - System Architecture

Comprehensive technical architecture documentation for AURA Academy platform.

---

## System Overview

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT LAYER                              │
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

## Technology Stack

### Frontend
- **Framework**: React 18 + Vite
- **Styling**: Tailwind CSS + Custom Glassmorphism
- **State**: Zustand (lightweight) / React Context
- **HTTP**: Axios + React Query
- **WebSocket**: Socket.io-client
- **Whiteboard**: Fabric.js
- **PDF Viewer**: react-pdf
- **Video Conferencing**: Jitsi Meet IFrame API

### Backend
- **Runtime**: Node.js >= 18
- **Framework**: Express.js
- **Database**: MongoDB with Mongoose ODM
- **Authentication**: JWT + bcrypt
- **File Storage**: AWS S3 / Cloudinary
- **Real-time**: Socket.io
- **AI/ML**: Google Gemini 1.5 Flash API
- **Payments**: Razorpay API

### DevOps
- **Containerization**: Docker
- **Version Control**: Git
- **CI/CD**: GitHub Actions (optional)
- **Hosting**: Render, Railway, AWS, Vercel, Netlify
- **Database**: MongoDB Atlas
- **CDN**: Cloudflare / AWS CloudFront

---

## Database Architecture

### Collections Structure

```
aura_academy/
├── users (Base collection)
│   ├── email (unique, indexed)
│   ├── role (indexed)
│   ├── password (hashed)
│   └── timestamps
│
├── studentProfiles (Extended user data for students)
│   ├── userId (reference)
│   ├── rollNumber (indexed)
│   ├── class (reference)
│   └── academic data
│
├── classes (Class/grade management)
│   ├── className
│   ├── teachers (array of references)
│   ├── students (array of references)
│   └── subjects
│
├── exams (Exam management)
│   ├── title
│   ├── class (reference)
│   ├── questions (embedded array)
│   ├── createdBy (reference)
│   └── status (indexed)
│
├── examSubmissions (Student exam attempts)
│   ├── examId (reference)
│   ├── studentId (reference)
│   ├── answers (embedded array)
│   ├── marksObtained
│   └── status
│
├── notes (E-Notes and digital library)
│   ├── title
│   ├── class (reference)
│   ├── fileUrl (S3 URL)
│   ├── uploadedBy (reference)
│   └── permissions
│
├── liveClasses (Live class sessions)
│   ├── classSessionId
│   ├── jitsiRoomId
│   ├── attendees
│   ├── whiteboardData
│   └── chatMessages
│
└── (Additional collections for features)
```

### Indexing Strategy
```javascript
// Primary indexes (created automatically)
db.users.createIndex({ email: 1 }, { unique: true })
db.users.createIndex({ role: 1, isActive: 1 })
db.studentProfiles.createIndex({ rollNumber: 1, academicYear: 1 })
db.classes.createIndex({ classNumber: 1, section: 1, academicYear: 1 })
db.exams.createIndex({ class: 1, subject: 1, status: 1 })
db.exams.createIndex({ createdBy: 1, isPublished: 1 })
db.notes.createIndex({ class: 1, subject: 1 })
```

---

## API Architecture

### Authentication Flow
```
Client Login
    ↓
POST /api/auth/login
    ↓
Verify Credentials (bcrypt)
    ↓
Generate JWT Token + Refresh Token
    ↓
Return Tokens to Client
    ↓
Client Stores: token (memory), refreshToken (httpOnly cookie)
    ↓
Subsequent Requests: Authorization: Bearer <token>
    ↓
authMiddleware verifies token
    ↓
Request continues with user context
```

### Request/Response Pattern
```javascript
// Success Response
{
  success: true,
  message: "Operation successful",
  data: { ... }
}

// Error Response
{
  success: false,
  message: "Error description",
  code: "ERROR_CODE",
  errors: [ ... ]
}
```

### Rate Limiting
```javascript
// Per role limits
{
  admin: 1000 requests/minute
  teacher: 500 requests/minute
  student: 300 requests/minute
  guest: 100 requests/minute
}
```

---

## Real-time Communication

### Socket.io Events

#### Whiteboard Events
- `join-whiteboard` - Join collaborative whiteboard
- `draw` - Send drawing data
- `clear-canvas` - Clear all drawings
- `undo` - Undo last action
- `sync-canvas` - Sync for new users
- `take-snapshot` - Save whiteboard state

#### Live Class Events
- `join-class` - Join class session
- `send-message` - Chat message
- `raise-hand` - Request to speak
- `lower-hand` - Cancel request
- `answer-question` - Submit answer
- `screen-share-start/end` - Screen sharing
- `attendance-marked` - Attendance update

### Namespace Organization
```
/whiteboard/<classId>     - Whiteboard sessions
/liveclass/<sessionId>    - Live class rooms
/notifications            - Notification service
```

---

## AI Integration

### Gemini API Integration Flow
```
Frontend
    ↓ (POST /api/gemini/generate-questions)
Backend (Gemini Controller)
    ↓
Validate Parameters
    ↓
Call Google Gemini 1.5 Flash API
    ↓ (with JSON schema constraints)
Parse JSON Response
    ↓
Validate Question Structure
    ↓
Return to Frontend
    ↓
Frontend Shows Preview Modal
    ↓
User Saves Exam
    ↓ (POST /api/gemini/save-exam)
Store Questions in MongoDB
```

### JSON Schema for Questions
```javascript
{
  type: "object",
  properties: {
    mcqQuestions: {
      type: "array",
      items: {
        questionNumber: { type: "number" },
        question: { type: "string" },
        options: { type: "object" },
        correctAnswer: { type: "string" },
        marks: { type: "number" }
      }
    },
    shortAnswerQuestions: {
      type: "array",
      items: {
        questionNumber: { type: "number" },
        question: { type: "string" },
        expectedAnswer: { type: "string" },
        marks: { type: "number" }
      }
    }
  }
}
```

---

## File Management

### Upload Flow
```
User Uploads File
    ↓ (Multer middleware)
Validate File Type & Size
    ↓
Generate Unique Name (UUID)
    ↓
Upload to AWS S3 / Cloudinary
    ↓
Get Public URL
    ↓
Store Reference in MongoDB
    ↓
Return URL to Client
```

### S3 Bucket Structure
```
aura-academy-bucket/
├── notes/
│   ├── 2024-01-15/
│   │   ├── uuid-1.pdf
│   │   └── uuid-2.pptx
│
├── exams/
│   ├── marksheets/
│   └── recordings/
│
├── profiles/
│   ├── avatars/
│
└── documents/
    ├── certificates/
    └── transcripts/
```

### Access Control
```javascript
// Public access
https://s3.amazonaws.com/bucket/public-file

// Private signed URL (1 hour expiry)
https://s3.amazonaws.com/bucket/private-file?
  AWSAccessKeyId=...&
  Signature=...&
  Expires=...
```

---

## Security Architecture

### Authentication & Authorization
```javascript
// Token Structure
{
  id: "user_id",
  role: "teacher|student|admin|parent",
  iat: 1234567890,
  exp: 1234567890
}

// Refresh Token
{
  id: "user_id",
  role: "teacher|student|admin|parent",
  type: "refresh",
  iat: 1234567890,
  exp: 1234567890 (7 days)
}
```

### RBAC Matrix
```
Admin:
- create_user, read_user, update_user, delete_user
- manage_classes, manage_exams, manage_notes
- view_reports, manage_system

Teacher:
- create_exam, update_exam, delete_exam
- upload_notes, grade_exam
- manage_attendance, create_assignment
- view_student_progress

Student:
- take_exam, view_notes, submit_assignment
- view_grades, join_class, access_resources

Parent:
- view_child_progress, view_attendance
- view_grades, message_teacher, pay_fees
```

### Data Protection
```
- Passwords: bcrypt (10 rounds)
- API Keys: Stored in environment variables
- Database: MongoDB Atlas encryption at rest
- Transmission: HTTPS/TLS 1.3
- CORS: Whitelisted origins only
```

---

## Performance Optimization

### Caching Strategy
```javascript
// Client-side
- Browser Cache: Static assets (1 day)
- Redux/Zustand: Application state
- React Query: API responses (5 min TTL)

// Server-side
- Response Compression: gzip
- Database: Indexed queries
- S3: CloudFront CDN
```

### Database Optimization
```javascript
// Pagination
limit: 10
page: 1
skip: (page - 1) * limit

// Projection (Return only needed fields)
.select('firstName lastName email')

// Lean queries (Non-document queries)
.lean()  // No conversion to full documents

// Aggregation pipeline
// For complex queries
```

### Load Testing Recommendations
- Tool: Apache JMeter or k6
- Target: 1000 concurrent users
- Endpoints: Login, Create Exam, Submit Exam, Get Results

---

## Monitoring & Logging

### Application Metrics
```
- Request count (per endpoint)
- Response time (p50, p95, p99)
- Error rate
- Active users
- Database connection pool
```

### Error Tracking
```
- Sentry for client-side errors
- Winston for server-side logs
- Datadog for infrastructure
```

### Log Levels
```
ERROR   - Critical failures
WARN    - Important but recoverable
INFO    - General information
DEBUG   - Detailed debugging info
TRACE   - Very detailed tracing
```

---

## Deployment Environments

### Development
- Local MongoDB
- Hot reload enabled
- CORS unrestricted
- Verbose logging

### Staging
- MongoDB Atlas dev
- Environment mirrors production
- Rate limiting enabled
- TLS enabled

### Production
- MongoDB Atlas production
- CDN enabled
- Rate limiting aggressive
- Monitoring active
- Backup automated

---

## References

- [MongoDB Documentation](https://docs.mongodb.com)
- [Express.js Guide](https://expressjs.com)
- [React Documentation](https://react.dev)
- [Socket.io Documentation](https://socket.io)
- [Google Gemini API](https://ai.google.dev)
- [AWS S3 Guide](https://aws.amazon.com/s3)

---

**Last Updated:** 2024
**Version:** 1.0.0
