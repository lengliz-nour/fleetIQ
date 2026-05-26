/**
 * ==============================================================================
 * FICHIER : config/fleetConfig.js
 * RÔLE    : Définit les paramètres de configuration globale de la flotte FleetIQ (seuils de rééquilibrage, etc.)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

module.exports = {
  // Seuils pour le Rule Engine
  thresholds: {
    // Une agence est en surplus dès 1 véhicule au-dessus de la demande estimée.
    SURPLUS_MIN: 1,
    MANQUE_MAX: -1,
    CRITICAL_MANQUE: -5
  },
  // Calcul des coûts de relocation
  costs: {
    RELOCATION_KM_PRICE: 0.35, // DT par km
    CLIENT_REBALANCE_DISCOUNT: 20 // % de réduction
  },
  // Poids pour le scoring rules-based
  scoring: {
    WEIGHT_RATING: 5.0,
    WEIGHT_BUDGET: 12.0,
    WEIGHT_DISTANCE: 8.0,
    WEIGHT_AVAILABILITY: 6.0,
    WEIGHT_TYPE_MATCH: 10.0,
    WEIGHT_PERSONALIZATION: 4.0,
    WEIGHT_CONSUMPTION: 4.0,
    BONUS_SURPLUS_AGENCY: 5.0,
    WEIGHT_PRICE_PENALTY: 0.02
  },
  // Paramètres de planification
  scheduling: {
    ANALYSE_INTERVAL_HOURS: 6,
    EXPIRATION_SUGGESTION_HOURS: 48
  }
};
