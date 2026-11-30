const request = require('supertest');
const app = require('../app');
const { setupTestDb, generateToken } = require('../testing/testHelper');

describe('Billing, Ticket Issuance, and Scanning Validation', () => {
  let pool;
  let counterToken;
  let gateToken;
  let adminToken;

  beforeAll(async () => {
    pool = await setupTestDb();

    const counterRes = await pool.query("SELECT * FROM users WHERE username = 'counter1'");
    counterToken = generateToken(counterRes.rows[0]);

    const gateRes = await pool.query("SELECT * FROM users WHERE username = 'gate1'");
    gateToken = generateToken(gateRes.rows[0]);

    const adminRes = await pool.query("SELECT * FROM users WHERE username = 'admin_ready'");
    adminToken = generateToken(adminRes.rows[0]);
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  test('Issue 3 tickets in one bill with sequential Code128 ticket codes', async () => {
    const res = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${counterToken}`)
      .send({
        items: [
          { ticket_type_id: 1, quantity: 2 }, // General Darshan (₹0 x 2)
          { ticket_type_id: 2, quantity: 1 }  // Special Darshan (₹50 x 1)
        ],
        payment_mode: 'CASH',
        devotee_name: 'Sundaram Pillai',
        devotee_phone: '9840123456'
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.bill_no).toMatch(/^B\d{14}$/);
    expect(Number(res.body.data.total_amount)).toBe(50);
    expect(res.body.data.tickets).toHaveLength(3);

    // Verify tickets have valid codes formatted as T + YYYYMMDD + 6 digits
    const tickets = res.body.data.tickets;
    for (const ticket of tickets) {
      expect(ticket.ticket_code).toMatch(/^T\d{14}$/);
      expect(ticket.status).toBe('ISSUED');
      expect(ticket.ticket_type_name_en).toBeDefined();
      expect(ticket.ticket_type_name_ta).toBeDefined();
    }
  });

  test('Single scan lifecycle: 1st scan is VALID, 2nd scan is ALREADY_USED with first scan timestamp', async () => {
    // 1. Issue a bill with 1 ticket
    const billRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${counterToken}`)
      .send({
        items: [{ ticket_type_id: 2, quantity: 1 }],
        payment_mode: 'UPI',
        devotee_name: 'Kavitha Raman'
      });

    const ticketCode = billRes.body.data.tickets[0].ticket_code;
    expect(ticketCode).toBeDefined();

    // 2. FIRST scan from Gate -> Must return VALID (green)
    const firstScan = await request(app)
      .post('/api/scan')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({ ticket_code: ticketCode, gate_name: 'North Gate' });

    expect(firstScan.status).toBe(200);
    expect(firstScan.body.success).toBe(true);
    expect(firstScan.body.result).toBe('VALID');
    expect(firstScan.body.ticket.ticket_code).toBe(ticketCode);
    expect(firstScan.body.ticket.used_at).toBeDefined();

    const firstUsedTime = firstScan.body.ticket.used_at;

    // 3. SECOND scan of the EXACT SAME ticket -> Must return ALREADY_USED (red)
    const secondScan = await request(app)
      .post('/api/scan')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({ ticket_code: ticketCode, gate_name: 'North Gate' });

    expect(secondScan.status).toBe(200);
    expect(secondScan.body.success).toBe(false);
    expect(secondScan.body.result).toBe('ALREADY_USED');
    expect(secondScan.body.message).toContain('already used');
    expect(secondScan.body.ticket.used_at).toBe(firstUsedTime);

    // 4. Verify scan logs recorded both attempts
    const recentLogs = await request(app)
      .get('/api/scan/recent?limit=10')
      .set('Authorization', `Bearer ${gateToken}`);

    expect(recentLogs.status).toBe(200);
    const logsForTicket = recentLogs.body.data.filter(l => l.ticket_code === ticketCode);
    expect(logsForTicket.length).toBeGreaterThanOrEqual(2);
    expect(logsForTicket.some(l => l.result === 'VALID')).toBe(true);
    expect(logsForTicket.some(l => l.result === 'ALREADY_USED')).toBe(true);
  });

  test('Unknown ticket code -> Returns NOT_FOUND', async () => {
    const res = await request(app)
      .post('/api/scan')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({ ticket_code: 'T99999999999999' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(false);
    expect(res.body.result).toBe('NOT_FOUND');
  });

  test('Cancelled ticket -> Returns CANCELLED on scan attempt', async () => {
    // 1. Create a ticket
    const billRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${counterToken}`)
      .send({
        items: [{ ticket_type_id: 3, quantity: 1 }],
        payment_mode: 'CASH'
      });

    const ticketCode = billRes.body.data.tickets[0].ticket_code;

    // 2. Admin cancels ticket
    const cancelRes = await request(app)
      .post(`/api/tickets/${ticketCode}/cancel`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Devotee requested refund due to emergency' });

    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.status).toBe('CANCELLED');

    // 3. Gate scans cancelled ticket -> Must be rejected with CANCELLED
    const scanRes = await request(app)
      .post('/api/scan')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({ ticket_code: ticketCode });

    expect(scanRes.status).toBe(200);
    expect(scanRes.body.success).toBe(false);
    expect(scanRes.body.result).toBe('CANCELLED');
    expect(scanRes.body.message).toContain('CANCELLED');
  });
});
