/**
 * ==============================================================================
 * FICHIER : services/recommendation/recommendationFacade.js
 * RÔLE    : Façade unifiée orchestrant le moteur de recommandation IA hybride (Règles + Profils)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const { filterVehicles } = require('./filterService');
const { scoreVehicle } = require('./scoringService');
const { applyContextRules } = require('./contextService');
const { getUserPreferences } = require('./personalizationService');
const FleetBalanceService = require('../fleetBalanceService');
const RecommendationLog = require('../../models/RecommendationLog');
const logger = require('../../config/logger');

const LIMIT = 12;

let surplusCache = { data: [], timestamp: 0 };
const SURPLUS_CACHE_TTL = 5 * 60 * 1000; // 5 minutes

async function getSurplusAgencyIds() {
  const now = Date.now();
  if (surplusCache.data.length > 0 && now - surplusCache.timestamp < SURPLUS_CACHE_TTL) {
    return surplusCache.data;
  }
  try {
    const flux = await FleetBalanceService.analyseParAgences();
    const ids = flux
      .filter((row) => row.niveau === 'surplus')
      .map((row) => String(row.agence));
    surplusCache = ids.length > 0
      ? { data: ids, timestamp: now }
      : { data: [], timestamp: 0 };
    return ids;
  } catch (err) {
    logger.warn(`getSurplusAgencyIds failed: ${err.message}`);
    return surplusCache.data;
  }
}

async function getRecommendations(filters, userId = null) {
  const page = Math.max(1, Number(filters.page) || 1);
  const offset = (page - 1) * LIMIT;

  // Étape 1 : Nettoyer la requête utilisateur
  const cleanedFilters = {
    ville: filters.ville?.trim(),
    budget: Number(filters.budget) || 0,
    dateDebut: filters.dateDebut,
    dateFin: filters.dateFin,
    passagers: Number(filters.passagers) || 1,
    typeVoyage: filters.typeVoyage || 'tourisme',
    categorie: filters.categorie?.trim(),
    userLat: (filters.userLat !== undefined && filters.userLat !== null) ? Number(filters.userLat) : null,
    userLng: (filters.userLng !== undefined && filters.userLng !== null) ? Number(filters.userLng) : null,
  };

  // Étape 2 : Appliquer les règles de contexte
  const context = applyContextRules(cleanedFilters);
  const enrichedFilters = {
    ...cleanedFilters,
    categoryBoost: context.categoryBoost,
    comfortBoost: context.comfortBoost,
  };

  // Étape 3 & 4 : Filtrer les véhicules + Tolérance budget intelligente
  let { vehicles: rawVehicles, meta: filterMeta } = await filterVehicles(enrichedFilters);

  // Personnalisation si utilisateur connecté
  let userPrefs = null;
  if (userId) {
    userPrefs = await getUserPreferences(userId);
  }

  // Récupérer les agences en surplus pour les bonus (cache 30s)
  const surplusAgencyIds = await getSurplusAgencyIds();

  // Étape 5 & 6 & 8 : Calculer le score + Bonus + Badges/Raisons
  const scored = rawVehicles.map((vehicle) => {
    const scoring = scoreVehicle(vehicle, enrichedFilters, surplusAgencyIds, userPrefs);
    return {
      ...vehicle,
      _scoring: scoring,
    };
  });

  // Étape 7 : Trier par score décroissant et Pagination
  scored.sort((a, b) => b._scoring.score - a._scoring.score);

  const total = scored.length;
  const totalPages = Math.ceil(total / LIMIT);
  const paginated = scored.slice(offset, offset + LIMIT);

  const vehicles = paginated.map((v) => {
    const { _scoring, _distanceKm, _niveauFlux, _outOfBudget, ...vehicleData } = v;
    return {
      ...vehicleData,
      distanceKm: _distanceKm,
      outOfBudget: Boolean(_outOfBudget),
      scorePct: _scoring.scorePct,
      scoreDetails: _scoring.details,
      badges: _scoring.badges,
      reasons: _scoring.reasons,
    };
  });

  // Log pour analyse future (Fire-and-Forget)
  logRecommendations(vehicles, userId, cleanedFilters).catch((err) => {
    logger.warn(`RecommendationLog write failed: ${err.message}`);
  });

  return {
    success: true,
    data: {
      vehicles,
      total,
      page,
    },
    meta: {
      filters: cleanedFilters,
      context: {
        categoryBoost: context.categoryBoost,
        comfortBoost: context.comfortBoost,
      },
      userPrefs: userPrefs ? {
        preferredCategory: userPrefs.preferredCategory,
        avgBudget: userPrefs.avgBudget,
        hasHistory: Boolean(userPrefs.hasHistory),
        historyCount: Number(userPrefs.historyCount || 0),
      } : null,
      surplusAgencies: surplusAgencyIds.length,
      pagination: { page, limit: LIMIT, totalPages },
      ...filterMeta,
      generatedAt: new Date(),
    },
  };
}

async function getPersonalizedRecommendations(userId, filters = {}) {
  const userPrefs = await getUserPreferences(userId);

  const enriched = { ...filters };
  if (!enriched.budget && userPrefs.avgBudget) {
    enriched.budget = Math.round(userPrefs.avgBudget * 1.3);
  } else if (!enriched.budget) {
    delete enriched.budget;
  }

  if (!enriched.ville && Array.isArray(userPrefs.frequentCities) && userPrefs.frequentCities.length > 0) {
    enriched.ville = userPrefs.frequentCities[0];
  }

  return getRecommendations(enriched, userId);
}

async function logRecommendations(vehicles, userId, filters) {
  if (!vehicles.length) return;

  const logs = vehicles.slice(0, 5).reduce((acc, v) => {
    const agenceCandidate = v.agence?._id || v.agence || v.agenceId;
    const agenceId = agenceCandidate ? String(agenceCandidate) : null;
    if (!agenceId) return acc;

    acc.push({
      userId: userId || null,
      vehicleId: v._id,
      agenceId,
      score: (v.scorePct || 0) / 100,
      scorePct: v.scorePct || 0,
      badges: v.badges || [],
      filters: {
        ville: filters.ville,
        budget: filters.budget,
        typeVoyage: filters.typeVoyage,
      },
    });
    return acc;
  }, []);

  if (!logs.length) return;
  await RecommendationLog.insertMany(logs, { ordered: false });
}

module.exports = { getRecommendations, getPersonalizedRecommendations };
