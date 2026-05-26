const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');

let io;

module.exports = {
  init: (httpServer) => {
    const allowedFrontendOrigins = [
      process.env.FRONTEND_URL,
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:5174',
      'http://127.0.0.1:5174',
    ].filter(Boolean);

    io = new Server(httpServer, {
      cors: {
        origin: allowedFrontendOrigins,
        credentials: true
      }
    });

    io.use((socket, next) => {
      const token = socket.handshake.auth.token;
      if (!token) {
        return next(new Error('Authentication error: Token missing'));
      }
      try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        socket.user = decoded; // { id: '...', role: '...' }
        next();
      } catch (err) {
        next(new Error('Authentication error: Invalid token'));
      }
    });

    io.on('connection', (socket) => {
      console.log(`Socket connected: ${socket.id} (User: ${socket.user.id}, Role: ${socket.user.role})`);
      
      // Automatically join rooms based on role
      if (socket.user.role === 'admin') {
        socket.join('dashboard:admin');
      } else if (socket.user.role === 'superadmin') {
        socket.join('dashboard:superadmin');
        socket.join('dashboard:admin'); // Superadmin can also listen to admin events
      }
      
      // AI dashboard can be listened by admins/superadmins
      if (socket.user.role === 'admin' || socket.user.role === 'superadmin') {
        socket.join('dashboard:ai');
      }

      socket.on('disconnect', () => {
        console.log(`Socket disconnected: ${socket.id}`);
      });
    });

    return io;
  },
  
  getIO: () => {
    if (!io) {
      throw new Error('Socket.io not initialized!');
    }
    return io;
  }
};
