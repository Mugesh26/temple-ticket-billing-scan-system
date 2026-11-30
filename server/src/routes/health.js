const express = require('express');
const router = express.Router();
const db = require('../db');

router.get('/', async (req, res) => {
  let dbStatus = 'disconnected';
  try {
    const check = await db.query('SELECT 1 AS ok');
    if (check.rows[0]?.ok === 1) {
      dbStatus = 'connected';
    }
  } catch (err) {
    dbStatus = 'error: ' + err.message;
  }

  res.json({
    status: dbStatus === 'connected' ? 'healthy' : 'unhealthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    database: dbStatus,
    version: '1.0.0'
  });
});

module.exports = router;
