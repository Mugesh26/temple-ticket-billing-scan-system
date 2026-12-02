const fs = require('fs');
const path = require('path');
let bcrypt;
try {
  bcrypt = require('bcryptjs');
} catch (e) {
  bcrypt = require(path.join(__dirname, '../server/node_modules/bcryptjs'));
}

/**
 * Executes migrations and seeds on a given pg Pool or Client
 */
async function runMigrations(pool) {
  console.log('[DB] Ensuring schema_migrations table exists...');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) UNIQUE NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const migrationsDir = path.join(__dirname, 'migrations');
  const files = fs.readdirSync(migrationsDir).filter(f => f.endsWith('.sql')).sort();

  for (const file of files) {
    const check = await pool.query('SELECT name FROM schema_migrations WHERE name = $1', [file]);
    if (check.rows.length === 0) {
      console.log(`[DB] Applying migration: ${file}`);
      const sql = fs.readFileSync(path.join(migrationsDir, file), 'utf8');
      await pool.query(sql);
      await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      console.log(`[DB] Successfully applied ${file}`);
    } else {
      console.log(`[DB] Migration ${file} already applied.`);
    }
  }
}

/**
 * Seeds initial admin and default ticket types
 */
async function runSeeds(pool) {
  console.log('[DB] Running seeds...');
  const existingTypes = await pool.query('SELECT COUNT(*) AS count FROM ticket_types');
  if (parseInt(existingTypes.rows[0].count, 10) === 0) {
    const seedsSql = fs.readFileSync(path.join(__dirname, 'seeds.sql'), 'utf8');
    await pool.query(seedsSql);
  } else {
    console.log('[DB] Ticket types and settings already seeded; skipping default seed SQL.');
  }

  // Check default admin
  const adminUsername = process.env.DEFAULT_ADMIN_USERNAME || 'admin';
  const adminPassword = process.env.DEFAULT_ADMIN_PASSWORD || 'TempleAdmin@2026';

  const checkAdmin = await pool.query('SELECT id FROM users WHERE username = $1', [adminUsername]);
  if (checkAdmin.rows.length === 0) {
    console.log(`[DB] Seeding default admin user '${adminUsername}' (must change password on first login)...`);
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash(adminPassword, salt);
    await pool.query(`
      INSERT INTO users (name, username, password_hash, role, is_active, must_change_password)
      VALUES ($1, $2, $3, 'ADMIN', TRUE, TRUE)
    `, ['Temple Administrator', adminUsername, hash]);
    console.log('[DB] Default admin seeded successfully.');
  }

  // Also seed sample staff accounts if not present for convenience in testing
  const checkCounter = await pool.query("SELECT id FROM users WHERE username = 'counter1'");
  if (checkCounter.rows.length === 0) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Counter@2026', salt);
    await pool.query(`
      INSERT INTO users (name, username, password_hash, role, is_active, must_change_password)
      VALUES ($1, $2, $3, 'COUNTER', TRUE, FALSE)
    `, ['Counter Staff 1', 'counter1', hash]);
  }

  const checkGate = await pool.query("SELECT id FROM users WHERE username = 'gate1'");
  if (checkGate.rows.length === 0) {
    const salt = await bcrypt.genSalt(10);
    const hash = await bcrypt.hash('Gate@2026', salt);
    await pool.query(`
      INSERT INTO users (name, username, password_hash, role, is_active, must_change_password)
      VALUES ($1, $2, $3, 'GATE', TRUE, FALSE)
    `, ['South Gate Scanner', 'gate1', hash]);
  }

  console.log('[DB] Seeds finished.');
}

module.exports = {
  runMigrations,
  runSeeds
};
