/**
 * ==============================================================================
 * FICHIER : controllers/relocationController.js
 * RÔLE    : Contrôleur gérant la planification et l'attribution des missions de transfert de véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Agence = require('../models/Agence');
const RelocationService = require('../services/relocationService');
const { SmartRelocation, RelocationMission } = require('../models/SmartRelocation');
const statsController = require('./statsController');
const fleetConfig = require('../config/fleetConfig');

/**
 * Récupère les statistiques de relocation et l'analyse des flux de la flotte.
 * @route GET /api/relocation/stats
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Statistiques des flux (surplus, manques)
 */
exports.getStats = async (req, res) => {
  try {
    const stats = await RelocationService.analyserFlux();
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

/**
 * Génère de nouvelles suggestions de relocation basées sur les flux actuels.
 * @route POST /api/relocation/generer
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Suggestions générées
 */
exports.genererSuggestions = async (req, res) => {
  try {
    const result = await RelocationService.proposerRetourOptimise();
    res.json({ success: true, ...result });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les suggestions de relocation générées.
 * @route GET /api/relocations/suggestions
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des suggestions ouvertes
 */
exports.getSuggestions = async (req, res) => {
  try {
    const suggestions = await SmartRelocation.find({ statut: 'suggere' })
      .populate('agenceSurplus agenceManque', 'nom ville')
      .sort({ scoreOptimisation: -1 });
    res.json({ success: true, count: suggestions.length, data: suggestions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Crée une mission de relocation officielle à partir d'une suggestion.
 * @route POST /api/relocation/:id/mission
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Mission créée
 */
exports.creerMission = async (req, res) => {
  try {
    const result = await RelocationService.creerMission(req.params.id);
    res.status(201).json({ success: true, data: result });
  } catch (err) {
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère la liste de toutes les missions de relocation.
 * @route GET /api/relocation/missions
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des missions
 */
exports.getMissions = async (req, res) => {
  try {
    const missions = await RelocationMission.find()
      .populate('vehicules', 'marque modele immatriculation')
      .populate('bonus')
      .sort({ createdAt: -1 });
    res.json({ success: true, count: missions.length, data: missions });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Met à jour le statut d'une mission de relocation (ex: 'en_cours', 'terminee').
 * @route PUT /api/relocation/missions/:id/statut
 * @param {Object} req - Objet de la requête Express (body: etatMission)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Mission mise à jour
 */
exports.updateMissionStatut = async (req, res) => {
  try {
    const { etatMission } = req.body;
    const ETATS_VALIDES = ['en_attente', 'en_cours', 'terminee', 'annulee'];
    if (!ETATS_VALIDES.includes(etatMission)) {
      return res.status(400).json({ success: false, message: 'etatMission invalide' });
    }
    const mission = await RelocationMission.findByIdAndUpdate(
      req.params.id, { etatMission }, { new: true }
    );
    if (!mission) return res.status(404).json({ success: false, message: 'Mission non trouvée' });
    res.json({ success: true, data: mission });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Suggère un retour optimisé (pour les réservations One-Way).
 * Propose des agences en déficit avec un bonus de réduction pour inciter le client.
 * @route GET /api/relocations/suggest-return
 * @param {Object} req - Objet de la requête Express (query: agenceRetourDemandeeId, agenceDepartId)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Suggestions de retour optimisé
 */
exports.suggestOptimizedReturn = async (req, res) => {
  try {
    const { agenceRetourDemandeeId, agenceDepartId } = req.query;

    let departVille = null;
    if (agenceDepartId) {
      const ad = await Agence.findById(agenceDepartId).select('ville');
      if (ad) departVille = ad.ville;
    }

    const stats = await RelocationService.analyserFlux();
    const deficitAgencies = stats.filter(s => s.niveau === 'manque');

    const suggestions = deficitAgencies
      .map(deficit => {
        const manque = deficit.besoin != null ? Math.max(0, deficit.besoin) : Math.max(0, -deficit.surplus);
        const reductionPct = Math.min(fleetConfig.costs.CLIENT_REBALANCE_DISCOUNT, manque * 2);
        const reduction = reductionPct / 100;
        const libManque = manque <= 1 ? 'véhicule manquant' : 'véhicules manquants';
        let distanceKmDepart = null;
        if (departVille && deficit.ville) {
          distanceKmDepart = Math.round(
            RelocationService.calculerDistance(departVille, deficit.ville)
          );
        }
        return {
          agence: deficit.agence,
          nom: deficit.nomAgence,
          ville: deficit.ville,
          reduction,
          reductionPct,
          vehiculesManquants: manque,
          besoinAgence: deficit.besoin,
          distanceKmDepart,
          raison: `${manque} ${libManque} — aidez-nous et économisez jusqu'à ${reductionPct} %`,
          score: manque,
          rationaleDistance: departVille
            ? `Besoin de ${manque} véhicule(s) environ — ~${distanceKmDepart} km depuis ${departVille}`
            : null
        };
      })
      .filter(s => s.reductionPct >= 5)
      .sort((a, b) => {
        const distA = typeof a.distanceKmDepart === 'number' ? a.distanceKmDepart : 1e9;
        const distB = typeof b.distanceKmDepart === 'number' ? b.distanceKmDepart : 1e9;
        if (b.score !== a.score) return b.score - a.score;
        return distA - distB;
      })
      .slice(0, 3);

    const retourTxt = suggestions.length
      ? `${suggestions[0].nom} (${suggestions[0].ville})`
      : null;

    res.json({
      retourRecommande: retourTxt,
      recommandee: retourTxt,
      originalChoice: { agence: agenceRetourDemandeeId, reduction: 0, reductionPct: 0 },
      suggestions
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les opportunités de relocation (agences en surplus/déficit).
 * @route GET /api/relocation/opportunities
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Opportunités de relocation
 */
exports.getRelocationOpportunities = async (req, res) => {
  try {
    const stats = await RelocationService.analyserFlux();
    const opportunities = stats
      .filter(s => s.niveau !== 'equilibre')
      .map(s => ({
        agence: s.agence,
        nom: s.nomAgence,
        ville: s.ville,
        niveau: s.niveau,
        surplus: s.surplus,
        besoin: typeof s.besoin === 'number' ? s.besoin : s.demandeEstimee - s.vehiculesDisponibles,
        nombreVoitures: s.nombreVoitures,
        vehiculesDisponibles: s.vehiculesDisponibles,
        demandeEstimee: s.demandeEstimee
      }));
    res.json({ success: true, data: opportunities });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Termine une mission de relocation et met à jour la localisation des véhicules.
 * @route PUT /api/relocation/missions/:id/terminer
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Mission terminée et véhicules déplacés
 */
exports.terminerMission = async (req, res) => {
  try {
    const mission = await RelocationService.terminerMission(req.params.id);
    res.json({ success: true, data: mission, message: 'Mission terminée — véhicules relocalisés' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les données des agences avec leurs coordonnées et flux pour affichage sur une carte.
 * @route GET /api/relocation/map
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données cartographiques
 */
exports.getAgencesMap = async (req, res) => {
  try {
    const FleetBalanceService = require('../services/fleetBalanceService');
    const data = await FleetBalanceService.analyseParAgences();
    res.json({ success: true, data });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
