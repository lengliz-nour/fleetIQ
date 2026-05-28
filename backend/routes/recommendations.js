/**
 * ==============================================================================
 * FICHIER : routes/recommendations.js
 * RÔLE    : Contient la logique applicative pour le module recommendations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/recommendationController');
const { protect } = require('../middleware/auth');
const { validatePersonalizedRecommendationsQuery } = require('../middleware/validators/recommendationValidator');
const rateLimit = require('express-rate-limit');

// Rate limit: 20 requêtes par minute par IP pour les recommandations publiques
const recommendationLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: {
    success: false,
    message: 'Trop de requêtes de recommandation. Réessayez dans une minute.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// POST /api/recommendations — Recommandations publiques (avec rate limit)
router.post('/', process.env.NODE_ENV === 'test' ? (req, res, next) => next() : recommendationLimiter, ctrl.recommendationsPublic);

// GET /api/recommendations/personalized — Recommandations personnalisées (auth requise)
router.get('/personalized', protect, validatePersonalizedRecommendationsQuery, ctrl.recommendationsPersonalized);

module.exports = router;
