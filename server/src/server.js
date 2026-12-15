const http = require('http');
const { Server } = require('socket.io');
const createApp = require('./app');
const { connectDB, disconnectDB } = require('./config/db');
const { PORT, CLIENT_URL } = require('./config/env');
const { initSocket } = require('./sockets/socketManager');
const { seedDatabaseIfEmpty } = require('./seeds/seed');
const { initScheduler, stopScheduler } = require('./jobs');

const startServer = async () => {
  try {
    // 1. Connect to Database (auto fallback to in-memory server if URI absent)
    await connectDB();

    // 2. Auto-seed if database has no users
    await seedDatabaseIfEmpty();

    // 3. Create Express App & HTTP Server
    const app = createApp();
    const server = http.createServer(app);

    // 4. Initialize Socket.IO
    const io = new Server(server, {
      cors: {
        origin: '*', // Allow client connections
        methods: ['GET', 'POST'],
      },
      pingTimeout: 60000,
    });
    initSocket(io);

    // 5. Initialize Background Automation Cron Scheduler
    initScheduler();

    // 6. Start Listening
    server.listen(PORT, () => {
      console.log(`
🚀 ========================================================
   Task Manager Server running in ${process.env.NODE_ENV || 'development'} mode
   URL: http://localhost:${PORT}
   Socket.IO: Ready for real-time collaboration
   Cron System: Active & Monitoring
========================================================
      `);
    });

    // Graceful Shutdown Handling
    const handleShutdown = async (signal) => {
      console.log(`\n🛑 Received ${signal}. Gracefully shutting down...`);
      stopScheduler();
      server.close(async () => {
        await disconnectDB();
        console.log('👋 Server terminated cleanly.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => handleShutdown('SIGTERM'));
    process.on('SIGINT', () => handleShutdown('SIGINT'));
  } catch (error) {
    console.error('Fatal startup error:', error);
    process.exit(1);
  }
};

startServer();
