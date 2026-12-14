import http from 'http';
import { createApp } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './config/database';
import { initSocketServer } from './realtime/socket';

const app = createApp();
const server = http.createServer(app);
const io = initSocketServer(server);

async function startServer() {
  try {
    // Connect to database
    await connectDatabase();

    // Start HTTP/Socket server
    server.listen(env.PORT, () => {
      console.log(`🚀 RMS API Server running on port ${env.PORT} [${env.NODE_ENV}]`);
    });
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
}

// Graceful shutdown
async function gracefulShutdown(signal: string) {
  console.log(`\n🛑 Received ${signal}. Starting graceful shutdown...`);
  server.close(async () => {
    console.log('HTTP server closed');
    await disconnectDatabase();
    process.exit(0);
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

if (env.NODE_ENV !== 'test') {
  startServer();
}

export { app, server, io };
