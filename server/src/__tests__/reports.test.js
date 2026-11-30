const request = require('supertest');
const app = require('../app');
const { setupTestDb, generateToken } = require('../testing/testHelper');

describe('Reports & Sold vs Entered Analytics', () => {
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

  test('Daily report and sold-vs-entered match issued and scanned tickets', async () => {
    // 1. Issue a bill with 2 tickets
    const billRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${counterToken}`)
      .send({
        items: [{ ticket_type_id: 3, quantity: 2 }], // Archana ₹100 x 2 = ₹200
        payment_mode: 'UPI'
      });

    expect(billRes.status).toBe(201);
    const tickets = billRes.body.data.tickets;

    // 2. Scan only the 1st ticket
    await request(app)
      .post('/api/scan')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({ ticket_code: tickets[0].ticket_code });

    // 3. Fetch sold-vs-entered report
    const today = new Date().toISOString().slice(0, 10);
    const reportRes = await request(app)
      .get(`/api/reports/sold-vs-entered?from=${today}&to=${today}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(reportRes.status).toBe(200);
    expect(reportRes.body.success).toBe(true);

    const archanaStats = reportRes.body.data.find(r => r.name_en === 'Archana');
    expect(archanaStats).toBeDefined();
    expect(parseInt(archanaStats.sold_count, 10)).toBeGreaterThanOrEqual(2);
    expect(parseInt(archanaStats.entered_count, 10)).toBeGreaterThanOrEqual(1);

    // 4. Test CSV Export
    const csvRes = await request(app)
      .get(`/api/reports/export-csv?type=sold-vs-entered&from=${today}&to=${today}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Ticket Type (EN)');
    expect(csvRes.text).toContain('Archana');
  });
});
