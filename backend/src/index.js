require('dotenv').config();

const express = require('express');
const cors = require('cors');
const healthRoutes = require('./routes/health');
const uploadRoutes = require('./routes/upload');
const identityRoutes = require('./routes/identity');
const { testConnection } = require('./config/db');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS for frontend requests
app.use(cors());

// Parse incoming JSON request bodies
app.use(express.json());

// Request logging middleware for troubleshooting
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// Register routes
app.use(healthRoutes);
app.use(uploadRoutes);
app.use(identityRoutes);

// Catch-all 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Centralized error handler
app.use((err, req, res, next) => {
  console.error('Unhandled Server Error:', err);
  res.status(err.status || 500).json({
    error: err.message || 'Internal Server Error',
  });
});

// Start Express server
const server = app.listen(PORT, async () => {
  console.log(`=========================================`);
  console.log(` Identity Backend listening on port ${PORT}`);
  console.log(` Region: ${process.env.AWS_REGION || 'ap-southeast-2'}`);
  console.log(`=========================================`);

  // Asynchronously test DB connectivity on startup
  await testConnection();
});

// Graceful shutdown handling for systemd / container termination
function gracefulShutdown(signal) {
  console.log(`Received ${signal}. Gracefully shutting down...`);
  server.close(() => {
    console.log('HTTP server closed. Exiting process.');
    process.exit(0);
  });
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
