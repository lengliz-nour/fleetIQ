/**
 * ==============================================================================
 * FICHIER : app.js
 * RÔLE    : Configure l'application Express, les middlewares globaux, la documentation Swagger et les routes de l'API
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const cors = require('cors');
const morgan = require('morgan');
const path = require('path');
const { securityHeaders, sanitizeInputs, noSQLProtection, apiRateLimit } = require('./middleware/security');
const { protect, authorize } = require('./middleware/auth');
const logger = require('./config/logger');

const app = express();

const defaultPricingConfig = Object.freeze({
  tarifBase: 80,
  tarifPremium: 150,
  tarifLuxe: 250,
  tarifSUV: 120,
  remiseLongueDuree: 10,
  remiseFidelite: 5,
  fraisAnnulation: 50,
  caution: 500,
});

// TODO: Persist pricingConfig to database or .env on server restart instead of resetting on restart
let pricingConfig = { ...defaultPricingConfig };

// TODO: Move hardcoded promo codes to MongoDB collection for dynamic management
const promoCodes = [
  { code: 'WELCOME10', reductionPct: 10, actif: true },
  { code: 'FIDELITE5', reductionPct: 5, actif: true },
];

function normalizePricingConfig(source) {
  const next = { ...pricingConfig };

  Object.keys(defaultPricingConfig).forEach((key) => {
    if (source[key] === undefined || source[key] === '') return;

    const value = Number(source[key]);
    if (!Number.isFinite(value) || value < 0) {
      const err = new Error(`${key} invalide`);
      err.status = 400;
      throw err;
    }

    next[key] = value;
  });

  return next;
}

app.use(securityHeaders);
app.set('trust proxy', 1);

const allowedFrontendOrigins = new Set([
  process.env.FRONTEND_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
].filter(Boolean));

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedFrontendOrigins.has(origin)) return callback(null, true);
    return callback(new Error('Origine CORS non autorisée'));
  },
  credentials: true,
}));

// Ces entetes evitent que le navigateur reutilise des reponses sensibles.
app.use((req, res, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Last-Modified', new Date().toUTCString());
  res.setHeader('ETag', '');
  next();
});

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(sanitizeInputs);
app.use(noSQLProtection);

// Les logs HTTP sont utiles en developpement, mais ils polluent la sortie Jest.
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

if (process.env.NODE_ENV !== 'test') {
  app.use('/api/', apiRateLimit);
}

app.use('/images', express.static(path.join(__dirname, 'public/images')));

try {
  const swaggerUi = require('swagger-ui-express');
  const YAML = require('yamljs');
  const swaggerDoc = YAML.load(path.join(__dirname, 'swagger.yaml'));
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerDoc, {
    customSiteTitle: 'FleetIQ API Docs',
    customCss: '.swagger-ui .topbar { background-color: #0047CC; }',
  }));
} catch (e) {
  if (process.env.NODE_ENV !== 'test') {
    logger.warn(`Swagger unavailable: ${e.message}`);
  }
}

app.use('/api/auth', require('./routes/auth'));
app.use('/api/vehicules', require('./routes/vehicules'));
app.use('/api/agences', require('./routes/agences'));
app.use('/api/villes', require('./routes/villes'));
app.use('/api/reservations', require('./routes/reservations'));
app.use('/api/incidents', require('./routes/incidents'));
app.use('/api/relocation', (req, res) => {
  const suffix = req.originalUrl.slice(req.baseUrl.length) || '';
  res.redirect(301, `/api/relocations${suffix}`);
});
app.use('/api/relocations', require('./routes/relocations'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/fleet', require('./routes/fleet'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/paiements', require('./routes/paiements'));
app.use('/api/users', require('./routes/userRoutes'));
app.use('/api/clients', require('./routes/clients'));
app.use('/api/fidelite', require('./routes/fidelite'));
app.use('/api/recommendations', require('./routes/recommendations'));

app.get('/api/config/prix', protect, (req, res) => {
  res.json({
    success: true,
    data: pricingConfig,
  });
});

app.put('/api/config/prix', protect, authorize('admin', 'superadmin'), (req, res) => {
  try {
    pricingConfig = normalizePricingConfig(req.body || {});
    res.json({ success: true, data: pricingConfig });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
});

app.get('/api/config/remises', protect, (req, res) => {
  res.json({
    success: true,
    data: {
      remiseLongueDuree: pricingConfig.remiseLongueDuree,
      remiseFidelite: pricingConfig.remiseFidelite,
    },
  });
});

app.get('/api/config/frais', protect, (req, res) => {
  res.json({
    success: true,
    data: {
      fraisAnnulation: pricingConfig.fraisAnnulation,
      caution: pricingConfig.caution,
    },
  });
});

app.post('/api/config/reset', protect, authorize('admin', 'superadmin'), (req, res) => {
  pricingConfig = { ...defaultPricingConfig };
  res.json({ success: true, data: pricingConfig });
});

app.get('/api/config/promos', protect, authorize('admin', 'superadmin'), (req, res) => {
  res.json({ success: true, data: promoCodes });
});

app.post('/api/config/promo/apply', protect, (req, res) => {
  const codePromo = String(req.body?.codePromo || '').trim().toUpperCase();
  const promo = promoCodes.find((item) => item.actif && item.code === codePromo);

  if (!promo) {
    return res.status(404).json({ success: false, message: 'Code promo invalide' });
  }

  res.json({
    success: true,
    data: {
      code: promo.code,
      reductionPct: promo.reductionPct,
      reservationId: req.body?.reservationId || null,
    },
  });
});

app.get('/', (req, res) => res.json({
  success: true,
  data: { version: '2.0.0' },
  message: 'FleetIQ API is running',
}));

app.use((req, res) => {
  res.status(404).json({ success: false, data: null, message: 'Route non trouvee' });
});

app.use((err, req, res, next) => {
  logger.error(`${err.message} - ${req.method} ${req.originalUrl}`, { stack: err.stack });

  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    return res.status(400).json({ success: false, data: null, message: `${field} deja utilise` });
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map(e => e.message);
    return res.status(400).json({ success: false, data: null, message: 'Validation echouee', errors: messages });
  }

  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, data: null, message: 'Token invalide' });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, data: null, message: 'Token expire' });
  }

  res.status(err.status || 500).json({
    success: false,
    data: null,
    message: process.env.NODE_ENV === 'production' ? 'Erreur serveur interne' : err.message,
  });
});

module.exports = app;
