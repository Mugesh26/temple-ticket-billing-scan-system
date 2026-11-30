const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const path = require('path');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');

// Route modules
const authRoutes = require('./routes/auth');
const usersRoutes = require('./routes/users');
const ticketTypesRoutes = require('./routes/ticketTypes');
const billsRoutes = require('./routes/bills');
const ticketsRoutes = require('./routes/tickets');
const scanRoutes = require('./routes/scan');
const reprintsRoutes = require('./routes/reprints');
const reportsRoutes = require('./routes/reports');
const settingsRoutes = require('./routes/settings');
const healthRoutes = require('./routes/health');

const app = express();

// Security headers
app.use(helmet({
  contentSecurityPolicy: false // Allow inline scripts/styles needed by React & Vite build
}));

// CORS configuration (Limited to LAN/Configured origins or all in internal LAN mode)
const corsOptions = {
  origin: function (origin, callback) {
    if (!origin) return callback(null, true); // Allow mobile/desktop electron apps or non-browser agents
    if (config.allowedOrigins.includes('*') || config.allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    // Allow private LAN IP patterns (192.168.x.x, 10.x.x.x, 172.16-31.x.x, localhost)
    const isLAN = /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[0-1])\.\d+\.\d+)(:\d+)?$/.test(origin);
    if (isLAN) {
      return callback(null, true);
    }
    return callback(new Error('CORS origin denied'));
  },
  credentials: true
};
app.use(cors(corsOptions));

// Body parsers
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
if (config.env !== 'test') {
  app.use(morgan('combined'));
}

// Rate limiting on login endpoint
const loginLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 15, // limit each IP to 15 login requests per windowMs
  message: {
    success: false,
    error: 'TooManyRequests',
    message: 'Too many login attempts. Please wait a minute and try again.'
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.env === 'test'
});
app.use('/api/auth/login', loginLimiter);

// API routes
app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/ticket-types', ticketTypesRoutes);
app.use('/api/bills', billsRoutes);
app.use('/api/tickets', ticketsRoutes);
app.use('/api/scan', scanRoutes);
app.use('/api', reprintsRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/settings', settingsRoutes);

// Serve static frontend build if present (for production/electron single server)
const clientBuildPath = path.resolve(__dirname, '../../client/dist');
app.use(express.static(clientBuildPath));

// For any non-API routes, serve client index.html (SPA routing)
app.use((req, res, next) => {
  if (req.method !== 'GET') {
    return next();
  }
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ success: false, error: 'NotFound', message: 'API endpoint not found' });
  }
  const indexPath = path.join(clientBuildPath, 'index.html');
  res.sendFile(indexPath, (err) => {
    if (err) {
      res.status(200).send('<h3>Temple Ticket Server is Running. Frontend not yet compiled or running on Vite dev server.</h3>');
    }
  });
});

// Centralized error handling
app.use(errorHandler);

module.exports = app;
