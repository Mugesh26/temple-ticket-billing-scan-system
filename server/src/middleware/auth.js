const jwt = require('jsonwebtoken');
const config = require('../config');
const db = require('../db');

/**
 * Verifies JWT token and attaches user to req.user
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication token missing or invalid'
      });
    }

    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, config.jwtSecret);
    } catch (err) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Token has expired or is invalid'
      });
    }

    // Verify user is still active in database
    const userRes = await db.query(
      'SELECT id, name, username, role, is_active, must_change_password FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (userRes.rows.length === 0 || !userRes.rows[0].is_active) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'User account is deactivated or not found'
      });
    }

    req.user = userRes.rows[0];

    // If user must change password, allow only change-password and /me routes
    const isAllowedForPasswordChange = 
      req.path === '/change-password' || 
      req.path === '/api/auth/change-password' || 
      req.path === '/me' || 
      req.path === '/api/auth/me' ||
      req.originalUrl.includes('/change-password') ||
      req.originalUrl.includes('/me');

    if (req.user.must_change_password && !isAllowedForPasswordChange) {
      return res.status(403).json({
        success: false,
        error: 'PasswordChangeRequired',
        message: 'You must change your password before continuing'
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * RBAC authorization middleware
 * @param {Array<string>} allowedRoles e.g. ['ADMIN', 'COUNTER']
 */
function requireRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        error: 'Unauthorized',
        message: 'Authentication required'
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden',
        message: `Access denied. Requires one of: [${allowedRoles.join(', ')}]`
      });
    }

    next();
  };
}

module.exports = {
  authenticate,
  requireRole
};
