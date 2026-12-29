const socketIO = require('socket.io');

let io;

const initializeSocket = (server) => {
  io = socketIO(server, {
    cors: {
      origin: process.env.FRONTEND_URL || 'http://localhost:5173',
      methods: ['GET', 'POST'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      credentials: true,
    },
    transports: ['websocket', 'polling'],
    pingInterval: 25000,
    pingTimeout: 60000,
  });

  // Map to store active rooms
  const whiteboardRooms = new Map();

  // ==================== CONNECTION ====================
  io.on('connection', (socket) => {
    console.log(`🔌 User connected: ${socket.id}`);

    // ==================== WHITEBOARD EVENTS ====================

    /**
     * Join whiteboard session
     * Event: join-whiteboard
     * Data: { roomId, userId, userName }
     */
    socket.on('join-whiteboard', (data) => {
      const { roomId, userId, userName } = data;

      socket.join(roomId);

      if (!whiteboardRooms.has(roomId)) {
        whiteboardRooms.set(roomId, {
          participants: [],
          drawings: [],
          createdAt: new Date(),
        });
      }

      const room = whiteboardRooms.get(roomId);
      room.participants.push({
        socketId: socket.id,
        userId,
        userName,
        joinedAt: new Date(),
      });

      // Notify others in room
      socket.to(roomId).emit('user-joined', {
        userId,
        userName,
        totalParticipants: room.participants.length,
      });

      console.log(`✏️ ${userName} joined whiteboard ${roomId}`);
    });

    /**
     * Draw on whiteboard
     * Event: draw
     * Data: { roomId, x, y, color, size, tool }
     */
    socket.on('draw', (data) => {
      const { roomId } = data;

      // Store drawing data
      if (whiteboardRooms.has(roomId)) {
        whiteboardRooms.get(roomId).drawings.push({
          timestamp: new Date(),
          data,
        });
      }

      // Broadcast to all users in room
      socket.to(roomId).emit('draw', data);
    });

    /**
     * Clear canvas
     * Event: clear-canvas
     * Data: { roomId }
     */
    socket.on('clear-canvas', (data) => {
      const { roomId } = data;

      if (whiteboardRooms.has(roomId)) {
        whiteboardRooms.get(roomId).drawings = [];
      }

      socket.to(roomId).emit('clear-canvas');
    });

    /**
     * Undo last action
     * Event: undo
     * Data: { roomId }
     */
    socket.on('undo', (data) => {
      const { roomId } = data;

      if (whiteboardRooms.has(roomId)) {
        const room = whiteboardRooms.get(roomId);
        if (room.drawings.length > 0) {
          room.drawings.pop();
        }
      }

      socket.to(roomId).emit('undo');
    });

    /**
     * Sync entire canvas (for new joiners)
     * Event: sync-canvas
     * Data: { roomId }
     */
    socket.on('sync-canvas', (data) => {
      const { roomId } = data;

      if (whiteboardRooms.has(roomId)) {
        const drawings = whiteboardRooms.get(roomId).drawings;
        socket.emit('canvas-state', { drawings });
      }
    });

    /**
     * Snapshot whiteboard
     * Event: take-snapshot
     * Data: { roomId, imageData, description }
     */
    socket.on('take-snapshot', (data) => {
      const { roomId, imageData, description } = data;

      socket.to(roomId).emit('snapshot-taken', {
        imageData,
        description,
        timestamp: new Date(),
      });

      console.log(`📸 Snapshot taken in room ${roomId}`);
    });

    // ==================== LIVE CLASS EVENTS ====================

    /**
     * Join live class
     * Event: join-class
     * Data: { classId, userId, userName, role }
     */
    socket.on('join-class', (data) => {
      const { classId, userId, userName, role } = data;

      socket.join(classId);

      socket.to(classId).emit('user-joined-class', {
        userId,
        userName,
        role,
        timestamp: new Date(),
      });

      console.log(`👤 ${userName} joined class ${classId}`);
    });

    /**
     * Send chat message
     * Event: send-message
     * Data: { classId, userId, userName, message }
     */
    socket.on('send-message', (data) => {
      const { classId, userId, userName, message } = data;

      io.to(classId).emit('receive-message', {
        userId,
        userName,
        message,
        timestamp: new Date(),
      });
    });

    /**
     * Raise hand
     * Event: raise-hand
     * Data: { classId, userId, userName }
     */
    socket.on('raise-hand', (data) => {
      const { classId, userId, userName } = data;

      socket.to(classId).emit('hand-raised', {
        userId,
        userName,
        timestamp: new Date(),
      });
    });

    /**
     * Lower hand
     * Event: lower-hand
     * Data: { classId, userId }
     */
    socket.on('lower-hand', (data) => {
      const { classId, userId } = data;

      socket.to(classId).emit('hand-lowered', { userId });
    });

    /**
     * Answer question (for student)
     * Event: answer-question
     * Data: { classId, questionId, answer, userId }
     */
    socket.on('answer-question', (data) => {
      const { classId, questionId, answer, userId } = data;

      socket.to(classId).emit('student-answered', {
        questionId,
        userId,
        timestamp: new Date(),
      });
    });

    /**
     * Screen share started
     * Event: screen-share-start
     * Data: { classId, userId, userName }
     */
    socket.on('screen-share-start', (data) => {
      const { classId, userId, userName } = data;

      socket.to(classId).emit('screen-share-started', {
        userId,
        userName,
      });
    });

    /**
     * Screen share ended
     * Event: screen-share-end
     * Data: { classId, userId }
     */
    socket.on('screen-share-end', (data) => {
      const { classId, userId } = data;

      socket.to(classId).emit('screen-share-ended', { userId });
    });

    /**
     * Attendance marked
     * Event: attendance-marked
     * Data: { classId, userId, status }
     */
    socket.on('attendance-marked', (data) => {
      const { classId, userId, status } = data;

      socket.to(classId).emit('attendance-update', {
        userId,
        status,
        timestamp: new Date(),
      });
    });

    // ==================== DISCONNECT ====================

    socket.on('disconnect', () => {
      console.log(`❌ User disconnected: ${socket.id}`);

      // Remove from all whiteboard rooms
      whiteboardRooms.forEach((room, roomId) => {
        const idx = room.participants.findIndex((p) => p.socketId === socket.id);
        if (idx > -1) {
          const participant = room.participants[idx];
          room.participants.splice(idx, 1);

          io.to(roomId).emit('user-left', {
            userId: participant.userId,
            userName: participant.userName,
            totalParticipants: room.participants.length,
          });

          // Clean up empty rooms
          if (room.participants.length === 0) {
            whiteboardRooms.delete(roomId);
          }
        }
      });
    });

    // ==================== ERROR HANDLING ====================

    socket.on('error', (error) => {
      console.error(`❌ Socket error: ${error}`);
    });
  });

  return io;
};

// Get IO instance
const getIO = () => {
  if (!io) {
    throw new Error('Socket.IO not initialized');
  }
  return io;
};

module.exports = {
  initializeSocket,
  getIO,
};
