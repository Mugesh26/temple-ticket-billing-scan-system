const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recordAudit } = require('../middleware/audit');

const reprintRequestSchema = z.object({
  reason: z.string().min(3, 'Reprint reason is required')
});

const approveSchema = z.object({
  status: z.enum(['APPROVED', 'REJECTED']),
  note: z.string().optional()
});

// POST /api/tickets/:code/reprint-request - COUNTER or ADMIN
router.post('/tickets/:code/reprint-request', authenticate, requireRole(['COUNTER', 'ADMIN']), validate({ body: reprintRequestSchema }), async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const { reason } = req.body;

    const ticketRes = await db.query('SELECT id, ticket_code, status FROM tickets WHERE ticket_code = $1', [code]);
    if (ticketRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Ticket not found' });
    }

    const ticket = ticketRes.rows[0];

    const result = await db.query(`
      INSERT INTO reprint_requests (ticket_id, ticket_code, requested_by, reason, status)
      VALUES ($1, $2, $3, $4, 'PENDING')
      RETURNING *
    `, [ticket.id, ticket.ticket_code, req.user.id, reason]);

    await recordAudit(req.user.id, 'REPRINT_REQUEST', 'reprint_requests', result.rows[0].id, {
      ticket_code: ticket.ticket_code,
      reason
    });

    res.status(201).json({
      success: true,
      message: 'Reprint request submitted for admin approval',
      data: result.rows[0]
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reprint-requests - List requests (ADMIN, COUNTER)
router.get('/reprint-requests', authenticate, requireRole(['ADMIN', 'COUNTER']), async (req, res, next) => {
  try {
    const { status = 'PENDING' } = req.query;

    const queryStr = `
      SELECT rr.*,
             u_req.name AS requested_by_name,
             u_app.name AS approved_by_name,
             t.valid_date,
             t.status AS ticket_status,
             tt.name_en AS ticket_type_name_en,
             tt.name_ta AS ticket_type_name_ta,
             tt.price,
             b.bill_no,
             b.devotee_name
      FROM reprint_requests rr
      JOIN tickets t ON rr.ticket_id = t.id
      JOIN ticket_types tt ON t.ticket_type_id = tt.id
      JOIN bills b ON t.bill_id = b.id
      JOIN users u_req ON rr.requested_by = u_req.id
      LEFT JOIN users u_app ON rr.approved_by = u_app.id
      ${status ? 'WHERE rr.status = $1' : ''}
      ORDER BY rr.id DESC
      LIMIT 100
    `;

    const params = status ? [status] : [];
    const result = await db.query(queryStr, params);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// POST /api/reprint-requests/:id/approve - ADMIN only
router.post('/reprint-requests/:id/approve', authenticate, requireRole(['ADMIN']), validate({ body: approveSchema }), async (req, res, next) => {
  try {
    const requestId = parseInt(req.params.id, 10);
    const { status, note } = req.body;

    const reqRes = await db.query(`
      SELECT rr.*, t.ticket_code, t.id AS ticket_id
      FROM reprint_requests rr
      JOIN tickets t ON rr.ticket_id = t.id
      WHERE rr.id = $1
    `, [requestId]);

    if (reqRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Reprint request not found' });
    }

    const reprintReq = reqRes.rows[0];

    if (reprintReq.status !== 'PENDING') {
      return res.status(400).json({ success: false, message: `Request is already ${reprintReq.status}` });
    }

    const updated = await db.query(`
      UPDATE reprint_requests
      SET status = $1,
          approved_by = $2,
          approved_at = NOW()
      WHERE id = $3
      RETURNING *
    `, [status, req.user.id, requestId]);

    await recordAudit(req.user.id, `REPRINT_${status}`, 'reprint_requests', requestId, {
      ticket_code: reprintReq.ticket_code,
      note
    });

    // Fetch full ticket details for re-printing with the exact same ticket_code
    let ticketData = null;
    if (status === 'APPROVED') {
      const ticketFull = await db.query(`
        SELECT t.*,
               tt.name_en AS ticket_type_name_en,
               tt.name_ta AS ticket_type_name_ta,
               tt.price,
               b.bill_no,
               b.devotee_name,
               b.created_at AS bill_date
        FROM tickets t
        JOIN ticket_types tt ON t.ticket_type_id = tt.id
        JOIN bills b ON t.bill_id = b.id
        WHERE t.id = $1
      `, [reprintReq.ticket_id]);
      ticketData = ticketFull.rows[0];
    }

    res.json({
      success: true,
      message: `Reprint request ${status.toLowerCase()} successfully`,
      data: updated.rows[0],
      ticket: ticketData
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
