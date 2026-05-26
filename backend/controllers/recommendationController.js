/**
 * ==============================================================================
 * FICHIER : controllers/recommendationController.js
 * RÔLE    : Contrôleur gérant les requêtes de recommandations de véhicules basées sur l'IA
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const { getRecommendations, getPersonalizedRecommendations } = require('../services/recommendation/recommendationFacade');
const logger = require('../config/logger');

/**
 * Recommandations publiques — accessible à tous (avec ou sans auth).
 * @route POST /api/recommendations
 */
exports.recommendationsPublic = async (req, res, next) => {
  try {
    const { ville, budget, dateDebut, dateFin, passagers, typeVoyage, categorie, page, userLat, userLng } = req.body;

    // Validation
    const errors = [];
    if (!ville || !String(ville).trim()) errors.push('ville est requis');
    if (budget !== undefined && budget !== null && Number(budget) <= 0) errors.push('budget doit être > 0');
    if (!dateDebut) errors.push('dateDebut est requis');
    if (!dateFin) errors.push('dateFin est requis');
    if (dateDebut && dateFin && new Date(dateFin) <= new Date(dateDebut)) {
      errors.push('dateFin doit être après dateDebut');
    }
    if (passagers && Number(passagers) < 1) errors.push('passagers doit être >= 1');
    if (page && Number(page) < 1) errors.push('page doit être >= 1');

    if (errors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation échouée',
        errors,
      });
    }

    const userId = req.user?._id || req.user?.id || null;

    const result = await getRecommendations(
      {
        ville: String(ville).trim(),
        budget: Number(budget),
        dateDebut,
        dateFin,
        passagers: passagers ? Number(passagers) : null,
        typeVoyage: typeVoyage || null,
        categorie: categorie || null,
        page: Number(page) || 1,
        userLat: userLat ? Number(userLat) : null,
        userLng: userLng ? Number(userLng) : null,
      },
      userId
    );

    res.json(result);
  } catch (err) {
    logger.error(`recommendationsPublic error: ${err.message}`, { stack: err.stack });
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
};

/**
 * Recommandations personnalisées — nécessite authentification JWT.
 * @route GET /api/recommendations/personalized
 */
exports.recommendationsPersonalized = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const { page, ville, dateDebut, dateFin, budget, passagers, categorie, userLat, userLng } = req.query;

    // Fournir des valeurs par défaut pour les dates si non fournies
    const now = new Date();
    const defaultDebut = new Date(now);
    defaultDebut.setDate(defaultDebut.getDate() + 1);
    const defaultFin = new Date(defaultDebut);
    defaultFin.setDate(defaultFin.getDate() + 3);

    const filters = {
      ville: ville || null,
      dateDebut: dateDebut || defaultDebut.toISOString().split('T')[0],
      dateFin: dateFin || defaultFin.toISOString().split('T')[0],
      budget: budget ? Number(budget) : null,
      passagers: passagers ? Number(passagers) : null,
      categorie: categorie || null,
      page: Number(page) || 1,
      userLat: userLat ? Number(userLat) : null,
      userLng: userLng ? Number(userLng) : null,
    };

    const result = await getPersonalizedRecommendations(userId, filters);
    res.json(result);
  } catch (err) {
    logger.error(`recommendationsPersonalized error: ${err.message}`, { stack: err.stack });
    if (err.status) {
      return res.status(err.status).json({ success: false, message: err.message });
    }
    next(err);
  }
};
