const { newDb } = require('pg-mem');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dbModule = require('../db');
const config = require('../config');

let memDb = null;
let memPool = null;

async function setupTestDb() {
  memDb = newDb({
    autoCreateForeignKeyIndices: true
  });

  memDb.public.registerFunction({
    name: 'version',
    args: [],
    implementation: () => 'PostgreSQL 16.0 (pg-mem)'
  });

  // Override pg-mem's CURRENT_DATE so it matches Date midnight in tests
  memDb.public.registerFunction({
    name: 'current_date',
    args: [],
    returns: memDb.public.getType('date'),
    implementation: () => {
      const d = new Date();
      d.setUTCHours(0, 0, 0, 0);
      return d;
    }
  });

  // Create pg pool adapter
  memPool = memDb.adapters.createPg().Pool;
  const poolInstance = new memPool();

  // Inject this pool into our db module
  dbModule.setPool(poolInstance);

  // Run initial schema SQL
  const schemaPath = path.resolve(__dirname, '../../../database/migrations/001_initial_schema.sql');
  const schemaSql = fs.readFileSync(schemaPath, 'utf8');
  await poolInstance.query(schemaSql);

  // Run seeds
  const seedsPath = path.resolve(__dirname, '../../../database/seeds.sql');
  const seedsSql = fs.readFileSync(seedsPath, 'utf8');
  await poolInstance.query(seedsSql);

  // Seed default users for testing
  const salt = await bcrypt.genSalt(10);
  const defaultAdminPass = process.env.NODE_ENV === 'test' ? 'Admin@123' : (process.env.DEFAULT_ADMIN_PASSWORD || 'TempleAdmin@2026');
  const counterPass = process.env.NODE_ENV === 'test' ? 'Counter@123' : 'Counter@2026';
  const gatePass = process.env.NODE_ENV === 'test' ? 'Gate@123' : 'Gate@2026';
  const adminHash = await bcrypt.hash(defaultAdminPass, salt);
  const counterHash = await bcrypt.hash(counterPass, salt);
  const gateHash = await bcrypt.hash(gatePass, salt);

  await poolInstance.query(`
    INSERT INTO users (name, username, password_hash, role, is_active, must_change_password)
    VALUES 
      ('Admin User', 'admin', $1, 'ADMIN', TRUE, TRUE),
      ('Full Admin', 'admin_ready', $1, 'ADMIN', TRUE, FALSE),
      ('Counter Staff', 'counter1', $2, 'COUNTER', TRUE, FALSE),
      ('Gate Staff', 'gate1', $3, 'GATE', TRUE, FALSE);
  `, [adminHash, counterHash, gateHash]);

  return poolInstance;
}

function generateToken(user) {
  return jwt.sign(
    { userId: user.id, username: user.username, role: user.role },
    config.jwtSecret,
    { expiresIn: '1h' }
  );
}

module.exports = {
  setupTestDb,
  generateToken
};
