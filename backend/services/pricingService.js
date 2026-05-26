/**
 * ==============================================================================
 * FICHIER : services/pricingService.js
 * RÔLE    : Service calculant les tarifs dynamiques en fonction de la demande, du One-Way et des promotions
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

// PricingService – Gestion des aspects tarifaires et logiques liées à la flotte
// ---------------------------------------------------------------
// Ce service fournit des utilitaires de calcul de prix et d'analyse
// (saison, délai de réservation, niveau de demande, remise de
// rebalancement). Il n'est pas responsable de la tarification
// dynamique du véhicule – cela se fait ailleurs dans le projet.

const fleetConfig = require('../config/fleetConfig');

/**
 * Classe utilitaire contenant uniquement des méthodes statiques.
 * Toutes les méthodes renvoient des valeurs primitives et ne modifient
 * aucune donnée persistante.
 */
class PricingService {
  /**
   * Retourne la saison calendaire actuelle.
   *
   * @returns {string} Saison actuelle – « ete », « hiver », « vacances » ou « normal ».
   */
  static getCurrentSaison() {
    const month = new Date().getMonth();
    if ([6, 11].includes(month)) return 'vacances';
    if ([5, 7, 8].includes(month)) return 'ete';
    if ([0, 1].includes(month)) return 'hiver';
    return 'normal';
  }

  /**
   * Calcule le nombre de jours entre la date actuelle et la date de début prévue.
   *
   * @param {Date|string} dateDebut - Date de début prévue de la location.
   * @returns {number|null} Nombre de jours (0 si la date est passée) ou null si aucune date fournie.
   */
  static getDelaiReservation(dateDebut) {
    if (!dateDebut) return null;
    const msParJour = 24 * 60 * 60 * 1000;
    return Math.max(0, Math.floor((new Date(dateDebut) - Date.now()) / msParJour));
  }

  /**
   * Évalue le niveau de demande d'un véhicule selon le nombre de réservations.
   *
   * @param {number} reservationsCount - Nombre total de réservations du véhicule.
   * @returns {string} Niveau de demande : « elevee », « moyenne » ou « faible ».
   */
  static getDemandLevel(reservationsCount) {
    if (reservationsCount >= 8) return 'elevee';
    if (reservationsCount >= 4) return 'moyenne';
    return 'faible';
  }

  static calculateReservationPrice(baseDailyRate, days, options = {}) {
    const nombreJours = Math.max(Number(days) || 1, 1);
    const tarifJournalier = Math.max(1, Math.round(Number(baseDailyRate) || 0));
    const prixBase = tarifJournalier * nombreJours;
    const fraisOneWay = Number(options.fraisOneWay) || 0;

    return {
      prixBase,
      prixTotal: prixBase + fraisOneWay,
      fraisOneWay,
      nombreJours,
      tarifJournalier,
    };
  }

  /**
   * Applique une remise lorsqu'un véhicule est utilisé pour le rebalancement de la flotte.
   *
   * @param {number} basePrice - Prix journalier de base du véhicule.
   * @param {boolean} isRebalanceVehicle - Indique si le véhicule participe au rebalancement.
   * @returns {number} Prix après application de la remise (arrondi à l'entier le plus proche).
   */
  static applyRebalanceDiscount(basePrice, isRebalanceVehicle) {
    if (!isRebalanceVehicle) return basePrice;
    const discount = fleetConfig.costs.CLIENT_REBALANCE_DISCOUNT / 100;
    return Math.round(basePrice * (1 - discount));
  }
}

module.exports = PricingService;
