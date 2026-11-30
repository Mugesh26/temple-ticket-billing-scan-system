const request = require('supertest');
const app = require('../app');
const { setupTestDb, generateToken } = require('../testing/testHelper');

describe('Critical Concurrency Test: 20 Parallel Scans of One Ticket', () => {
  let pool;
  let counterToken;
  let gateToken;

  beforeAll(async () => {
    pool = await setupTestDb();

    const counterRes = await pool.query("SELECT * FROM users WHERE username = 'counter1'");
    counterToken = generateToken(counterRes.rows[0]);

    const gateRes = await pool.query("SELECT * FROM users WHERE username = 'gate1'");
    gateToken = generateToken(gateRes.rows[0]);
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  test('Fires 20 concurrent/parallel scans of the exact same ticket -> EXACTLY ONE returns VALID, 19 return ALREADY_USED', async () => {
    // 1. Create a fresh ticket in ISSUED status
    const billRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${counterToken}`)
      .send({
        items: [{ ticket_type_id: 2, quantity: 1 }], // Special Darshan
        payment_mode: 'CASH',
        devotee_name: 'Concurrent Devotee'
      });

    expect(billRes.status).toBe(201);
    const ticketCode = billRes.body.data.tickets[0].ticket_code;
    expect(ticketCode).toBeDefined();

    // 2. Prepare 20 simultaneous scan requests
    const NUM_CONCURRENT_SCANS = 20;
    const scanPromises = [];

    for (let i = 0; i < NUM_CONCURRENT_SCANS; i++) {
      const promise = request(app)
        .post('/api/scan')
        .set('Authorization', `Bearer ${gateToken}`)
        .send({
          ticket_code: ticketCode,
          gate_name: `Gate Lane ${(i % 4) + 1}`
        });
      scanPromises.push(promise);
    }

    // Fire all 20 scans simultaneously in parallel
    const responses = await Promise.all(scanPromises);

    // 3. Count results
    const validResponses = responses.filter(r => r.body && r.body.result === 'VALID');
    const alreadyUsedResponses = responses.filter(r => r.body && r.body.result === 'ALREADY_USED');

    console.log(`[CONCURRENCY TEST] 20 parallel scans fired. Results: ${validResponses.length} VALID, ${alreadyUsedResponses.length} ALREADY_USED.`);

    // 4. Assert: EXACTLY ONE valid scan, exactly 19 already used
    expect(validResponses).toHaveLength(1);
    expect(alreadyUsedResponses).toHaveLength(19);

    // Verify database row state
    const dbTicket = await pool.query('SELECT status, used_at FROM tickets WHERE ticket_code = $1', [ticketCode]);
    expect(dbTicket.rows[0].status).toBe('USED');
    expect(dbTicket.rows[0].used_at).not.toBeNull();

    // Verify 20 scan log entries were written
    const logsRes = await pool.query('SELECT COUNT(*) FROM scan_logs WHERE ticket_code = $1', [ticketCode]);
    expect(parseInt(logsRes.rows[0].count, 10)).toBe(20);
  });
});
