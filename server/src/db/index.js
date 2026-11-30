const { Pool } = require('pg');
const config = require('../config');

let pool = null;

function getPool() {
  if (!pool) {
    pool = new Pool(config.db);
    pool.on('error', (err) => {
      console.error('[DB] Unexpected error on idle client', err);
    });
  }
  return pool;
}

// Allows injecting a custom pool / pg-mem pool for testing or mock mode
function setPool(customPool) {
  pool = customPool;
}

async function query(text, params) {
  const p = getPool();
  const start = Date.now();
  const res = await p.query(text, params);
  const duration = Date.now() - start;
  if (process.env.DEBUG_SQL === 'true') {
    console.log('[DB-QUERY]', { text, duration, rows: res.rowCount });
  }
  return res;
}

async function getClient() {
  const p = getPool();
  return await p.connect();
}

module.exports = {
  getPool,
  setPool,
  query,
  getClient
};
