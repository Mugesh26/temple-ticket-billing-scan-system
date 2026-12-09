delete process.env.ELECTRON_RUN_AS_NODE;
const { app, BrowserWindow, ipcMain, Tray, Menu, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const http = require('http');
const { exec } = require('child_process');

const isDev = !app.isPackaged && process.env.NODE_ENV === 'development';

let mainWindow = null;
let tray = null;
let embeddedServer = null;
let backupInterval = null;
let activeServerUrl = 'http://127.0.0.1:4000';

function getConfigPath() {
  return path.join(app.getPath('userData'), 'temple_config.json');
}

function loadConfig() {
  try {
    const configPath = getConfigPath();
    if (fs.existsSync(configPath)) {
      const data = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      if (data && typeof data === 'object') {
        return data;
      }
    }
  } catch (err) {
    console.warn('[CONFIG] Failed to load config:', err.message);
  }
  return null;
}

function saveConfig(config) {
  try {
    const configPath = getConfigPath();
    const dir = path.dirname(configPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(configPath, JSON.stringify(config, null, 2), 'utf8');
    return true;
  } catch (err) {
    console.error('[CONFIG] Failed to save config:', err);
    return false;
  }
}

// Start in-process Express server for Server Mode (Rock-solid, zero child-process issues)
async function startEmbeddedServer(config) {
  if (embeddedServer) return;

  try {
    console.log('[SERVER] Starting in-process Express server on port 4000...');
    
    process.env.PORT = '4000';
    process.env.HOST = '0.0.0.0';
    if (config?.db?.connectionString) {
      process.env.DATABASE_URL = config.db.connectionString;
    } else {
      delete process.env.DATABASE_URL;
      process.env.DB_HOST = config?.db?.host || 'localhost';
      process.env.DB_PORT = config?.db?.port || '5432';
      process.env.DB_NAME = config?.db?.database || 'temple_tickets';
      process.env.DB_USER = config?.db?.user || 'postgres';
      process.env.DB_PASSWORD = config?.db?.password || 'postgres';
      process.env.DB_SSL = config?.db?.ssl ? 'true' : 'false';
    }
    process.env.BACKUP_DIR = config?.backupDir || path.join(app.getPath('userData'), 'backups');

    const serverApp = require('../server/src/app');
    const db = require('../server/src/db');
    const { runMigrations, runSeeds } = require('../database/migrate.js');

    // 1. Bind HTTP server (prefer port 4000; if occupied by another app, bind a free port)
    const listenOnPort = (port) => new Promise((resolve) => {
      const srv = serverApp.listen(port, '0.0.0.0', () => {
        const boundPort = srv.address().port;
        activeServerUrl = `http://127.0.0.1:${boundPort}`;
        console.log(`[SERVER] Temple Ticket Server listening on ${activeServerUrl}`);
        resolve(srv);
      });
      srv.on('error', (err) => {
        if (err.code === 'EADDRINUSE' && port !== 0) {
          console.warn(`[SERVER] Port ${port} already in use; selecting a free port...`);
          resolve(null);
        } else {
          console.error('[SERVER] Server error:', err);
          resolve(null);
        }
      });
    });

    embeddedServer = await listenOnPort(4000);
    if (!embeddedServer) {
      embeddedServer = await listenOnPort(0);
    }

    // 2. Initialize database before opening the login screen so /api/health & auth are ready
    try {
      const pool = db.getPool();
      await pool.query('SELECT 1 AS health');
      await runMigrations(pool);
      await runSeeds(pool);
      console.log('[SERVER] Database migrations & seeds executed successfully.');
    } catch (dbErr) {
      console.warn('[SERVER] PostgreSQL not connected on startup:', dbErr.message);
      console.log('[SERVER] Activating in-memory database engine (pg-mem) with pre-seeded data...');
      try {
        const { setupTestDb } = require('../server/src/testing/testHelper');
        await setupTestDb();
        console.log('[SERVER] In-memory database engine active.');
      } catch (memErr) {
        console.warn('[SERVER] In-memory setup notice:', memErr.message);
      }
    }

    // Start daily backup scheduler
    scheduleDailyBackup(config);
  } catch (err) {
    console.error('[SERVER] Fatal error initializing embedded server:', err);
  }
}

function stopEmbeddedServer() {
  if (embeddedServer) {
    console.log('[SERVER] Stopping embedded server...');
    try {
      embeddedServer.close();
    } catch (e) {}
    embeddedServer = null;
  }
  if (backupInterval) {
    clearInterval(backupInterval);
    backupInterval = null;
  }
}

// Automatic daily backup: runs pg_dump for local PostgreSQL and keeps last 14 backups
function scheduleDailyBackup(config) {
  const isRemoteSupabase = Boolean(
    config?.db?.connectionString ||
    (config?.db?.host && (config.db.host.includes('supabase.co') || config.db.host.includes('supabase.com')))
  );
  if (isRemoteSupabase) {
    console.log('[BACKUP] Remote Supabase database configured; skipping local pg_dump backup.');
    return;
  }

  const backupDir = config?.backupDir || path.join(app.getPath('userData'), 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const runBackup = () => {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const dumpFile = path.join(backupDir, `temple_backup_${timestamp}.sql`);
    const dbName = config?.db?.database || 'temple_tickets';
    const dbUser = config?.db?.user || 'postgres';

    console.log(`[BACKUP] Running daily backup to ${dumpFile}...`);
    exec(`pg_dump -U ${dbUser} -d ${dbName} -f "${dumpFile}"`, (err) => {
      if (err) {
        console.warn('[BACKUP] pg_dump warning:', err.message);
      } else {
        console.log('[BACKUP] Backup completed successfully.');
      }

      // Retain only last 14 daily backups
      try {
        const files = fs.readdirSync(backupDir)
          .filter(f => f.startsWith('temple_backup_') && f.endsWith('.sql'))
          .sort();
        while (files.length > 14) {
          const oldFile = files.shift();
          fs.unlinkSync(path.join(backupDir, oldFile));
          console.log(`[BACKUP] Deleted old backup file: ${oldFile}`);
        }
      } catch (cleanErr) {
        console.error('[BACKUP] Cleanup error:', cleanErr);
      }
    });
  };

  setTimeout(runBackup, 5 * 60 * 1000);
  backupInterval = setInterval(runBackup, 24 * 60 * 60 * 1000);
}

// Wait until HTTP server responds on target URL before loading
function waitForServer(url, timeoutMs = 10000) {
  return new Promise((resolve) => {
    const startTime = Date.now();
    const check = () => {
      const req = http.get(url + '/api/health', (res) => {
        resolve(true);
      });
      req.on('error', () => {
        if (Date.now() - startTime > timeoutMs) {
          resolve(false);
        } else {
          setTimeout(check, 300);
        }
      });
      req.setTimeout(1000, () => {
        req.destroy();
      });
    };
    check();
  });
}

// Create Main Application Window
async function createMainWindow(targetUrl) {
  if (mainWindow) {
    mainWindow.focus();
    return;
  }

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 1024,
    minHeight: 700,
    title: 'Ashtabhuja Perumal Kovil Temple - Ticket System',
    backgroundColor: '#FAF5EE',
    icon: path.join(__dirname, '../build/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Enable F12 DevTools shortcut for troubleshooting
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.key === 'F12' || (input.control && input.shift && input.key.toLowerCase() === 'i')) {
      mainWindow.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  // Resilient failure handler: NEVER display a blank screen
  mainWindow.webContents.on('did-fail-load', (event, errorCode, errorDescription, validatedURL) => {
    console.warn(`[WINDOW] Failed to load ${validatedURL}: ${errorDescription} (${errorCode})`);
    
    const errorHtml = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Temple System - Connection Issue</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            background: #FAF5EE;
            color: #7B1113;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            height: 100vh;
            margin: 0;
            padding: 20px;
            box-sizing: border-box;
          }
          .card {
            background: white;
            padding: 36px;
            border-radius: 16px;
            border: 2px solid #C59B27;
            max-width: 520px;
            width: 100%;
            box-shadow: 0 10px 25px rgba(0,0,0,0.08);
            text-align: center;
          }
          h2 { margin: 0 0 12px 0; font-size: 22px; }
          p { color: #555; font-size: 13px; line-height: 1.6; margin-bottom: 24px; }
          .btn-group { display: flex; gap: 12px; justify-content: center; }
          .btn {
            background: #7B1113;
            color: white;
            border: none;
            padding: 12px 24px;
            border-radius: 8px;
            font-weight: bold;
            font-size: 13px;
            cursor: pointer;
            transition: all 0.2s;
          }
          .btn:hover { background: #58080A; }
          .btn-sec { background: #E65100; }
          .btn-sec:hover { background: #BF360C; }
          .error-box { background: #fee2e2; color: #991b1b; padding: 10px; border-radius: 6px; font-size: 11px; margin-bottom: 16px; font-family: monospace; }
        </style>
      </head>
      <body>
        <div class="card">
          <h2>திருக்கோயில் அமைப்பு / Temple System</h2>
          <div class="error-box">Connection target: ${validatedURL}<br>Reason: ${errorDescription} (${errorCode})</div>
          <p>
            The desktop application is waiting for the local server to start.<br>
            Please click retry below or check that PostgreSQL is running.
          </p>
          <div class="btn-group">
            <button class="btn" onclick="location.reload()">Retry Connection / மீண்டும் இணை</button>
            <button class="btn btn-sec" onclick="window.electronAPI && window.electronAPI.openSetup ? window.electronAPI.openSetup() : location.href='http://localhost:4000'">Open Settings / அமைப்புகள்</button>
          </div>
        </div>
      </body>
      </html>
    `;
    mainWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(errorHtml)}`);
  });

  // If loading local embedded server, wait for it to be ready
  if (targetUrl.startsWith('http://127.0.0.1:') || targetUrl.startsWith('http://localhost:')) {
    await waitForServer(targetUrl, 8000);
  }

  console.log('[WINDOW] Loading URL:', targetUrl);
  mainWindow.loadURL(targetUrl);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Setup Wizard Window on first run
function createSetupWizardWindow() {
  const wizard = new BrowserWindow({
    width: 700,
    height: 750,
    title: 'Temple System Setup Wizard',
    resizable: false,
    backgroundColor: '#FAF5EE',
    icon: path.join(__dirname, '../build/icon.ico'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  wizard.loadFile(path.join(__dirname, 'wizard.html'));
  return wizard;
}

// System Tray Setup
function setupTray() {
  const iconPath = path.join(__dirname, '../build/icon.ico');
  if (fs.existsSync(iconPath)) {
    try {
      tray = new Tray(iconPath);
      const contextMenu = Menu.buildFromTemplate([
        {
          label: 'Open Temple System',
          click: () => {
            if (mainWindow) {
              mainWindow.show();
              mainWindow.focus();
            }
          }
        },
        {
          label: 'Database / Server Setup...',
          click: () => {
            createSetupWizardWindow();
          }
        },
        { type: 'separator' },
        {
          label: 'Quit',
          click: () => {
            stopEmbeddedServer();
            app.quit();
          }
        }
      ]);
      tray.setToolTip('Ashtabhuja Perumal Kovil Temple - Ticket System');
      tray.setContextMenu(contextMenu);
      tray.on('double-click', () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      });
    } catch (e) {
      console.warn('[TRAY] Tray icon error:', e);
    }
  }
}

// IPC Handlers
ipcMain.handle('get-config', () => {
  return loadConfig();
});

ipcMain.handle('save-setup-config', async (event, config) => {
  const success = saveConfig(config);
  if (success) {
    if (embeddedServer) {
      stopEmbeddedServer();
      app.relaunch();
      app.exit(0);
      return true;
    }
    if (config.mode === 'SERVER') {
      await startEmbeddedServer(config);
      createMainWindow(activeServerUrl);
    } else {
      createMainWindow(config.serverUrl || 'http://127.0.0.1:4000');
    }
  }
  return success;
});

ipcMain.handle('open-setup-wizard', () => {
  createSetupWizardWindow();
});

ipcMain.handle('get-printers', async () => {
  if (mainWindow) {
    return await mainWindow.webContents.getPrintersAsync();
  }
  return [];
});

ipcMain.handle('print-ticket-html', async (event, htmlContent, deviceName, customOptions = {}) => {
  return new Promise((resolve) => {
    const printWin = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false
      }
    });

    printWin.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`);

    printWin.webContents.on('did-finish-load', () => {
      const printOptions = {
        silent: true,
        printBackground: true,
        pageSize: customOptions?.pageSize || { width: 80000, height: 12000 },
        margins: { marginType: 'none' }
      };

      if (deviceName && deviceName.trim()) {
        printOptions.deviceName = deviceName.trim();
      }

      printWin.webContents.print(printOptions, (success, failureReason) => {
        printWin.close();
        if (success) {
          resolve({ success: true });
        } else {
          console.warn('[PRINT] Silent print notice:', failureReason);
          resolve({ success: false, reason: failureReason });
        }
      });
    });
  });
});

app.whenReady().then(async () => {
  setupTray();

  let config = loadConfig();

  // If no config saved yet, default to SERVER mode
  if (!config) {
    console.log('[ELECTRON] First run detected. Initializing default SERVER mode...');
    config = {
      mode: 'SERVER',
      db: {
        host: 'localhost',
        port: '5432',
        database: 'temple_tickets',
        user: 'postgres',
        password: 'postgres'
      }
    };
    saveConfig(config);
  }

  if (isDev) {
    console.log('[ELECTRON] Development mode: Loading Vite dev server at http://localhost:5173');
    createMainWindow('http://localhost:5173');
  } else if (config.mode === 'SERVER') {
    await startEmbeddedServer(config);
    createMainWindow(activeServerUrl);
  } else {
    createMainWindow(config.serverUrl || 'http://127.0.0.1:4000');
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      if (isDev) {
        createMainWindow('http://localhost:5173');
      } else {
        const cfg = loadConfig() || { mode: 'SERVER' };
        createMainWindow(cfg.mode === 'SERVER' ? activeServerUrl : cfg.serverUrl);
      }
    }
  });
});

app.on('before-quit', () => {
  stopEmbeddedServer();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    stopEmbeddedServer();
    app.quit();
  }
});
