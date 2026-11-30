const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recordAudit } = require('../middleware/audit');

const ticketTypeSchema = z.object({
  name_en: z.string().min(1, 'English name is required'),
  name_ta: z.string().min(1, 'Tamil name is required'),
  price: z.number().min(0, 'Price must be non-negative'),
  is_active: z.boolean().optional().default(true)
});

// GET /api/ticket-types - Accessible to all authenticated users
router.get('/', authenticate, async (req, res, next) => {
  try {
    // If not admin, show active only
    const queryStr = req.user.role === 'ADMIN'
      ? 'SELECT * FROM ticket_types ORDER BY id ASC'
      : 'SELECT * FROM ticket_types WHERE is_active = TRUE ORDER BY id ASC';
    const result = await db.query(queryStr);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// Admin-only mutations
router.post('/', authenticate, requireRole(['ADMIN']), validate({ body: ticketTypeSchema }), async (req, res, next) => {
  try {
    const { name_en, name_ta, price, is_active } = req.body;
    const result = await db.query(
      `INSERT INTO ticket_types (name_en, name_ta, price, is_active)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [name_en, name_ta, price, is_active !== false]
    );

    const created = result.rows[0];
    await recordAudit(req.user.id, 'CREATE_TICKET_TYPE', 'ticket_types', created.id, created);

    res.status(201).json({ success: true, data: created });
  } catch (error) {
    next(error);
  }
});

router.put('/:id', authenticate, requireRole(['ADMIN']), validate({ body: ticketTypeSchema }), async (req, res, next) => {
  try {
    const typeId = parseInt(req.params.id, 10);
    const { name_en, name_ta, price, is_active } = req.body;

    const result = await db.query(
      `UPDATE ticket_types
       SET name_en = $1, name_ta = $2, price = $3, is_active = $4, updated_at = NOW()
       WHERE id = $5
       RETURNING *`,
      [name_en, name_ta, price, is_active !== false, typeId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Ticket type not found' });
    }

    const updated = result.rows[0];
    await recordAudit(req.user.id, 'UPDATE_TICKET_TYPE', 'ticket_types', typeId, updated);

    res.json({ success: true, data: updated });
  } catch (error) {
    next(error);
  }
});

router.delete('/:id', authenticate, requireRole(['ADMIN']), async (req, res, next) => {
  try {
    const typeId = parseInt(req.params.id, 10);
    // Soft delete / deactivate
    const result = await db.query(
      `UPDATE ticket_types SET is_active = FALSE, updated_at = NOW() WHERE id = $1 RETURNING *`,
      [typeId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Ticket type not found' });
    }

    await recordAudit(req.user.id, 'DEACTIVATE_TICKET_TYPE', 'ticket_types', typeId, null);

    res.json({ success: true, message: 'Ticket type deactivated', data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
