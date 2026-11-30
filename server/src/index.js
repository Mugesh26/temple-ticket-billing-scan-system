const app = require('./app');
const config = require('./config');
const db = require('./db');
const path = require('path');
const { runMigrations, runSeeds } = require(path.resolve(__dirname, '../../database/migrate.js'));

async function startServer() {
  try {
    console.log(`[SERVER] Initializing Temple Ticket Billing & Scan System Server...`);
    console.log(`[SERVER] Connecting to database at ${config.db.host}:${config.db.port}/${config.db.database}...`);

    let pool = db.getPool();

    // Run migrations and seeds automatically if enabled (default true)
    if (process.env.AUTO_MIGRATE !== 'false') {
      try {
        await pool.query('SELECT 1 AS health');
        await runMigrations(pool);
        await runSeeds(pool);
        console.log('[SERVER] PostgreSQL connected and migrations verified.');
      } catch (migErr) {
        console.warn('[SERVER-WARNING] Local PostgreSQL server not reachable at localhost:5432 (' + migErr.message + ')');
        console.log('[SERVER] Initializing fast in-memory PostgreSQL engine (pg-mem) with pre-seeded temple database...');
        try {
          const { setupTestDb } = require('./testing/testHelper');
          pool = await setupTestDb();
          console.log('[SERVER] In-memory PostgreSQL engine running! Zero database setup required for instant testing.');
        } catch (memErr) {
          console.error('[SERVER-ERROR] Failed to initialize in-memory fallback:', memErr);
        }
      }
    }

    const server = app.listen(config.port, config.host, () => {
      console.log(`=================================================================`);
      console.log(`  Temple Ticket Billing & Scan System Server Started`);
      console.log(`  Listening on: http://${config.host}:${config.port}`);
      console.log(`  Environment:  ${config.env}`);
      console.log(`=================================================================`);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        console.warn(`[SERVER] Warning: Port ${config.port} is already in use.`);
        console.warn(`[SERVER] An existing backend or Temple desktop instance is already running on port ${config.port}.`);
        console.warn(`[SERVER] Dev server will reuse the active backend on port ${config.port}.`);
      } else {
        console.error('[SERVER-FATAL] Server error:', err);
        process.exit(1);
      }
    });

    // Graceful shutdown handling
    const shutdown = async (signal) => {
      console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);
      server.close(async () => {
        try {
          await pool.end();
          console.log('[SERVER] Database pool closed.');
        } catch (e) {
          console.error('[SERVER] Error closing pool:', e);
        }
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));

    return server;
  } catch (error) {
    console.error('[SERVER-FATAL] Failed to start server:', error);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
