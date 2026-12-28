const { validateEnv } = require('./config/env');
const { connectDB, closeDB } = require('./config/db');
const { createApp } = require('./app');

const env = validateEnv();
const app = createApp(env);

let server;

const startServer = () => {
  server = app.listen(env.port, () => {
    console.log(`Server running on port ${env.port} in ${env.nodeEnv} mode`);
  });
};

const gracefulShutdown = (signal) => {
  console.log(`${signal} received, shutting down gracefully...`);
  if (!server) {
    process.exit(0);
  }

  const forceExitTimer = setTimeout(() => {
    console.error('Forcing shutdown after timeout');
    process.exit(1);
  }, 10000);
  forceExitTimer.unref();

  server.close(async () => {
    console.log('HTTP server closed');
    try {
      await closeDB();
      process.exit(0);
    } catch (err) {
      console.error('Error closing MongoDB:', err);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

if (require.main === module) {
  connectDB(env.mongoUri)
    .then(() => {
      startServer();
    })
    .catch((err) => {
      console.error('MongoDB connection error:', err);
      process.exit(1);
    });
}

module.exports = app;
