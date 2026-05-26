/**
 * ==============================================================================
 * FICHIER : services/recommendation/filterService.js
 * RÔLE    : Service filtrant la flotte disponible selon les contraintes géographiques et budgétaires
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Vehicule = require('../../models/Vehicule');
const Agence = require('../../models/Agence');
const Reservation = require('../../models/Reservation');
const VILLES_GPS_RAW = require('../../config/villesGps');

function normalise(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = (deg) => (deg * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const VILLES_GPS = Object.fromEntries(
  Object.entries(VILLES_GPS_RAW).map(([ville, coords]) => [normalise(ville), coords])
);

function getCoordsForVille(ville) {
  if (!ville) return null;
  return VILLES_GPS[normalise(ville)] || null;
}

async function fetchVehicles(agenceIds, budgetMax, categoriesPermises, excludedVehiculeIds) {
  const vehiculeQuery = {
    agence: { $in: agenceIds },
    statut: 'disponible',
  };

  if (budgetMax > 0) {
    vehiculeQuery.tarifJour = { $lte: budgetMax };
  }

  if (categoriesPermises && categoriesPermises.length > 0) {
    const regexCategories = categoriesPermises.map((cat) => new RegExp(`^${escapeRegex(cat)}$`, 'i'));
    vehiculeQuery.categorie = { $in: regexCategories };
  }

  if (excludedVehiculeIds && excludedVehiculeIds.length > 0) {
    vehiculeQuery._id = { $nin: excludedVehiculeIds };
  }

  return await Vehicule.find(vehiculeQuery)
    .populate('agence', 'nom ville coordonnees niveauFlux')
    .sort({ rating: -1, tarifJour: 1 })
    .lean();
}

async function filterVehicles(filters) {
  const { ville, budget, dateDebut, dateFin, passagers, categorie, categoryBoost, userLat, userLng } = filters;

  const dDebut = dateDebut ? new Date(dateDebut) : null;
  const dFin = dateFin ? new Date(dateFin) : null;
  const validDates = dDebut instanceof Date && !Number.isNaN(dDebut.getTime())
    && dFin instanceof Date && !Number.isNaN(dFin.getTime());

  const villeNorm = normalise(ville);
  const villeRegex = new RegExp(escapeRegex(villeNorm), 'i');
  let agences = await Agence.find({ ville: villeRegex }).select('_id ville coordonnees niveauFlux').lean();

  let meta = {};

  const clientCoords = (userLat !== undefined && userLat !== null && userLng !== undefined && userLng !== null)
    ? { lat: Number(userLat), lng: Number(userLng) }
    : getCoordsForVille(ville);

  if (agences.length === 0) {
    if (clientCoords) {
      const allAgences = await Agence.find().select('_id ville coordonnees niveauFlux').lean();
      agences = allAgences.filter((ag) => {
        const agCoords = ag.coordonnees?.lat && ag.coordonnees?.lng
          ? ag.coordonnees
          : getCoordsForVille(ag.ville);
        if (!agCoords) return false;
        const dist = haversineKm(clientCoords.lat, clientCoords.lng, agCoords.lat, agCoords.lng);
        ag._distanceKm = Math.round(dist);
        return dist <= 30;
      });
      if (agences.length > 0) {
        meta.note = 'Agences alternatives proposées (rayon 30 km)';
      }
    }
  }

  if (agences.length === 0) {
    return { vehicles: [], meta: { ...meta, note: 'Aucune agence trouvée pour cette ville' } };
  }

  const agenceIds = agences.map((a) => a._id);
  const agenceMap = new Map(agences.map((a) => [String(a._id), a]));

  let reservationsOverlap = [];
  if (validDates) {
    reservationsOverlap = await Reservation.find({
      statut: { $in: ['en_attente', 'confirmee', 'en_cours'] },
      dateDeb: { $lt: dFin },
      dateFin: { $gt: dDebut },
    }).select('vehicule').lean();
  } else {
    meta.validationNote = 'Dates de réservation invalides ou absentes ; le filtrage temporel n’est pas appliqué.';
  }

  const excludedVehiculeIds = [...new Set(reservationsOverlap.map((r) => String(r.vehicule)))];

  let categoriesPermises = null;
  if (categorie && normalise(categorie) !== 'toutes') {
    categoriesPermises = [categorie];
  }

  const originalBudgetMax = Number(budget) || 0;
  let budgetMax = originalBudgetMax;
  
  // Étape 3 : Filtrer les véhicules
  let resultats = await fetchVehicles(agenceIds, budgetMax, categoriesPermises, excludedVehiculeIds);

  // Étape 4 : Tolérance budget intelligente (Fallback IA)
  // Si pas assez de résultats, l'IA augmente intelligemment le budget
  if (resultats.length < 5 && budgetMax > 0) {
    let tolerance = 0;
    if (budgetMax < 50) tolerance = budgetMax * 0.40;      // +40%
    else if (budgetMax < 80) tolerance = budgetMax * 0.25; // +25%
    else if (budgetMax < 150) tolerance = budgetMax * 0.15;// +15%
    else if (budgetMax < 300) tolerance = budgetMax * 0.10; // +10%
    else if (budgetMax < 600) tolerance = budgetMax * 0.08; // +8%
    else tolerance = budgetMax * 0.06;                     // +6%

    tolerance = Math.max(10, Math.round(tolerance));
    budgetMax = budgetMax + tolerance;
    meta.fallbackBudgetUsed = true;
    meta.toleranceAdded = tolerance;
    meta.originalBudget = originalBudgetMax;
    meta.expandedBudget = budgetMax;
    
    // Relancer la recherche
    resultats = await fetchVehicles(agenceIds, budgetMax, categoriesPermises, excludedVehiculeIds);
  }

  // Filtrer par nombre de places (post-fetch pour éviter complexité regex + gte)
  if (passagers && Number(passagers) > 1) {
    resultats = resultats.filter(v => v.nombrePlaces >= Number(passagers));
  }

  resultats.forEach((v) => {
    const ag = agenceMap.get(String(v.agence?._id || v.agence));
    const agCoords = v.agence?.coordonnees?.lat && v.agence?.coordonnees?.lng
      ? v.agence.coordonnees
      : getCoordsForVille(v.agence?.ville);
    if (clientCoords && agCoords) {
      v._distanceKm = Math.round(haversineKm(clientCoords.lat, clientCoords.lng, agCoords.lat, agCoords.lng));
    } else {
      v._distanceKm = (ag && typeof ag._distanceKm === 'number') ? ag._distanceKm : null;
    }
    v._niveauFlux = v.agence?.niveauFlux || ag?.niveauFlux || 'equilibre';
    v._outOfBudget = originalBudgetMax > 0 && Number(v.tarifJour) > originalBudgetMax;
  });

  return { vehicles: resultats, meta };
}

module.exports = {
  filterVehicles,
  haversineKm,
  getCoordsForVille,
  normalise,
};
