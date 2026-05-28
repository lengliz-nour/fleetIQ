/**
 * ==============================================================================
 * FICHIER : middleware/security.js
 * RÔLE    : Middleware configurant les en-têtes de sécurité (Helmet), le CORS et la limitation du débit (Rate Limiter)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

/**
 * FleetIQ — Security Middleware
 * Rate limiting, XSS sanitization, input validation helpers
 */

// ─── Rate Limiting (sans package externe — implémentation légère) ───────────
const rateLimitStore = new Map(); // ip -> { count, resetAt }

/**
 * Generic rate limiter factory
 * @param {number} maxRequests  - max requests allowed in the window
 * @param {number} windowMs     - window in milliseconds
 * @param {string} message      - error message
 */
const createRateLimit = (maxRequests, windowMs, message) => (req, res, next) => {
  const ip = req.ip || req.connection.remoteAddress || 'unknown';
  const key = `${req.path}:${ip}`;
  const now = Date.now();

  const entry = rateLimitStore.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return next();
  }

  entry.count += 1;

  if (entry.count > maxRequests) {
    return res.status(429).json({
      success: false,
      message,
      retryAfter: Math.ceil((entry.resetAt - now) / 1000) + 's'
    });
  }

  next();
};

// Auth endpoints: 10 tentatives / 15min (anti brute-force)
exports.authRateLimit = createRateLimit(
  10,
  15 * 60 * 1000,
  'Trop de tentatives. Réessayez dans 15 minutes.'
);

// API générale: 200 req / min
exports.apiRateLimit = createRateLimit(
  200,
  60 * 1000,
  'Trop de requêtes. Veuillez ralentir.'
);

// Cleanup périodique (évite memory leak)
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, val] of rateLimitStore.entries()) {
    if (now > val.resetAt) rateLimitStore.delete(key);
  }
}, 5 * 60 * 1000);

if (typeof cleanupTimer.unref === 'function') cleanupTimer.unref();


// ─── XSS Sanitization ────────────────────────────────────────────────────────
/**
 * Recursively sanitize strings in req.body to prevent XSS
 */
const sanitizeString = (str) => {
  if (typeof str !== 'string') return str;
  return str
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .trim();
};

const sanitizeObject = (obj) => {
  if (typeof obj === 'string') return sanitizeString(obj);
  if (Array.isArray(obj)) return obj.map(sanitizeObject);
  if (obj && typeof obj === 'object') {
    const sanitized = {};
    for (const key of Object.keys(obj)) {
      sanitized[key] = sanitizeObject(obj[key]);
    }
    return sanitized;
  }
  return obj;
};

exports.sanitizeInputs = (req, res, next) => {
  if (req.body) req.body = sanitizeObject(req.body);
  if (req.query) req.query = sanitizeObject(req.query);
  next();
};


// ─── NoSQL Injection Protection ──────────────────────────────────────────────
/**
 * Strip MongoDB operators ($where, $gt, etc.) from request inputs
 */
const stripMongoOperators = (obj) => {
  if (typeof obj === 'string') return obj;
  if (Array.isArray(obj)) return obj.map(stripMongoOperators);
  if (obj && typeof obj === 'object') {
    for (const key of Object.keys(obj)) {
      if (key.startsWith('$')) {
        delete obj[key];
      } else {
        obj[key] = stripMongoOperators(obj[key]);
      }
    }
  }
  return obj;
};

exports.noSQLProtection = (req, res, next) => {
  if (req.body) req.body = stripMongoOperators(req.body);
  if (req.query) req.query = stripMongoOperators(req.query);
  if (req.params) req.params = stripMongoOperators(req.params);
  next();
};


// ─── Security Headers ────────────────────────────────────────────────────────
exports.securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; object-src 'none'");
  res.removeHeader('X-Powered-By');
  next();
};
