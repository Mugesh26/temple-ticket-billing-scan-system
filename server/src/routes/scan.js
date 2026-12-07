const express = require('express');
const router = express.Router();
const { z } = require('zod');
const db = require('../db');
const { authenticate, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { getTempleDateString, formatDateOnly } = require('../utils/dateHelper');

const scanSchema = z.object({
  ticket_code: z.string().min(1, 'Ticket code is required'),
  gate_name: z.string().optional()
});

// Roles: GATE, ADMIN
router.use(authenticate, requireRole(['GATE', 'ADMIN']));

// POST /api/scan - Atomic validation and status transition
router.post('/', validate({ body: scanSchema }), async (req, res, next) => {
  try {
    const rawCode = req.body.ticket_code.trim().toUpperCase();
    const gateName = req.body.gate_name || req.headers['x-gate-name'] || 'Main Gate';
    const userId = req.user.id;
    const todayStr = getTempleDateString();

    // Critical atomic update:
    // Only transitions from 'ISSUED' to 'USED' if valid_date matches today's temple date (IST)
    const updateResult = await db.query(`
      UPDATE tickets
      SET status = 'USED',
          used_at = NOW(),
          scanned_by = $1
      WHERE ticket_code = $2
        AND status = 'ISSUED'
        AND valid_date = $3::date
      RETURNING *
    `, [userId, rawCode, todayStr]);

    if (updateResult.rows.length === 1) {
      // 1. Exactly 1 row affected -> VALID entry!
      const ticket = updateResult.rows[0];

      // Fetch extra details for display
      const metaRes = await db.query(`
        SELECT tt.name_en AS ticket_type_name_en,
               tt.name_ta AS ticket_type_name_ta,
               tt.price,
               b.bill_no,
               b.devotee_name
        FROM tickets t
        JOIN ticket_types tt ON t.ticket_type_id = tt.id
        JOIN bills b ON t.bill_id = b.id
        WHERE t.id = $1
      `, [ticket.id]);

      const meta = metaRes.rows[0] || {};

      // Insert scan_logs for the attempt
      await db.query(`
        INSERT INTO scan_logs (ticket_code, result, scanned_by, gate_name, scanned_at)
        VALUES ($1, 'VALID', $2, $3, NOW())
      `, [rawCode, userId, gateName]);

      return res.json({
        success: true,
        result: 'VALID',
        message: 'Valid Ticket - Entry Granted',
        message_ta: 'செல்லுபடியாகும் அனுமதிச் சீட்டு - உள்ளே செல்லலாம்',
        ticket: {
          ticket_code: ticket.ticket_code,
          ticket_type_name_en: meta.ticket_type_name_en,
          ticket_type_name_ta: meta.ticket_type_name_ta,
          price: meta.price,
          devotee_name: meta.devotee_name,
          slot: ticket.slot,
          used_at: ticket.used_at,
          valid_date: ticket.valid_date,
          gate_name: gateName
        }
      });
    }

    // 2. Zero rows affected -> Determine specific failure reason
    const checkRes = await db.query(`
      SELECT t.*,
             tt.name_en AS ticket_type_name_en,
             tt.name_ta AS ticket_type_name_ta,
             u_scan.name AS scanned_by_name,
             u_scan.username AS scanned_by_username
      FROM tickets t
      LEFT JOIN ticket_types tt ON t.ticket_type_id = tt.id
      LEFT JOIN users u_scan ON t.scanned_by = u_scan.id
      WHERE t.ticket_code = $1
    `, [rawCode]);

    let failureResult = 'NOT_FOUND';
    let messageEn = 'Ticket not found in system';
    let messageTa = 'அனுமதிச் சீட்டு கணினியில் காணப்படவில்லை';
    let ticketDetails = null;

    if (checkRes.rows.length > 0) {
      const ticket = checkRes.rows[0];
      ticketDetails = {
        ticket_code: ticket.ticket_code,
        ticket_type_name_en: ticket.ticket_type_name_en,
        ticket_type_name_ta: ticket.ticket_type_name_ta,
        status: ticket.status,
        valid_date: ticket.valid_date,
        used_at: ticket.used_at,
        scanned_by: ticket.scanned_by_name || ticket.scanned_by_username,
        cancel_reason: ticket.cancel_reason
      };

      const ticketDateStr = formatDateOnly(ticket.valid_date);

      if (ticket.status === 'USED') {
        failureResult = 'ALREADY_USED';
        const usedTime = new Date(ticket.used_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        messageEn = `Ticket already used at ${usedTime}${ticket.scanned_by_name ? ` by ${ticket.scanned_by_name}` : ''}`;
        messageTa = `அனுமதிச் சீட்டு ஏற்கனவே பயன்படுத்தப்பட்டது (நேரம்: ${usedTime})`;
      } else if (ticket.status === 'CANCELLED') {
        failureResult = 'CANCELLED';
        messageEn = `Ticket has been CANCELLED: ${ticket.cancel_reason || 'Administrative action'}`;
        messageTa = 'அனுமதிச் சீட்டு ரத்து செய்யப்பட்டுள்ளது';
      } else if (ticket.status === 'EXPIRED') {
        failureResult = 'EXPIRED';
        messageEn = `Ticket has EXPIRED`;
        messageTa = 'அனுமதிச் சீட்டின் காலாவதி முடிந்தது';
      } else if (ticketDateStr !== todayStr) {
        failureResult = 'WRONG_DATE';
        messageEn = `Ticket is valid for date ${ticketDateStr}, but today is ${todayStr}`;
        messageTa = `இந்த சீட்டு ${ticketDateStr} தேதிக்குரியது, இன்றைய தேதி அல்ல`;
      }
    }

    // Insert log for failure attempt
    await db.query(`
      INSERT INTO scan_logs (ticket_code, result, scanned_by, gate_name, scanned_at)
      VALUES ($1, $2, $3, $4, NOW())
    `, [rawCode, failureResult, userId, gateName]);

    return res.status(200).json({
      success: false,
      result: failureResult,
      message: messageEn,
      message_ta: messageTa,
      ticket: ticketDetails
    });

  } catch (error) {
    next(error);
  }
});

// GET /api/scan/recent - Get recent scans for gate screen
router.get('/recent', async (req, res, next) => {
  try {
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 50);
    const result = await db.query(`
      SELECT sl.id,
             sl.ticket_code,
             sl.result,
             sl.gate_name,
             sl.scanned_at,
             u.name AS scanner_name,
             tt.name_en AS ticket_type_name_en,
             tt.name_ta AS ticket_type_name_ta,
             b.devotee_name
      FROM scan_logs sl
      LEFT JOIN users u ON sl.scanned_by = u.id
      LEFT JOIN tickets t ON sl.ticket_code = t.ticket_code
      LEFT JOIN ticket_types tt ON t.ticket_type_id = tt.id
      LEFT JOIN bills b ON t.bill_id = b.id
      ORDER BY sl.id DESC
      LIMIT $1
    `, [limit]);

    res.json({ success: true, data: result.rows });
  } catch (error) {
    next(error);
  }
});

module.exports = router;
