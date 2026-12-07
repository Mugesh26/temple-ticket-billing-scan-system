const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recordAudit } = require('../middleware/audit');

const createUserSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  username: z.string().min(3, 'Username must be at least 3 characters').regex(/^[a-zA-Z0-9_]+$/, 'Alphanumeric and underscore only'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['ADMIN', 'COUNTER', 'GATE']),
  is_active: z.boolean().optional().default(true),
  must_change_password: z.boolean().optional().default(false)
});

const updateUserSchema = z.object({
  name: z.string().min(2).optional(),
  password: z.string().min(6).optional().or(z.literal('')),
  role: z.enum(['ADMIN', 'COUNTER', 'GATE']).optional(),
  is_active: z.boolean().optional(),
  must_change_password: z.boolean().optional()
});

// All routes require ADMIN
router.use(authenticate, requireRole(['ADMIN']));

// GET /api/users
router.get('/', async (req, res, next) => {
  try {
    const result = await db.query(
      'SELECT id, name, username, role, is_active, must_change_password, created_at, updated_at FROM users ORDER BY id ASC'
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// POST /api/users
router.post('/', validate({ body: createUserSchema }), async (req, res, next) => {
  try {
    const { name, username, password, role, is_active, must_change_password } = req.body;

    const check = await db.query('SELECT id FROM users WHERE username = $1', [username.toLowerCase()]);
    if (check.rows.length > 0) {
      return res.status(409).json({
        success: false,
        error: 'Conflict',
        message: `Username '${username}' is already taken.`
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(password, salt);

    const result = await db.query(
      `INSERT INTO users (name, username, password_hash, role, is_active, must_change_password)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, name, username, role, is_active, must_change_password, created_at`,
      [name, username.toLowerCase(), hash, role, is_active !== false, must_change_password === true]
    );

    const newUser = result.rows[0];
    await recordAudit(req.user.id, 'CREATE_USER', 'users', newUser.id, { username: newUser.username, role: newUser.role });

    res.status(201).json({ success: true, data: newUser });
  } catch (error) {
    next(error);
  }
});

// PUT /api/users/:id
router.put('/:id', validate({ body: updateUserSchema }), async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    const { name, password, role, is_active, must_change_password } = req.body;

    const existing = await db.query('SELECT id, username FROM users WHERE id = $1', [userId]);
    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'User not found' });
    }

    const updates = [];
    const values = [];
    let idx = 1;

    if (name !== undefined) {
      updates.push(`name = $${idx++}`);
      values.push(name);
    }
    if (role !== undefined) {
      updates.push(`role = $${idx++}`);
      values.push(role);
    }
    if (is_active !== undefined) {
      updates.push(`is_active = $${idx++}`);
      values.push(is_active);
    }
    if (must_change_password !== undefined) {
      updates.push(`must_change_password = $${idx++}`);
      values.push(must_change_password);
    }
    if (password) {
      const salt = await bcrypt.genSalt(10);
      const hash = await bcrypt.hash(password, salt);
      updates.push(`password_hash = $${idx++}`);
      values.push(hash);
    }

    if (updates.length === 0) {
      return res.status(400).json({ success: false, message: 'No fields to update' });
    }

    updates.push(`updated_at = NOW()`);
    values.push(userId);

    const result = await db.query(
      `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx}
       RETURNING id, name, username, role, is_active, must_change_password, updated_at`,
      values
    );

    await recordAudit(req.user.id, 'UPDATE_USER', 'users', userId, req.body);

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// DELETE /api/users/:id (Soft-deactivate)
router.delete('/:id', async (req, res, next) => {
  try {
    const userId = parseInt(req.params.id, 10);
    if (userId === req.user.id) {
      return res.status(400).json({ success: false, message: 'You cannot deactivate your own account' });
    }

    const result = await db.query(
      'UPDATE users SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING id, username, is_active',
      [userId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'User not found' });
    }

    await recordAudit(req.user.id, 'DEACTIVATE_USER', 'users', userId, null);

    res.json({ success: true, message: 'User deactivated successfully', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
