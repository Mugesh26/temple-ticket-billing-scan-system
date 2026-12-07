const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { recordAudit } = require('../middleware/audit');
const { getTempleDateString } = require('../utils/dateHelper');

const createBillSchema = z.object({
  items: z.array(z.object({
    ticket_type_id: z.number().int().positive(),
    quantity: z.number().int().positive().max(50, 'Max 50 tickets per item line'),
    slot: z.string().optional()
  })).min(1, 'At least one ticket item is required'),
  payment_mode: z.enum(['CASH', 'UPI', 'CARD']),
  devotee_name: z.string().max(100).optional().nullable(),
  devotee_phone: z.string().max(20).optional().nullable(),
  valid_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').optional(),
  idempotency_key: z.string().max(100).optional().nullable()
});

// Roles: COUNTER and ADMIN can create bills
router.post('/', authenticate, requireRole(['COUNTER', 'ADMIN']), validate({ body: createBillSchema }), async (req, res, next) => {
  const client = await db.getClient();
  try {
    const { items, payment_mode, devotee_name, devotee_phone, idempotency_key } = req.body;
    const today = getTempleDateString();
    const validDate = req.body.valid_date || today;
    const dateCompact = validDate.replace(/-/g, '');

    await client.query('BEGIN');

    // 1. Idempotency check: if key provided and exists, return existing bill and tickets
    if (idempotency_key) {
      const existingBill = await client.query(
        'SELECT * FROM bills WHERE idempotency_key = $1',
        [idempotency_key]
      );
      if (existingBill.rows.length > 0) {
        const bill = existingBill.rows[0];
        const ticketsRes = await client.query(`
          SELECT t.*, tt.name_en AS ticket_type_name_en, tt.name_ta AS ticket_type_name_ta, tt.price
          FROM tickets t
          JOIN ticket_types tt ON t.ticket_type_id = tt.id
          WHERE t.bill_id = $1
          ORDER BY t.id ASC
        `, [bill.id]);

        await client.query('COMMIT');
        return res.json({
          success: true,
          is_duplicate: true,
          data: {
            ...bill,
            tickets: ticketsRes.rows
          }
        });
      }
    }

    // 2. Fetch prices & validate ticket types
    const typeIds = [...new Set(items.map(i => parseInt(i.ticket_type_id, 10)))];
    const placeholders = typeIds.map((_, idx) => `$${idx + 1}`).join(',');
    const typesRes = await client.query(
      `SELECT id, name_en, name_ta, price, is_active FROM ticket_types WHERE id IN (${placeholders})`,
      typeIds
    );

    const typeMap = new Map();
    typesRes.rows.forEach(t => typeMap.set(t.id, t));

    for (const item of items) {
      const type = typeMap.get(item.ticket_type_id);
      if (!type) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, error: 'InvalidTicketType', message: `Ticket type ID ${item.ticket_type_id} not found` });
      }
      if (!type.is_active) {
        await client.query('ROLLBACK');
        return res.status(400).json({ success: false, error: 'InactiveTicketType', message: `Ticket type ${type.name_en} is no longer active` });
      }
    }

    // Calculate total amount and total ticket quantity
    let totalAmount = 0;
    let totalQuantity = 0;
    for (const item of items) {
      const type = typeMap.get(item.ticket_type_id);
      totalAmount += Number(type.price) * item.quantity;
      totalQuantity += item.quantity;
    }

    if (totalQuantity <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'Total quantity must be greater than 0' });
    }

    // 3. Atomically allocate sequence range for the day in daily_ticket_counters
    const counterRes = await client.query(`
      INSERT INTO daily_ticket_counters (counter_date, last_val)
      VALUES ($1, $2)
      ON CONFLICT (counter_date)
      DO UPDATE SET last_val = daily_ticket_counters.last_val + $2
      RETURNING last_val;
    `, [validDate, totalQuantity]);

    const endVal = counterRes.rows[0].last_val;
    const startVal = endVal - totalQuantity + 1;

    // Generate Bill Number: e.g. B20261127000123
    const billSeqStr = String(startVal).padStart(6, '0');
    const billNo = `B${dateCompact}${billSeqStr}`;

    // 4. Insert bill
    const billRes = await client.query(`
      INSERT INTO bills (bill_no, total_amount, payment_mode, devotee_name, devotee_phone, idempotency_key, created_by)
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *;
    `, [billNo, totalAmount, payment_mode, devotee_name || null, devotee_phone || null, idempotency_key || null, req.user.id]);

    const bill = billRes.rows[0];

    // 5. Generate and insert each individual ticket
    const createdTickets = [];
    let currentSeq = startVal;

    for (const item of items) {
      const type = typeMap.get(item.ticket_type_id);
      for (let i = 0; i < item.quantity; i++) {
        const seqStr = String(currentSeq).padStart(6, '0');
        const ticketCode = `T${dateCompact}${seqStr}`;
        currentSeq++;

        const ticketRes = await client.query(`
          INSERT INTO tickets (ticket_code, bill_id, ticket_type_id, valid_date, slot, status)
          VALUES ($1, $2, $3, $4, $5, 'ISSUED')
          RETURNING *;
        `, [ticketCode, bill.id, item.ticket_type_id, validDate, item.slot || null]);

        createdTickets.push({
          ...ticketRes.rows[0],
          ticket_type_name_en: type.name_en,
          ticket_type_name_ta: type.name_ta,
          price: type.price
        });
      }
    }

    await client.query('COMMIT');

    await recordAudit(req.user.id, 'CREATE_BILL', 'bills', bill.id, {
      bill_no: bill.bill_no,
      total_amount: bill.total_amount,
      tickets_count: createdTickets.length
    });

    res.status(201).json({
      success: true,
      data: {
        ...bill,
        tickets: createdTickets
      }
    });
  } catch (error) {
    await client.query('ROLLBACK');
    next(error);
  } finally {
    client.release();
  }
});

// GET /api/bills/:id
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const billId = parseInt(req.params.id, 10);
    const billRes = await db.query(`
      SELECT b.*, u.name AS cashier_name, u.username AS cashier_username
      FROM bills b
      JOIN users u ON b.created_by = u.id
      WHERE b.id = $1
    `, [billId]);

    if (billRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'NotFound', message: 'Bill not found' });
    }

    const bill = billRes.rows[0];

    // COUNTER role can only view their own bills unless ADMIN
    if (req.user.role === 'COUNTER' && bill.created_by !== req.user.id) {
      return res.status(403).json({ success: false, error: 'Forbidden', message: 'Access denied' });
    }

    const ticketsRes = await db.query(`
      SELECT t.*, tt.name_en AS ticket_type_name_en, tt.name_ta AS ticket_type_name_ta, tt.price
      FROM tickets t
      JOIN ticket_types tt ON t.ticket_type_id = tt.id
      WHERE t.bill_id = $1
      ORDER BY t.id ASC
    `, [billId]);

    res.json({
      success: true,
      data: {
        ...bill,
        tickets: ticketsRes.rows
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/bills - List bills with filtering
router.get('/', authenticate, requireRole(['ADMIN', 'COUNTER']), async (req, res, next) => {
  try {
    const { date, date_from, date_to, payment_mode, search, limit = 50, offset = 0 } = req.query;

    const conditions = [];
    const values = [];
    let idx = 1;

    // COUNTER sees only their own bills
    if (req.user.role === 'COUNTER') {
      conditions.push(`b.created_by = $${idx++}`);
      values.push(req.user.id);
    }

    if (date) {
      conditions.push(`b.created_at::date = $${idx++}`);
      values.push(date);
    } else {
      if (date_from) {
        conditions.push(`b.created_at::date >= $${idx++}`);
        values.push(date_from);
      }
      if (date_to) {
        conditions.push(`b.created_at::date <= $${idx++}`);
        values.push(date_to);
      }
    }

    if (payment_mode) {
      conditions.push(`b.payment_mode = $${idx++}`);
      values.push(payment_mode);
    }

    if (search) {
      conditions.push(`(b.bill_no ILIKE $${idx} OR b.devotee_name ILIKE $${idx} OR b.devotee_phone ILIKE $${idx})`);
      values.push(`%${search}%`);
      idx++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const listQuery = `
      SELECT b.*, u.name AS cashier_name,
             (SELECT COUNT(*) FROM tickets t WHERE t.bill_id = b.id) AS ticket_count
      FROM bills b
      JOIN users u ON b.created_by = u.id
      ${whereClause}
      ORDER BY b.id DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    values.push(parseInt(limit, 10), parseInt(offset, 10));

    const result = await db.query(listQuery, values);
    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
