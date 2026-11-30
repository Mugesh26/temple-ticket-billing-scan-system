const request = require('supertest');
const app = require('../app');
const { setupTestDb, generateToken } = require('../testing/testHelper');

describe('Auth & Role-Based Access Control (RBAC)', () => {
  let pool;

  beforeAll(async () => {
    pool = await setupTestDb();
  });

  afterAll(async () => {
    if (pool) await pool.end();
  });

  test('POST /api/auth/login - Successfully logs in default admin with must_change_password flag', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'Admin@123' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeDefined();
    expect(res.body.user.username).toBe('admin');
    expect(res.body.user.role).toBe('ADMIN');
    expect(res.body.user.must_change_password).toBe(true);
  });

  test('POST /api/auth/login - Fails with wrong password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'WrongPassword' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  test('Admin with must_change_password cannot access other protected routes until password changed', async () => {
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'Admin@123' });

    const token = loginRes.body.token;

    // Attempt to access /api/users
    const userRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);

    expect(userRes.status).toBe(403);
    expect(userRes.body.error).toBe('PasswordChangeRequired');

    // Now change password
    const changeRes = await request(app)
      .post('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({
        current_password: 'Admin@123',
        new_password: 'NewStrongPassword@2026'
      });

    expect(changeRes.status).toBe(200);
    expect(changeRes.body.success).toBe(true);

    // Re-login with new password
    const newLoginRes = await request(app)
      .post('/api/auth/login')
      .send({ username: 'admin', password: 'NewStrongPassword@2026' });

    expect(newLoginRes.status).toBe(200);
    expect(newLoginRes.body.user.must_change_password).toBe(false);

    // Now /api/users succeeds
    const afterRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${newLoginRes.body.token}`);

    expect(afterRes.status).toBe(200);
  });

  test('RBAC: GATE role cannot access /api/bills or /api/users (Returns 403 Forbidden)', async () => {
    const gateUserRes = await pool.query("SELECT * FROM users WHERE username = 'gate1'");
    const gateUser = gateUserRes.rows[0];
    const gateToken = generateToken(gateUser);

    // GATE trying to access bills creation
    const billsRes = await request(app)
      .post('/api/bills')
      .set('Authorization', `Bearer ${gateToken}`)
      .send({
        items: [{ ticket_type_id: 1, quantity: 1 }],
        payment_mode: 'CASH'
      });

    expect(billsRes.status).toBe(403);
    expect(billsRes.body.error).toBe('Forbidden');

    // GATE trying to access user management
    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${gateToken}`);

    expect(usersRes.status).toBe(403);
    expect(usersRes.body.error).toBe('Forbidden');
  });

  test('RBAC: COUNTER role cannot access /api/users or reports (Returns 403 Forbidden)', async () => {
    const counterUserRes = await pool.query("SELECT * FROM users WHERE username = 'counter1'");
    const counterUser = counterUserRes.rows[0];
    const counterToken = generateToken(counterUser);

    const usersRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${counterToken}`);

    expect(usersRes.status).toBe(403);
    expect(usersRes.body.error).toBe('Forbidden');

    const reportsRes = await request(app)
      .get('/api/reports/daily')
      .set('Authorization', `Bearer ${counterToken}`);

    expect(reportsRes.status).toBe(403);
    expect(reportsRes.body.error).toBe('Forbidden');
  });
});
