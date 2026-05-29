/**
 * ==============================================================================
 * FICHIER : controllers/statsController.js
 * RÔLE    : Contrôleur compilant les indicateurs clés (KPI) et graphiques analytiques pour le Dashboard
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Vehicule = require('../models/Vehicule');
const Utilisateur = require('../models/Utilisateur');
const Agence = require('../models/Agence');
const Incident = require('../models/Incident');
const Paiement = require('../models/Paiement');
const { SmartRelocation } = require('../models/SmartRelocation');
const PricingService = require('../services/pricingService');
const FleetBalanceService = require('../services/fleetBalanceService');
const logger = require('../config/logger');

// Cache simple pour améliorer les performances
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

function getCached(key) {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
}

function clearCache() {
  cache.clear();
}

/**
 * Récupère les données principales du tableau de bord (KPIs, revenus, alertes de disponibilité).
 * Filtre les données selon l'agence de l'admin, ou renvoie tout pour le superadmin.
 * Utilise un système de cache simple pour optimiser les performances.
 * 
 * @route GET /api/stats/dashboard
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données du tableau de bord (KPIs, alertes, graphiques)
 */
exports.getDashboard = async (req, res, next) => {
  try {
    const cacheKey = `dashboard_${req.user.role}_${req.user.agence?._id || req.user.agence}`;
    const cachedData = getCached(cacheKey);

    if (cachedData) {
      return res.json({ success: true, data: cachedData, fromCache: true });
    }

    const isAdmin = req.user.role === 'admin';
    const agenceId = isAdmin ? (req.user.agence?._id || req.user.agence) : null;
    const vehiculeFilter = agenceId ? { agence: agenceId } : {};
    const reservationFilter = agenceId
      ? { $or: [{ agenceDepart: agenceId }, { agenceRetour: agenceId }] }
      : {};

    const [
      totalVehicules,
      vehiculesDispos,
      totalReservations,
      reservationsActives,
      totalClients,
      totalAgences,
      incidentsOuverts,
      revenus
    ] = await Promise.all([
      Vehicule.countDocuments(vehiculeFilter),
      Vehicule.countDocuments({ ...vehiculeFilter, statut: 'disponible' }),
      Reservation.countDocuments(reservationFilter),
      Reservation.countDocuments({ ...reservationFilter, statut: { $in: ['confirmee', 'en_cours'] } }),
      Utilisateur.countDocuments({ role: 'client' }),
      agenceId ? Promise.resolve(1) : Agence.countDocuments(),
      Incident.countDocuments({ statut: { $in: ['declare', 'en_cours'] } }),
      Paiement.aggregate([
        { $match: { statut: { $in: ['paye', 'confirme'] } } },
        { $group: { _id: null, total: { $sum: '$montant' } } }
      ])
    ]);

    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

    const revenusParMois = await Paiement.aggregate([
      { $match: { statut: { $in: ['paye', 'confirme'] }, createdAt: { $gte: sixMonthsAgo } } },
      {
        $group: {
          _id: { mois: { $month: '$createdAt' }, annee: { $year: '$createdAt' } },
          total: { $sum: '$montant' },
          count: { $sum: 1 }
        }
      },
      { $sort: { '_id.annee': 1, '_id.mois': 1 } }
    ]);

    const topVehicules = await Reservation.aggregate([
      { $group: { _id: '$vehicule', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
      { $lookup: { from: 'vehicules', localField: '_id', foreignField: '_id', as: 'vehicule' } },
      { $unwind: '$vehicule' },
      { $project: { count: 1, 'vehicule.marque': 1, 'vehicule.modele': 1, 'vehicule.immatriculation': 1 } }
    ]);

    const reservationsParVille = await Reservation.aggregate([
      { $lookup: { from: 'agences', localField: 'agenceDepart', foreignField: '_id', as: 'agence' } },
      { $unwind: '$agence' },
      { $group: { _id: '$agence.ville', count: { $sum: 1 } } },
      { $sort: { count: -1 } }
    ]);

    const vehiculesParVilleActuelle = await Vehicule.aggregate([
      {
        $group: {
          _id: '$villeActuelle',
          count: { $sum: 1 },
          dispos: { $sum: { $cond: [{ $eq: ['$statut', 'disponible'] }, 1, 0] } }
        }
      },
      { $sort: { count: -1 } }
    ]);

    const SEUIL_MINIMUM = require('../config/fleetConfig').thresholds.MANQUE_MAX * -1;
    const villesEnManque = vehiculesParVilleActuelle.filter(v => v._id && v.dispos < SEUIL_MINIMUM);
    const alertes = [];

    for (const ville of villesEnManque) {
      alertes.push({
        type: 'STOCK_CRITIQUE',
        niveau: ville.dispos === 0 ? 'danger' : 'warning',
        ville: ville._id,
        message: ville.dispos === 0
          ? `${ville._id} — Aucun véhicule disponible ! One Way vers cette ville bloqué.`
          : `${ville._id} — Seulement ${ville.dispos} véhicule(s) disponible(s). One Way risque d'être refusé.`,
        vehiculesDispos: ville.dispos,
        seuilMinimum: SEUIL_MINIMUM,
        action: 'Suggérer une relocation depuis une ville en surplus'
      });
    }

    if (incidentsOuverts >= 5) {
      alertes.push({
        type: 'INCIDENTS_CRITIQUES',
        niveau: 'danger',
        message: `${incidentsOuverts} incident(s) non traité(s) — intervention urgente requise`,
        count: incidentsOuverts,
        action: 'Traiter les incidents dans la section Incidents'
      });
    }

    const tauxDispo = totalVehicules > 0
      ? Math.round((vehiculesDispos / totalVehicules) * 100)
      : 0;

    if (tauxDispo < 30) {
      alertes.push({
        type: 'DISPONIBILITE_FAIBLE',
        niveau: tauxDispo < 15 ? 'danger' : 'warning',
        message: `Taux de disponibilité flotte: ${tauxDispo}% — flotte fortement sollicitée`,
        tauxDispo,
        action: 'Vérifier les retours prévus et accélérer la maintenance'
      });
    }

    const kpis = {
      totalVehicules,
      vehiculesDispos,
      totalReservations,
      reservationsActives,
      totalClients,
      totalAgences,
      incidentsOuverts,
      revenuTotal: revenus[0]?.total || 0
    };

    const responseData = {
      kpis: { ...kpis, vehiculesIndispos: kpis.totalVehicules - kpis.vehiculesDispos },
      revenusParMois,
      topVehicules,
      reservationsParVille,
      fleetPosition: {
        vehiculesParVilleActuelle,
        villesEnManque,
        alerteManque: villesEnManque.length > 0
      },
      alertes,
      resumeAlertes: {
        total: alertes.length,
        critiques: alertes.filter(a => a.niveau === 'danger').length,
        warnings: alertes.filter(a => a.niveau === 'warning').length
      }
    };

    setCache(cacheKey, responseData);

    res.json({
      success: true,
      data: responseData
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Récupère les statistiques avancées pour le tableau de bord IA.
 * Fournit les recommandations, le taux d'occupation global et les statistiques de relocation.
 * 
 * @route GET /api/stats/ai-dashboard
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données IA (relocation, occupation, IA suggestions)
 */
exports.getAIDashboard = async (req, res) => {
  try {
    const cacheKey = 'ai_dashboard';
    const cachedData = getCached(cacheKey);

    if (cachedData) {
      return res.json({ success: true, data: cachedData, fromCache: true });
    }

    const [
      vehiculesAvecScore,
      agencesRaw,
      totalVehicules,
      reservationsActivesGlobal,
      vehicleStatsByAgency,
      activeReservationsByAgency,
      fleetFlux
    ] = await Promise.all([
      Vehicule.find({ statut: 'disponible' })
        .select('marque modele tarifJour categorie rating agence')
        .sort({ rating: -1, tarifJour: 1 })
        .limit(10)
        .populate('agence', 'nom')
        .lean(),

      Agence.find()
        .select('nom ville telephone')
        .lean(),

      Vehicule.countDocuments(),

      Reservation.countDocuments({ statut: { $in: ['confirmee', 'en_cours'] } }),

      Vehicule.aggregate([
        {
          $group: {
            _id: '$agence',
            nbVehicules: { $sum: 1 },
            vehiculesDisponibles: {
              $sum: { $cond: [{ $eq: ['$statut', 'disponible'] }, 1, 0] }
            }
          }
        }
      ]),

      Reservation.aggregate([
        { $match: { statut: { $in: ['confirmee', 'en_cours'] } } },
        { $project: { agences: { $setUnion: [['$agenceDepart'], ['$agenceRetour']] } } },
        { $unwind: '$agences' },
        { $group: { _id: '$agences', count: { $sum: 1 } } }
      ]),

      FleetBalanceService.analyseParAgences()
    ]);

    // Traiter les agences avec leurs stats (optimisé)
    const vehicleStatsMap = new Map(vehicleStatsByAgency.map((row) => [String(row._id), row]));
    const activeReservationsMap = new Map(activeReservationsByAgency.map((row) => [String(row._id), row.count]));
    const fleetFluxMap = new Map(fleetFlux.map((row) => [String(row.agence), row]));

    const agences = agencesRaw.map((agence) => {
      const id = String(agence._id);
      const vehicleStats = vehicleStatsMap.get(id) || {};
      const flux = fleetFluxMap.get(id) || {};
      const nbVehicules = vehicleStats.nbVehicules || 0;
      const reservationsActives = activeReservationsMap.get(id) || 0;
      const tauxOccupation = nbVehicules > 0
        ? Math.round((reservationsActives / nbVehicules) * 100)
        : 0;

      return {
        ...agence,
        nbVehicules,
        vehiculesDisponibles: vehicleStats.vehiculesDisponibles || 0,
        reservationsActives,
        tauxOccupation,
        niveau: flux.niveau || 'equilibre',
        surplus: flux.surplus || 0,
        besoin: flux.besoin || 0,
        demandeEstimee: flux.demandeEstimee || 0,
      };
    });

    // 5. Relocation stats - Version sécurisée
    let relocationStats = [];
    try {
      if (SmartRelocation && typeof SmartRelocation.aggregate === 'function') {
        relocationStats = await SmartRelocation.aggregate([
          { $group: { _id: '$statut', count: { $sum: 1 } } }
        ]);
      } else if (SmartRelocation && typeof SmartRelocation.find === 'function') {
        const allRelocations = await SmartRelocation.find().lean();
        const statsMap = new Map();
        allRelocations.forEach(rel => {
          statsMap.set(rel.statut, (statsMap.get(rel.statut) || 0) + 1);
        });
        relocationStats = Array.from(statsMap.entries()).map(([_id, count]) => ({ _id, count }));
      } else {
        const collection = mongoose.connection.collection('smartrelocations');
        if (collection) {
          relocationStats = await collection.aggregate([
            { $group: { _id: '$statut', count: { $sum: 1 } } }
          ]).toArray();
        }
      }
    } catch (err) {
      logger.warn(`Could not fetch relocation stats: ${err.message}`);
      relocationStats = [];
    }

    // Calculs finaux
    const tauxOccupation = totalVehicules > 0
      ? Math.round((reservationsActivesGlobal / totalVehicules) * 100)
      : 0;

    const currentSaison = PricingService.getCurrentSaison();
    const saisonDescriptions = {
      ete: 'Haute saison estivale — demande maximale',
      vacances: 'Période de vacances scolaires — forte demande',
      hiver: 'Basse saison — tarifs réduits',
      normal: 'Période normale — tarifs standards'
    };

    const agencesCritiques = fleetFlux.filter((row) => row.niveau === 'manque');
    const agencesSurplus = fleetFlux.filter((row) => row.niveau === 'surplus');
    const vehiculesDisponiblesDashboard = vehicleStatsByAgency
      .reduce((sum, row) => sum + (row.vehiculesDisponibles || 0), 0);
    const disponibiliteFlotte = totalVehicules > 0
      ? Math.round((vehiculesDisponiblesDashboard / totalVehicules) * 100)
      : 0;

    const responseData = {
      contexteActuel: {
        saison: currentSaison,
        description: saisonDescriptions[currentSaison]
      },
      topRecommandations: vehiculesAvecScore,
      relocationStats,
      agences,
      agencesCritiques,
      agencesSurplus,
      disponibiliteFlotte,
      impactRebalancing: {
        agencesCritiques: agencesCritiques.length,
        agencesSurplus: agencesSurplus.length,
        suggestionsOuvertes: relocationStats
          .filter((row) => ['suggere', 'approuve', 'en_cours'].includes(row._id))
          .reduce((sum, row) => sum + row.count, 0),
      },
      totalVehicules,
      reservationsActives: reservationsActivesGlobal,
      tauxOccupation,
      algorithmeExplication: {
        tarification:
          'Les reservations utilisent le tarifJour catalogue du vehicule, avec frais one-way si applicable.',
        recommandation: {
          formule: 'Rules-based score = rating + budget + distance + disponibilite + contexte + fidelite + consommation + bonus surplus.',
          bonus: {
            dansLeBudget: '+ scoring si catalogue ≤ budget utilisateur',
            categorieOuVoyage: '+ si type de voyage / catégorie alignés',
            historiqueClients: '+ signal collaboratif (réservations passées)'
          }
        }
      }
    };

    // Mettre en cache
    setCache(cacheKey, responseData);

    res.json({
      success: true,
      data: responseData
    });
  } catch (err) {
    logger.error(`getAIDashboard error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

/**
 * Récupère les statistiques détaillées d'un client spécifique.
 * Inclut l'historique de ses réservations et le montant total dépensé.
 * 
 * @route GET /api/stats/client/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Statistiques et historique du client
 */
exports.getClientStats = async (req, res) => {
  try {
    const clientId = req.params.id;
    const reservations = await Reservation.find({ client: clientId })
      .populate('vehicule', 'marque modele categorie')
      .populate('agenceDepart agenceRetour', 'nom ville')
      .lean();

    const montantTotal = reservations.reduce((sum, r) => sum + (r.prixTotal || 0), 0);
    const client = await Utilisateur.findById(clientId).select('-motDePasse').lean();

    res.json({
      success: true,
      data: { client, totalReservations: reservations.length, montantTotal, reservations }
    });
  } catch (err) {
    logger.error(`getClientStats error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Moteur de décision pour la gestion de la flotte.
 * Analyse les flux et suggère des actions (relocation, maintien) selon l'équilibre et la saison.
 * 
 * @route GET /api/stats/decision-engine
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Décisions de relocation suggérées
 */
exports.getDecisionEngine = async (req, res) => {
  try {
    const RelocationService = require('../services/relocationService');

    const flux = await RelocationService.analyserFlux();
    const saison = PricingService.getCurrentSaison();

    const decisions = flux.map(agence => {
      const { surplus, besoin, vehiculesDisponibles, demandeEstimee, ville, nomAgence, niveau } = agence;

      const urgenceManque = niveau === 'manque' ? Math.abs(surplus) * 15 : 0;
      const urgenceSurplus = niveau === 'surplus' ? surplus * 8 : 0;
      const scoreRelocation = urgenceManque + urgenceSurplus;

      const tauxOccupation = vehiculesDisponibles > 0
        ? demandeEstimee / vehiculesDisponibles
        : 0;
      const saisonBonus = { ete: 20, vacances: 15, hiver: -5, normal: 0 }[saison] || 0;
      const scoreOccupation = Math.round((tauxOccupation > 2 ? Math.min(tauxOccupation / 2, 2) : tauxOccupation) * 40 + saisonBonus);

      let decision;
      let raison;
      let impact;
      let priorite;

      if (niveau !== 'equilibre') {
        decision = 'relocation';
        priorite = scoreRelocation > 60 ? 'critique' : scoreRelocation > 30 ? 'haute' : 'normale';
        if (niveau === 'manque') {
          raison = `Manque d'environ ${Math.abs(surplus)} véhicule(s) — envisager un transfert depuis une agence en surplus.`;
          impact = `Rééquilibre prévu jusqu'à ${Math.abs(surplus)} unité(s) disponibles après relocation.`;
        } else {
          raison = `Surplus de ${surplus} véhicule(s) — envisager redistribution vers une agence en manque.`;
          impact = "Réduit l'immobilisation locale et aide les agences déficitaires.";
        }
      } else {
        decision = 'aucune';
        priorite = 'basse';
        raison =
          `Équilibre stock/demande satisfaisant (tension occupation indicative : ${scoreOccupation}).`;
        impact = 'Aucune action de relocation forcée sous les seuils métier.';
      }

      const besoinVal = typeof besoin === 'number' ? besoin : demandeEstimee - vehiculesDisponibles;

      return {
        agence: agence.agence,
        ville,
        nom: nomAgence,
        niveau,
        vehiculesDisponibles,
        demandeEstimee,
        besoin: besoinVal,
        surplus,
        scores: { relocation: Math.round(scoreRelocation), occupationIndicatif: scoreOccupation },
        decision,
        priorite,
        raison,
        impact,
        saison
      };
    });

    const ordre = { critique: 0, haute: 1, normale: 2, basse: 3 };
    decisions.sort((a, b) => (ordre[a.priorite] || 3) - (ordre[b.priorite] || 3));

    res.json({ success: true, data: decisions, saison, generatedAt: new Date() });
  } catch (err) {
    logger.error(`getDecisionEngine error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

/**
 * Simule l'impact d'un transfert de véhicules sur l'équilibre des agences.
 * Utile pour anticiper le taux de satisfaction de la demande après relocation.
 * 
 * @route POST /api/stats/simulate-demand
 * @param {Object} req - Objet de la requête Express (body: { ville, nbVehiculesTransferes })
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Résultats de la simulation
 */
exports.simulateDemand = async (req, res) => {
  try {
    const RelocationService = require('../services/relocationService');

    const { ville, nbVehiculesTransferes = 5 } = req.body;
    const flux = await RelocationService.analyserFlux();
    const saison = PricingService.getCurrentSaison();

    const agencesCible = ville
      ? flux.filter(a => a.ville === ville)
      : flux.filter(a => a.niveau === 'manque');

    const simulation = agencesCible.map(agence => {
      const avantStock = agence.vehiculesDisponibles;
      const apresStock = Math.min(avantStock + nbVehiculesTransferes, agence.vehiculesDisponibles + 20);
      const demande = agence.demandeEstimee;

      const satAvant = avantStock >= demande ? 100 : Math.round((avantStock / demande) * 100);
      const satApres = apresStock >= demande ? 100 : Math.round((apresStock / demande) * 100);

      const vehiculesSupplementaires = apresStock - avantStock;
      const tarifMoyen = 100;
      const gainRevenu = vehiculesSupplementaires * tarifMoyen;

      return {
        ville: agence.ville,
        nom: agence.nomAgence,
        niveau: agence.niveau,
        avant: {
          stock: avantStock,
          demande,
          satisfaction: satAvant,
          surplus: agence.surplus
        },
        apres: {
          stock: apresStock,
          demande,
          satisfaction: satApres,
          surplus: apresStock - demande
        },
        delta: {
          stock: apresStock - avantStock,
          satisfaction: satApres - satAvant,
          gainRevenu
        },
        tarificationCatalogueActive: true,
        note:
          'La simulation modifie stock, demande rendue et revenus indicatifs; les reservations reelles utilisent le tarif catalogue a la creation.',
        vehiculesTransferes: nbVehiculesTransferes
      };
    });

    res.json({ success: true, data: simulation, saison, nbVehiculesTransferes });
  } catch (err) {
    logger.error(`simulateDemand error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

/**
 * Récupère les données graphiques de l'évolution de la demande sur les 7 derniers jours.
 * 
 * @route GET /api/stats/demand-graph
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données pour affichage du graphe
 */
exports.getDemandGraph = async (req, res) => {
  try {
    const RelocationService = require('../services/relocationService');

    const flux = await RelocationService.analyserFlux();
    const saison = PricingService.getCurrentSaison();

    const parVille = flux.map(a => ({
      ville: a.ville,
      nom: a.nomAgence,
      stock: a.vehiculesDisponibles,
      demande: a.demandeEstimee,
      besoin: typeof a.besoin === 'number' ? a.besoin : a.demandeEstimee - a.vehiculesDisponibles,
      surplus: a.surplus,
      niveau: a.niveau,
      tauxRemplissage: a.vehiculesDisponibles > 0
        ? Math.round((a.demandeEstimee / a.vehiculesDisponibles) * 100)
        : 0
    }));

    // Optimisation: Récupérer les réservations des 7 derniers jours en une seule requête
    const today = new Date();
    const dates = [];
    for (let i = 6; i >= 0; i--) {
      const date = new Date();
      date.setDate(date.getDate() - i);
      date.setHours(0, 0, 0, 0);
      dates.push(date);
    }

    const startDate = dates[0];
    const endDate = dates[dates.length - 1];
    endDate.setHours(23, 59, 59, 999);

    const reservationsByDate = await Reservation.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate, $lte: endDate }
        }
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
            day: { $dayOfMonth: '$createdAt' }
          },
          count: { $sum: 1 }
        }
      }
    ]);

    // Créer un map pour un accès rapide
    const reservationsMap = new Map();
    reservationsByDate.forEach(item => {
      const dateStr = `${item._id.year}-${String(item._id.month).padStart(2, '0')}-${String(item._id.day).padStart(2, '0')}`;
      reservationsMap.set(dateStr, item.count);
    });

    const tendance = dates.map(date => {
      const dateStr = date.toISOString().split('T')[0];
      return {
        date: dateStr,
        jour: ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'][date.getDay()],
        demande: reservationsMap.get(dateStr) || 0
      };
    });

    res.json({
      success: true,
      data: { parVille, tendance, saison },
      generatedAt: new Date()
    });
  } catch (err) {
    logger.error(`getDemandGraph error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

/**
 * Génère un rapport complet sur l'état de la flotte (disponibilité, transfert, relocation).
 * 
 * @route GET /api/stats/fleet-reporting
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Rapport complet de la flotte
 */
exports.getFleetReporting = async (req, res) => {
  try {
    const RelocationService = require('../services/relocationService');
    const { RelocationMission, SmartRelocation } = require('../models/SmartRelocation');

    const [totalVehicules, dispos, loues, enTransfert, flux, missionsDone, suggestedOpen, dernierAudit] =
      await Promise.all([
        Vehicule.countDocuments(),
        Vehicule.countDocuments({ statut: 'disponible' }),
        Vehicule.countDocuments({ statut: { $in: ['louee', 'reserve'] } }),
        Vehicule.countDocuments({ statut: 'en_transfert' }),
        RelocationService.analyserFlux(),
        RelocationMission.countDocuments({ etatMission: 'terminee' }),
        SmartRelocation.countDocuments({ statut: 'suggere' }),
        require('../services/fleetAuditService').list({ limit: 1 })
      ]);

    const tauxDisponibilitePct =
      totalVehicules > 0 ? Math.round((dispos / totalVehicules) * 1000) / 10 : 0;

    const agencesCritiques = flux.filter(r => typeof r.besoin === 'number' && r.besoin > 3);
    const shortageList = [...flux].filter(r => r.besoin > 0).sort((a, b) => b.besoin - a.besoin);
    const surplusList = [...flux].filter(r => r.besoin < 0).sort((a, b) => a.besoin - b.besoin);

    const coutAgg = await SmartRelocation.aggregate([
      {
        $group: {
          _id: null,
          relocationDT: {
            $sum: { $ifNull: ['$transportCostDT', 0] }
          }
        }
      }
    ]);
    const coutRelocationEstimeTotal = coutAgg.length ? coutAgg[0].relocationDT : 0;

    let performanceBalancingPct = null;
    if (flux.length) {
      const equilibre = flux.filter(f => f.niveau === 'equilibre').length;
      performanceBalancingPct = Math.round((equilibre / flux.length) * 100);
    }

    res.json({
      success: true,
      data: {
        tauxDisponibilitePct,
        nombreVehicules: totalVehicules,
        vehiculesDisponibles: dispos,
        vehiculesLoues: loues,
        missionsRelocationTerminees: missionsDone,
        vehiculesEnTransfert: enTransfert,
        suggestionsRelocationOuvertes: suggestedOpen,
        coutRelocationSuggestionneTotal_DT: coutRelocationEstimeTotal,
        agencesCritiques,
        listeShortage: shortageList.slice(0, 20),
        listeSurplus: surplusList.slice(0, 20),
        scoreEquilibreAgencesPct: performanceBalancingPct,
        dernierEvenementFleet: dernierAudit[0] || null,
        fluxCompletParAgence: flux,
        genereLe: new Date()
      }
    });
  } catch (err) {
    logger.error(`getFleetReporting error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

/**
 * Exécute une simulation massive (scénarios) pour tester les performances du système.
 * 
 * @route POST /api/stats/simulate-scenarios
 * @param {Object} req - Objet de la requête Express (body: { nbTuples })
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Résultats de la simulation massive
 */
exports.simulateFleetScenarios = async (req, res) => {
  try {
    const FleetBalanceService = require('../services/fleetBalanceService');
    const nb = Math.min(Math.max(Number(req.body?.nbTuples) || 2000, 1), 5000);
    const data = await FleetBalanceService.runBulkScenarioSimulation(nb);
    res.json({ success: true, data });
  } catch (err) {
    logger.error(`simulateFleetScenarios error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: 'Erreur serveur interne' });
  }
};

// Exporter la fonction pour invalider le cache (utile après des mises à jour)
exports.invalidateCache = (req, res) => {
  clearCache();
  res.json({ success: true, message: 'Cache invalidé avec succès' });
};

exports.clearCache = clearCache;
