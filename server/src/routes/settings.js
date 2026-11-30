const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { recordAudit } = require('../middleware/audit');

// GET /api/settings - Accessible to all authenticated users
router.get('/', authenticate, async (req, res, next) => {
  try {
    const result = await db.query('SELECT key, value FROM system_settings');
    const settings = {};
    result.rows.forEach(r => {
      settings[r.key] = r.value;
    });
    res.json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
});

// PUT /api/settings - Update settings (ADMIN only)
router.put('/', authenticate, requireRole(['ADMIN']), async (req, res, next) => {
  try {
    const updates = req.body; // Key-value object
    if (typeof updates !== 'object' || updates === null) {
      return res.status(400).json({ success: false, message: 'Settings must be an object' });
    }

    for (const [key, value] of Object.entries(updates)) {
      await db.query(`
        INSERT INTO system_settings (key, value, updated_at)
        VALUES ($1, $2, NOW())
        ON CONFLICT (key)
        DO UPDATE SET value = $2, updated_at = NOW();
      `, [key, String(value)]);
    }

    await recordAudit(req.user.id, 'UPDATE_SETTINGS', 'system_settings', null, updates);

    res.json({ success: true, message: 'Settings updated successfully' });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
