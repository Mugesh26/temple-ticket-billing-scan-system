const express = require('express');
const router = express.Router();
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { getTempleDateString } = require('../utils/dateHelper');

// All reports require ADMIN role
router.use(authenticate, requireRole(['ADMIN']));

function getDateRange(query) {
  const today = getTempleDateString();
  const from = query.from || query.date || today;
  const to = query.to || query.date || today;
  return { from, to };
}

// GET /api/reports/daily
router.get('/daily', async (req, res, next) => {
  try {
    const { from, to } = getDateRange(req.query);

    const summaryRes = await db.query(`
      SELECT 
        COUNT(b.id) AS total_bills,
        COALESCE((
          SELECT COUNT(t.id)
          FROM tickets t
          JOIN bills bt ON t.bill_id = bt.id
          WHERE bt.created_at::date >= $1 AND bt.created_at::date <= $2
        ), 0) AS total_tickets,
        COALESCE(SUM(b.total_amount), 0) AS total_revenue,
        COALESCE(SUM(CASE WHEN b.payment_mode = 'CASH' THEN b.total_amount ELSE 0 END), 0) AS cash_revenue,
        COALESCE(SUM(CASE WHEN b.payment_mode = 'UPI' THEN b.total_amount ELSE 0 END), 0) AS upi_revenue,
        COALESCE(SUM(CASE WHEN b.payment_mode = 'CARD' THEN b.total_amount ELSE 0 END), 0) AS card_revenue
      FROM bills b
      WHERE b.created_at::date >= $1 AND b.created_at::date <= $2
    `, [from, to]);

    const dailyBreakdown = await db.query(`
      SELECT 
        b.created_at::date AS date,
        COUNT(b.id) AS bills_count,
        COALESCE(SUM(b.total_amount), 0) AS revenue
      FROM bills b
      WHERE b.created_at::date >= $1 AND b.created_at::date <= $2
      GROUP BY b.created_at::date
      ORDER BY b.created_at::date ASC
    `, [from, to]);

    res.json({
      success: true,
      data: {
        date_from: from,
        date_to: to,
        summary: summaryRes.rows[0],
        breakdown: dailyBreakdown.rows
      }
    });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/by-type
router.get('/by-type', async (req, res, next) => {
  try {
    const { from, to } = getDateRange(req.query);

    const result = await db.query(`
      SELECT 
        tt.id AS ticket_type_id,
        tt.name_en,
        tt.name_ta,
        tt.price,
        COUNT(t.id) AS tickets_sold,
        COUNT(CASE WHEN t.status = 'USED' THEN 1 END) AS tickets_used,
        COUNT(CASE WHEN t.status = 'CANCELLED' THEN 1 END) AS tickets_cancelled,
        COALESCE(SUM(CASE WHEN t.status != 'CANCELLED' THEN tt.price ELSE 0 END), 0) AS total_revenue
      FROM ticket_types tt
      LEFT JOIN tickets t ON tt.id = t.ticket_type_id 
        AND t.valid_date >= $1 AND t.valid_date <= $2
      GROUP BY tt.id, tt.name_en, tt.name_ta, tt.price
      ORDER BY total_revenue DESC
    `, [from, to]);

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/by-staff
router.get('/by-staff', async (req, res, next) => {
  try {
    const { from, to } = getDateRange(req.query);

    const result = await db.query(`
      SELECT 
        u.id AS user_id,
        u.name,
        u.username,
        u.role,
        COALESCE(bs.bills_generated, 0) AS bills_generated,
        COALESCE(ts.tickets_sold, 0) AS tickets_sold,
        COALESCE(bs.total_collected, 0) AS total_collected
      FROM users u
      LEFT JOIN (
        SELECT created_by,
               COUNT(id) AS bills_generated,
               COALESCE(SUM(total_amount), 0) AS total_collected
        FROM bills
        WHERE created_at::date >= $1 AND created_at::date <= $2
        GROUP BY created_by
      ) bs ON u.id = bs.created_by
      LEFT JOIN (
        SELECT b.created_by,
               COUNT(t.id) AS tickets_sold
        FROM tickets t
        JOIN bills b ON t.bill_id = b.id
        WHERE b.created_at::date >= $1 AND b.created_at::date <= $2
        GROUP BY b.created_by
      ) ts ON u.id = ts.created_by
      WHERE u.role IN ('COUNTER', 'ADMIN')
      ORDER BY total_collected DESC
    `, [from, to]);

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/sold-vs-entered
router.get('/sold-vs-entered', async (req, res, next) => {
  try {
    const { from, to } = getDateRange(req.query);

    const result = await db.query(`
      SELECT 
        tt.id AS ticket_type_id,
        tt.name_en,
        tt.name_ta,
        COUNT(t.id) AS sold_count,
        COUNT(CASE WHEN t.status = 'USED' THEN 1 END) AS entered_count,
        COUNT(CASE WHEN t.status = 'ISSUED' THEN 1 END) AS pending_count,
        COUNT(CASE WHEN t.status = 'CANCELLED' THEN 1 END) AS cancelled_count
      FROM ticket_types tt
      LEFT JOIN tickets t ON tt.id = t.ticket_type_id 
        AND t.valid_date >= $1 AND t.valid_date <= $2
      GROUP BY tt.id, tt.name_en, tt.name_ta
      ORDER BY sold_count DESC
    `, [from, to]);

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

// GET /api/reports/export-csv
router.get('/export-csv', async (req, res, next) => {
  try {
    const { type = 'sold-vs-entered' } = req.query;
    const { from, to } = getDateRange(req.query);

    let rows = [];
    let headers = [];

    if (type === 'sold-vs-entered') {
      const dbRes = await db.query(`
        SELECT tt.name_en, tt.name_ta, COUNT(t.id) AS sold,
               COUNT(CASE WHEN t.status = 'USED' THEN 1 END) AS entered,
               COUNT(CASE WHEN t.status = 'ISSUED' THEN 1 END) AS pending,
               COUNT(CASE WHEN t.status = 'CANCELLED' THEN 1 END) AS cancelled
        FROM ticket_types tt
        LEFT JOIN tickets t ON tt.id = t.ticket_type_id AND t.valid_date >= $1 AND t.valid_date <= $2
        GROUP BY tt.id, tt.name_en, tt.name_ta
      `, [from, to]);
      headers = ['Ticket Type (EN)', 'Ticket Type (TA)', 'Sold', 'Entered', 'Pending', 'Cancelled'];
      rows = dbRes.rows.map(r => [r.name_en, r.name_ta, r.sold, r.entered, r.pending, r.cancelled]);
    } else if (type === 'by-type') {
      const dbRes = await db.query(`
        SELECT tt.name_en, tt.name_ta, tt.price, COUNT(t.id) AS sold, COALESCE(SUM(tt.price), 0) AS revenue
        FROM ticket_types tt
        LEFT JOIN tickets t ON tt.id = t.ticket_type_id AND t.valid_date >= $1 AND t.valid_date <= $2
        GROUP BY tt.id, tt.name_en, tt.name_ta, tt.price
      `, [from, to]);
      headers = ['Ticket Type (EN)', 'Ticket Type (TA)', 'Price (INR)', 'Tickets Sold', 'Total Revenue (INR)'];
      rows = dbRes.rows.map(r => [r.name_en, r.name_ta, r.price, r.sold, r.revenue]);
    } else {
      // Default daily
      const dbRes = await db.query(`
        SELECT b.bill_no, b.created_at, b.payment_mode, b.total_amount, b.devotee_name, u.name AS cashier
        FROM bills b
        JOIN users u ON b.created_by = u.id
        WHERE b.created_at::date >= $1 AND b.created_at::date <= $2
        ORDER BY b.id DESC
      `, [from, to]);
      headers = ['Bill No', 'Date Time', 'Payment Mode', 'Amount (INR)', 'Devotee Name', 'Cashier'];
      rows = dbRes.rows.map(r => [r.bill_no, new Date(r.created_at).toLocaleString(), r.payment_mode, r.total_amount, r.devotee_name || '-', r.cashier]);
    }

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(','))
    ].join('\r\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="temple-report-${type}-${from}-to-${to}.csv"`);
    // Include UTF-8 BOM for Excel Tamil font support
    res.send('\uFEFF' + csvContent);
  } catch (error) {
    next(error);
  }
});

module.exports = router;
