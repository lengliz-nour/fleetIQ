/**
 * ==============================================================================
 * FICHIER : services/recommendation/personalizationService.js
 * RÔLE    : Service adaptant les scores selon les préférences et l'historique du client connecté
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Reservation = require('../../models/Reservation');
const logger = require('../../config/logger');

/**
 * Service de personnalisation basé sur l'historique de réservation.
 * Analyse les 20 dernières réservations terminées pour déduire les préférences.
 * Ne throw jamais d'erreur — retourne toujours des valeurs par défaut.
 */

const DEFAULT_PREFS = {
  preferredCategory: null,
  avgBudget: null,
  frequentCities: [],
  hasHistory: false,
  historyCount: 0,
};

/**
 * Récupère les préférences d'un utilisateur à partir de son historique.
 *
 * @param {string} userId - ID de l'utilisateur
 * @returns {Promise<{preferredCategory: string|null, avgBudget: number|null, frequentCities: string[]}>}
 */
async function getUserPreferences(userId) {
  if (!userId) return { ...DEFAULT_PREFS };

  try {
    const reservations = await Reservation.find({
      client: userId,
      statut: { $in: ['terminee', 'en_cours', 'confirmee'] },
    })
      .sort({ createdAt: -1 })
      .limit(20)
      .populate('vehicule', 'categorie tarifJour')
      .populate('agenceDepart', 'ville')
      .lean();

    if (!reservations.length) return { ...DEFAULT_PREFS };

    // --- Catégorie la plus réservée ---
    const categoryCount = {};
    let budgetSum = 0;
    let budgetCount = 0;
    const cityCount = {};

    for (const res of reservations) {
      const cat = res.vehicule?.categorie;
      if (cat) {
        categoryCount[cat] = (categoryCount[cat] || 0) + 1;
      }

      const tarif = res.vehicule?.tarifJour;
      if (tarif && tarif > 0) {
        budgetSum += tarif;
        budgetCount++;
      }

      const ville = res.agenceDepart?.ville;
      if (ville) {
        cityCount[ville] = (cityCount[ville] || 0) + 1;
      }
    }

    // Catégorie préférée = la plus fréquente
    let preferredCategory = null;
    let maxCatCount = 0;
    for (const [cat, count] of Object.entries(categoryCount)) {
      if (count > maxCatCount) {
        maxCatCount = count;
        preferredCategory = cat;
      }
    }

    // Budget moyen
    const avgBudget = budgetCount > 0 ? Math.round(budgetSum / budgetCount) : null;

    // Villes fréquentes (top 3)
    const frequentCities = Object.entries(cityCount)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([ville]) => ville);

    return {
      preferredCategory,
      avgBudget,
      frequentCities,
      hasHistory: true,
      historyCount: reservations.length,
    };
  } catch (err) {
    logger.warn(`getUserPreferences failed for ${userId}: ${err.message}`);
    return { ...DEFAULT_PREFS };
  }
}

module.exports = { getUserPreferences };
