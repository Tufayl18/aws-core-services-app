const express = require('express');
const router = express.Router();

/**
 * GET /health
 * Pings endpoint used by AWS Application Load Balancer Target Group.
 */
router.get('/health', (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'identity-app-backend',
    timestamp: new Date().toISOString(),
    uptime: Math.floor(process.uptime()),
  });
});

module.exports = router;
