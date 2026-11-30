const db = require('../db');

/**
 * Record an audit log entry
 */
async function recordAudit(userId, action, entity, entityId, details = null) {
  try {
    await db.query(
      `INSERT INTO audit_logs (user_id, action, entity, entity_id, details)
       VALUES ($1, $2, $3, $4, $5)`,
      [userId || null, action, entity, entityId ? String(entityId) : null, details ? JSON.stringify(details) : null]
    );
  } catch (error) {
    console.error('[AUDIT-ERROR] Failed to record audit log:', error);
  }
}

module.exports = {
  recordAudit
};
