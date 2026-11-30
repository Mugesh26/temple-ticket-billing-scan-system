const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recordAudit } = require('../middleware/audit');

const cancelTicketSchema = z.object({
  reason: z.string().min(3, 'Cancellation reason is required (at least 3 characters)')
});

// GET /api/tickets - Search and filter tickets (ADMIN, COUNTER)
router.get('/', authenticate, requireRole(['ADMIN', 'COUNTER']), async (req, res, next) => {
  try {
    const { code, status, date, bill_no, limit = 50, offset = 0 } = req.query;

    const conditions = [];
    const values = [];
    let idx = 1;

    if (code) {
      conditions.push(`t.ticket_code ILIKE $${idx++}`);
      values.push(`%${code}%`);
    }

    if (status) {
      conditions.push(`t.status = $${idx++}`);
      values.push(status);
    }

    if (date) {
      conditions.push(`t.valid_date = $${idx++}`);
      values.push(date);
    }

    if (bill_no) {
      conditions.push(`b.bill_no ILIKE $${idx++}`);
      values.push(`%${bill_no}%`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const queryStr = `
      SELECT t.*,
             tt.name_en AS ticket_type_name_en,
             tt.name_ta AS ticket_type_name_ta,
             tt.price,
             b.bill_no,
             b.devotee_name,
             b.devotee_phone,
             b.payment_mode,
             u_scan.name AS scanned_by_name,
             u_cancel.name AS cancelled_by_name
      FROM tickets t
      JOIN ticket_types tt ON t.ticket_type_id = tt.id
      JOIN bills b ON t.bill_id = b.id
      LEFT JOIN users u_scan ON t.scanned_by = u_scan.id
      LEFT JOIN users u_cancel ON t.cancelled_by = u_cancel.id
      ${whereClause}
      ORDER BY t.id DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    values.push(parseInt(limit, 10), parseInt(offset, 10));

    const result = await db.query(queryStr, values);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// GET /api/tickets/:code - Get single ticket by code
router.get('/:code', authenticate, async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const result = await db.query(`
      SELECT t.*,
             tt.name_en AS ticket_type_name_en,
             tt.name_ta AS ticket_type_name_ta,
             tt.price,
             b.bill_no,
             b.devotee_name,
             b.devotee_phone,
             b.payment_mode,
             b.created_at AS bill_date,
             u_scan.name AS scanned_by_name,
             u_cancel.name AS cancelled_by_name
      FROM tickets t
      JOIN ticket_types tt ON t.ticket_type_id = tt.id
      JOIN bills b ON t.bill_id = b.id
      LEFT JOIN users u_scan ON t.scanned_by = u_scan.id
      LEFT JOIN users u_cancel ON t.cancelled_by = u_cancel.id
      WHERE t.ticket_code = $1
    `, [code]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Ticket not found' });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    next(error);
  }
});

// POST /api/tickets/:code/cancel - ADMIN only, cancel ticket with reason
router.post('/:code/cancel', authenticate, requireRole(['ADMIN']), validate({ body: cancelTicketSchema }), async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const { reason } = req.body;

    const ticketRes = await db.query('SELECT * FROM tickets WHERE ticket_code = $1', [code]);
    if (ticketRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Ticket not found' });
    }

    const ticket = ticketRes.rows[0];

    if (ticket.status === 'CANCELLED') {
      return res.status(400).json({ success: false, error: 'AlreadyCancelled', message: 'Ticket is already cancelled' });
    }

    if (ticket.status === 'USED') {
      return res.status(400).json({
        success: false,
        error: 'AlreadyUsed',
        message: `Ticket was already used on ${new Date(ticket.used_at).toLocaleString()} and cannot be cancelled`
      });
    }

    const updatedRes = await db.query(`
      UPDATE tickets
      SET status = 'CANCELLED',
          cancelled_by = $1,
          cancel_reason = $2,
          cancelled_at = NOW()
      WHERE ticket_code = $3
      RETURNING *
    `, [req.user.id, reason, code]);

    await recordAudit(req.user.id, 'CANCEL_TICKET', 'tickets', ticket.id, {
      ticket_code: code,
      reason
    });

    res.json({
      success: true,
      message: 'Ticket cancelled successfully',
      data: updatedRes.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
