/**
 * ==============================================================================
 * FICHIER : controllers/fideliteController.js
 * RÔLE    : Contrôleur gérant le programme de fidélité et le parrainage client
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Utilisateur = require('../models/Utilisateur');
const { ProgrammeFidelite, Recompense } = require('../models/Fidelite');

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTES — paliers et catalogue de récompenses
// ═══════════════════════════════════════════════════════════════════════════════

const TIERS = [
  { name: 'Bronze',   min: 0,    max: 199,      reduction: 0  },
  { name: 'Silver',   min: 200,  max: 499,      reduction: 5  },
  { name: 'Gold',     min: 500,  max: 999,      reduction: 10 },
  { name: 'Platinum', min: 1000, max: Infinity,  reduction: 15 },
];

const REWARDS_CATALOG = [
  { id: 1, title: '1 Journée Gratuite',  pointsNecessaires: 150, typeRec: 'jour_gratuit', description: 'Échangez contre une journée de location offerte', available: true },
  { id: 2, title: 'Réduction 20%',       pointsNecessaires: 100, typeRec: 'reduction',    description: 'Réduction de 20% sur votre prochaine réservation', available: true },
  { id: 3, title: 'Upgrade Catégorie',   pointsNecessaires: 80,  typeRec: 'upgrade',      description: 'Passez à la catégorie supérieure sans frais', available: true },
  { id: 4, title: 'GPS Offert',          pointsNecessaires: 30,  typeRec: 'bonus',        description: 'Navigation GPS incluse pour votre réservation', available: true },
  { id: 5, title: 'Week-end Offert',     pointsNecessaires: 300, typeRec: 'jour_gratuit', description: '2 jours de location dans une destination touristique', available: false },
  { id: 6, title: 'Tesla Gratuit 1 Jour',pointsNecessaires: 250, typeRec: 'jour_gratuit', description: 'Un jour dans notre Tesla Model 3', available: false },
];

/**
 * Retourne le palier correspondant aux points donnes.
 * @param {number} points
 * @returns {Object} tier
 */
const getTier = (points) => TIERS.find(t => points >= t.min && points <= t.max) || TIERS[0];

// ═══════════════════════════════════════════════════════════════════════════════
// ENDPOINTS
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Récupère les informations de fidélité de l'utilisateur connecté.
 * @route GET /api/fidelite/me
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données de fidélité (points, niveau, progression, catalogue)
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.getMyFidelite = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.user._id).select('fidelite nom prenom');
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    }

    const points = user.fidelite?.points || 0;
    const niveau = user.fidelite?.niveau || 'Bronze';
    const currentTier = getTier(points);
    const nextTier = TIERS.find(t => t.min > points) || null;

    const progressToNext = nextTier
      ? Math.min(((points - currentTier.min) / (nextTier.min - currentTier.min)) * 100, 100)
      : 100;

    res.json({
      success: true,
      data: {
        points,
        niveau,
        currentTier: {
          name: currentTier.name,
          min: currentTier.min,
          max: currentTier.max === Infinity ? null : currentTier.max,
          reduction: currentTier.reduction,
        },
        nextTier: nextTier ? {
          name: nextTier.name,
          min: nextTier.min,
          pointsRestants: nextTier.min - points,
        } : null,
        progressToNext: Math.round(progressToNext),
        rewards: REWARDS_CATALOG,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Échange des points de fidélité contre une récompense du catalogue.
 * @route POST /api/fidelite/echanger
 * @param {Object} req - Objet de la requête Express (body: rewardId)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Récompense échangée avec succès
 * @returns {Object} 400 - Points insuffisants ou récompense non disponible
 * @returns {Object} 404 - Récompense ou utilisateur non trouvé
 */
exports.echangerRecompense = async (req, res) => {
  try {
    const { rewardId } = req.body;

    if (!rewardId) {
      return res.status(400).json({ success: false, message: 'rewardId est requis' });
    }

    // Trouver la récompense dans le catalogue
    const reward = REWARDS_CATALOG.find(r => r.id === rewardId);
    if (!reward) {
      return res.status(404).json({ success: false, message: 'Récompense non trouvée' });
    }

    if (!reward.available) {
      return res.status(400).json({ success: false, message: 'Cette récompense n\'est pas encore disponible' });
    }

    // Récupérer l'utilisateur
    const user = await Utilisateur.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    }

    const currentPoints = user.fidelite?.points || 0;

    if (currentPoints < reward.pointsNecessaires) {
      return res.status(400).json({
        success: false,
        message: `Points insuffisants. Vous avez ${currentPoints} points, il en faut ${reward.pointsNecessaires}.`,
      });
    }

    // Déduire les points
    user.fidelite.points = currentPoints - reward.pointsNecessaires;

    // Recalculer le niveau
    const newPoints = user.fidelite.points;
    if (newPoints >= 1000) {
      user.fidelite.niveau = 'Platinum';
    } else if (newPoints >= 500) {
      user.fidelite.niveau = 'Gold';
    } else if (newPoints >= 200) {
      user.fidelite.niveau = 'Silver';
    } else {
      user.fidelite.niveau = 'Bronze';
    }

    await user.save();

    res.json({
      success: true,
      message: `"${reward.title}" échangé avec succès! Vous recevrez un code par email.`,
      data: {
        pointsRestants: user.fidelite.points,
        niveau: user.fidelite.niveau,
        recompense: reward.title,
        pointsDebites: reward.pointsNecessaires,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les différents paliers et le catalogue complet des récompenses.
 * @route GET /api/fidelite/programmes
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des paliers et récompenses
 */
exports.getProgrammes = async (req, res) => {
  try {
    const programmes = await ProgrammeFidelite.find().sort({ pointsMin: 1 });
    const recompenses = await Recompense.find().populate('programme');

    // Si aucun programme en base, renvoyer les données statiques
    if (programmes.length === 0) {
      return res.json({
        success: true,
        data: {
          tiers: TIERS.map(t => ({
            name: t.name,
            min: t.min,
            max: t.max === Infinity ? null : t.max,
            reduction: t.reduction,
          })),
          rewards: REWARDS_CATALOG,
        },
      });
    }

    res.json({
      success: true,
      data: { programmes, recompenses },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
