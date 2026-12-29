require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const http = require('http');
const path = require('path');
const { connectDB } = require('./config/db');
const { initializeSocket } = require('./socket/whiteboardSocket');

// Import routes
const authRoutes = require('./routes/authRoutes');
const examRoutes = require('./routes/examRoutes');
const geminiRoutes = require('./routes/geminiRoutes');
const classroomRoutes = require('./routes/classroomRoutes');

const adminRoutes = require('./routes/adminRoutes');
const examTakingRoutes = require('./routes/examTakingRoutes');
const parentRoutes = require('./routes/parentRoutes');

// Initialize Express app
const app = express();
const server = http.createServer(app);

// ==================== MIDDLEWARE ====================

// Security
// Allow the frontend (another port) to display uploaded files
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(
  cors({
    origin: process.env.FRONTEND_URL || 'http://localhost:5173',
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// Logging middleware
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  console.log(`[${timestamp}] ${req.method} ${req.path}`);
  next();
});

// Request timeout
app.use((req, res, next) => {
  req.setTimeout(120000);
  res.setTimeout(120000);
  next();
});

// Uploaded files (notes, assignments, submissions)
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// ==================== INITIALIZE SOCKET.IO ====================
initializeSocket(server);

// ==================== API ROUTES ====================

// Health check
app.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AURA Academy Backend is running',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
  });
});

// API version
app.get('/api', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'AURA Academy API v1',
    endpoints: {
      auth: '/api/auth',
      exams: '/api/exams',
      gemini: '/api/gemini',
      notes: '/api/notes',
      classes: '/api/classes',
      liveClasses: '/api/live-classes',
      assignments: '/api/assignments',
    },
  });
});

// Routes
const apiPrefix = process.env.API_PREFIX || '/api';

app.use(`${apiPrefix}/auth`, authRoutes);
app.use(`${apiPrefix}/exams`, examRoutes);
app.use(`${apiPrefix}/gemini`, geminiRoutes);

// Admin tools and public class list
app.use(apiPrefix, adminRoutes);

// Taking exams, results and PDF reports
app.use(apiPrefix, examTakingRoutes);

// Notes, assignments and live classes
app.use(apiPrefix, classroomRoutes);

// Parent dashboard (read-only, own children only)
app.use(apiPrefix, parentRoutes);

app.use(`${apiPrefix}/classes`, (req, res) => {
  res.status(200).json({ message: 'Classes endpoint - Coming soon' });
});

// ==================== ERROR HANDLING ====================

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    code: 'ROUTE_NOT_FOUND',
    path: req.path,
    method: req.method,
  });
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('❌ Error:', err);

  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  res.status(statusCode).json({
    success: false,
    message,
    code: err.code || 'SERVER_ERROR',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack }),
  });
});

// ==================== DATABASE CONNECTION ====================

const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Start HTTP server
    const PORT = process.env.PORT || 5000;
    server.listen(PORT, () => {
      console.log(`
      ╔════════════════════════════════════════╗
      ║   🌟 AURA ACADEMY BACKEND RUNNING 🌟  ║
      ╚════════════════════════════════════════╝

      🚀 Server: http://localhost:${PORT}
      🔌 WebSocket: ws://localhost:${PORT}
      📝 Environment: ${process.env.NODE_ENV || 'development'}
      🗄️  Database: ${process.env.MONGODB_URI ? 'Atlas' : 'Local'}
      
      📚 API Documentation: http://localhost:${PORT}/api
      💓 Health Check: http://localhost:${PORT}/health
      `);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

// ==================== GRACEFUL SHUTDOWN ====================

const gracefulShutdown = async () => {
  console.log('\n🛑 Shutting down gracefully...');

  server.close(async () => {
    console.log('✅ Server closed');
    process.exit(0);
  });

  // Force shutdown after 10 seconds
  setTimeout(() => {
    console.error('❌ Forced shutdown');
    process.exit(1);
  }, 10000);
};

process.on('SIGINT', gracefulShutdown);
process.on('SIGTERM', gracefulShutdown);

// ==================== START SERVER ====================

startServer();

module.exports = { app, server };