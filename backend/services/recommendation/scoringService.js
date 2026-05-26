/**
 * ==============================================================================
 * FICHIER : services/recommendation/scoringService.js
 * RÔLE    : Service calculant le score d'adéquation des véhicules avec les besoins de mobilité de l'utilisateur
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const TYPE_VOYAGE_BONUS = {
  famille: {
    'suv': 0.20, 'utilitaire': 0.20, 'compacte': 0.15
  },
  business: {
    'luxe': 0.20, 'berline': 0.15
  },
  weekend: {
    'luxe': 0.20, 'berline': 0.12, 'suv': 0.08
  },
  tourisme: {
    'economique': 0.15, 'compacte': 0.12
  }
};

function getTypeVoyageBonus(typeVoyage, categorie) {
  const typeKey = String(typeVoyage || 'tourisme').toLowerCase();
  const catKey = String(categorie || '').toLowerCase();
  return TYPE_VOYAGE_BONUS[typeKey]?.[catKey] || 0;
}

function getBadges(score, features) {
  const badges = [];
  if (score > 0.85) badges.push('🤖 IA : Forte recommandation');
  if (features.budgetFit > 0.8) badges.push('💰 Meilleur rapport qualité/prix');
  if (features.isSurplus) badges.push('⚖️ Aide au rééquilibrage flotte');
  if (features.isFavorite) badges.push('🎯 Recommandé pour vous');
  return badges;
}

function getReasons(vehicule, features) {
  const reasons = [];
  if (vehicule.rating >= 4.5) reasons.push(`⭐ Note exceptionnelle (${vehicule.rating}/5)`);
  if (features.budgetFit > 0.7) reasons.push(`📉 ${Math.round(features.budgetFit * 100)}% sous votre budget`);
  if (features.distance !== null && features.distance < 5) {
    reasons.push(`📍 Agence à moins de 5 km (${features.distance} km)`);
  }
  return reasons;
}

// Étape 5 : Calculer le score (scoring IA)
function scoreVehicle(vehicule, filters, surplusAgencyIds = [], userPrefs = null) {
  let score = 0;
  const clamp01 = (value) => Math.min(1, Math.max(0, Number(value) || 0));

  // 1. Rating (30%)
  const ratingScore = clamp01(((vehicule.rating ?? 3) / 5));
  score += ratingScore * 0.30;

  // 2. Budget fit (25%)
  const budgetFilter = Number(filters.budget) || 100;
  const tarifJour = Math.max(0, Number(vehicule.tarifJour) || 0);
  const budgetFit = clamp01(tarifJour <= budgetFilter
    ? Math.max(0, 1 - (tarifJour / budgetFilter) * 0.5)
    : Math.max(0, 1 - ((tarifJour - budgetFilter) / budgetFilter)));
  score += budgetFit * 0.25;

  // 3. Proximité (15%)
  const distance = (vehicule._distanceKm !== undefined && vehicule._distanceKm !== null) ? vehicule._distanceKm : null;
  const proximity = clamp01(distance !== null ? 1 / (1 + distance / 10) : 0);
  score += proximity * 0.15;

  // 4. Disponibilité (10%)
  const isAvailable = vehicule.statut === 'disponible';
  score += (isAvailable ? 1 : 0) * 0.10;

  // 5. Surplus flotte (10%)
  const agenceId = String(vehicule.agence?._id || vehicule.agence);
  const isSurplus = surplusAgencyIds.includes(agenceId);
  score += (isSurplus ? 1 : 0) * 0.10;

  // 6. Fidélité (10%)
  const isFavorite = userPrefs?.preferredCategory && userPrefs.preferredCategory === vehicule.categorie;
  score += (isFavorite ? 1 : 0) * 0.10;

  // 7. Bonus état
  const etatBonus = Math.min(0.10, Math.max(0, { 'Excellent': 0.10, 'Très bon': 0.07 }[vehicule.État] || 0));
  score += etatBonus;

  // 8. Bonus type voyage
  const typeVoyageBonus = Math.min(0.20, Math.max(0, getTypeVoyageBonus(filters.typeVoyage, vehicule.categorie)));
  score += typeVoyageBonus;

  // Normalisation du score final entre 0 et 1 (divisé par le score maximal théorique de 1.30)
  score = Math.min(1, Math.max(0, score / 1.30));

  const features = { budgetFit, distance, isSurplus, isFavorite };

  return {
    score,
    scorePct: Math.round(score * 100),
    details: {
      rating: Math.round(ratingScore * 30),
      budgetFit: Math.round(budgetFit * 25),
      proximity: Math.round(proximity * 15),
      surplus: isSurplus ? 10 : 0,
      fidelity: isFavorite ? 10 : 0,
      etat: Math.round(etatBonus * 100),
      typeVoyageBonus: Math.round(typeVoyageBonus * 100)
    },
    badges: getBadges(score, features),
    reasons: getReasons(vehicule, features)
  };
}

module.exports = { scoreVehicle };
