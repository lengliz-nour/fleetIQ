/**
 * ==============================================================================
 * FICHIER : controllers/paiementController.js
 * RÔLE    : Contrôleur gérant le traitement des paiements (Stripe/Simulé) et la facturation
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Paiement = require('../models/Paiement');
const Reservation = require('../models/Reservation');
const { v4: uuidv4 } = require('uuid');
const statsController = require('./statsController');

/**
 * Récupère tous les paiements avec filtrage et pagination.
 * @route GET /api/paiements
 * @param {Object} req - Objet de la requête Express (query: statut, methode, page, limit)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste paginée des paiements
 */
exports.getAllPaiements = async (req, res) => {
  try {
    const { statut, methode, page = 1, limit = 20 } = req.query;
    const filter = {};

    if (statut) filter.statut = statut;
    if (methode) filter.methode = methode;

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const paiements = await Paiement.find(filter)
      .populate({
        path: 'reservation',
        populate: [
          { path: 'vehicule', select: 'marque modele' },
          { path: 'client', model: 'Utilisateur', select: 'prenom nom email' }
        ]
      })
      .sort({ datePaiement: -1 })
      .skip(skip)
      .limit(parseInt(limit));

    const total = await Paiement.countDocuments(filter);

    res.status(200).json({
      success: true,
      count: paiements.length,
      total,
      totalPages: Math.ceil(total / parseInt(limit)),
      currentPage: parseInt(page),
      data: paiements,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère un paiement spécifique par son ID.
 * Vérifie si le client a le droit d'y accéder.
 * @route GET /api/paiements/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails du paiement
 * @returns {Object} 403 - Accès refusé
 * @returns {Object} 404 - Paiement non trouvé
 */
exports.getPaiementById = async (req, res) => {
  try {
    const paiement = await Paiement.findById(req.params.id).populate({
      path: 'reservation',
      populate: [
        { path: 'vehicule', select: 'marque modele' },
        { path: 'client', model: 'Utilisateur', select: 'prenom nom email' }
      ]
    });

    if (!paiement) {
      return res.status(404).json({ success: false, message: 'Paiement non trouvé' });
    }

    if (req.user && req.user.role === 'client') {
      const resa = await Reservation.findById(paiement.reservation._id);
      if (!resa || resa.client.toString() !== req.user._id.toString()) {
        return res.status(403).json({ success: false, message: 'Accès refusé' });
      }
    }

    res.status(200).json({ success: true, data: paiement });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Crée un nouveau paiement pour une réservation donnée.
 * Les paiements en espèces ou virements restent "en_attente".
 * Les paiements par carte confirment la réservation.
 * @route POST /api/paiements
 * @param {Object} req - Objet de la requête Express (body: reservationId, methode, details)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Paiement créé
 * @returns {Object} 400 - Réservation déjà payée
 */
exports.createPaiement = async (req, res) => {
  try {
    const { reservationId, methode, details } = req.body;

    const reservation = await Reservation.findById(reservationId);
    if (!reservation) {
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
    }

    if (req.user && req.user.role === 'client' && reservation.client.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Accès refusé' });
    }

    const isImmediate = methode === 'carte' || methode === 'konnect';
    const initialStatut = isImmediate ? 'paye' : 'en_attente';

    // Anti-double paiement (même scénario que les tests)
    // On conserve un check de cohérence avant l'insertion, et le verrou DB (index partiel unique)
    // protège aussi en cas de concurrence.
    if (initialStatut === 'paye') {
      const existing = await Paiement.findOne({ reservation: reservationId, statut: 'paye' });
      if (existing) {
        return res.status(400).json({ success: false, message: 'Cette réservation est déjà payée' });
      }
    }

    const paiement = await Paiement.create({
      reservation: reservationId,
      montant: reservation.prixTotal,
      methode,
      statut: initialStatut,
      transactionID: uuidv4(),
      details: details || {},
    });


    if (isImmediate) {
      reservation.statut = 'confirmee';
      await reservation.save();

      const Vehicule = require('../models/Vehicule');
      await Vehicule.findByIdAndUpdate(reservation.vehicule, { statut: 'louee' });
      statsController.clearCache();
    }

    res.status(201).json({ success: true, data: paiement });
  } catch (err) {
    // Si l'index partiel unique bloque un double paiement
    if (err && err.code === 11000) {
      return res.status(400).json({ success: false, message: 'Cette réservation est déjà payée' });
    }
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Rembourse un paiement existant (annule aussi la réservation).
 * Libère le véhicule lié.
 * @route POST /api/paiements/:id/rembourser
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Paiement remboursé
 * @returns {Object} 400 - Le paiement n'est pas "payé"
 */
exports.rembourserPaiement = async (req, res) => {
  try {
    const paiement = await Paiement.findById(req.params.id);
    if (!paiement) {
      return res.status(404).json({ success: false, message: 'Paiement non trouvé' });
    }

    if (paiement.statut !== 'paye') {
      return res.status(400).json({ success: false, message: 'Seuls les paiements effectués peuvent être remboursés' });
    }

    paiement.statut = 'rembourse';
    await paiement.save();

  
    const reservation = await Reservation.findByIdAndUpdate(
      paiement.reservation,
      { statut: 'annulee' },
      { new: true }
    );

    if (reservation && reservation.vehicule) {
      const Vehicule = require('../models/Vehicule');
      await Vehicule.findByIdAndUpdate(reservation.vehicule, { statut: 'disponible' });
    }

    statsController.clearCache();

    res.status(200).json({ success: true, message: 'Paiement remboursé avec succès', data: paiement });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Met à jour manuellement le statut d'un paiement (ex: validation d'un virement).
 * @route PUT /api/paiements/:id/statut
 * @param {Object} req - Objet de la requête Express (body: statut)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Statut mis à jour
 * @returns {Object} 400 - Statut invalide
 */
exports.updateStatutPaiement = async (req, res) => {
  try {
    const { statut } = req.body;
    const validStatuts = ['en_attente', 'paye', 'rembourse', 'echoue'];

    if (!validStatuts.includes(statut)) {
      return res.status(400).json({ success: false, message: 'Statut invalide' });
    }

    const paiement = await Paiement.findByIdAndUpdate(
      req.params.id,
      { statut },
      { new: true, runValidators: true }
    );

    if (!paiement) {
      return res.status(404).json({ success: false, message: 'Paiement non trouvé' });
    }

    // Aligner réservation / véhicule quand un paiement passe à « paye » (ex. validation d'un virement).
    if (statut === 'paye') {
      const reservation = await Reservation.findById(paiement.reservation);
      if (reservation) {
        if (!reservation.paiement) reservation.paiement = paiement._id;
        if (reservation.statut === 'en_attente') reservation.statut = 'confirmee';
        await reservation.save();
        const Vehicule = require('../models/Vehicule');
        await Vehicule.findByIdAndUpdate(reservation.vehicule, { statut: 'louee' });
        statsController.clearCache();
      }
    }

    res.status(200).json({ success: true, data: paiement });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les statistiques globales des paiements (pour le dashboard admin).
 * @route GET /api/paiements/stats
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Statistiques (par statut, méthode, total)
 */
exports.getStatsPaiements = async (req, res) => {
  try {
    const stats = await Paiement.aggregate([
      {
        $group: {
          _id: '$statut',
          count: { $sum: 1 },
          totalMontant: { $sum: '$montant' },
        },
      },
    ]);

    const byMethode = await Paiement.aggregate([
      { $match: { statut: 'paye' } },
      {
        $group: {
          _id: '$methode',
          count: { $sum: 1 },
          totalMontant: { $sum: '$montant' },
        },
      },
    ]);

    const totalRevenu = await Paiement.aggregate([
      { $match: { statut: 'paye' } },
      { $group: { _id: null, total: { $sum: '$montant' } } },
    ]);

    res.status(200).json({
      success: true,
      data: {
        parStatut: stats,
        parMethode: byMethode,
        revenuTotal: totalRevenu[0]?.total || 0,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère l'historique des paiements du client connecté.
 * @route GET /api/paiements/mes-paiements
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des paiements du client
 */
exports.getMesPaiements = async (req, res) => {
  try {
    const reservations = await Reservation.find({ client: req.user._id }).select('_id');
    const reservationIds = reservations.map(r => r._id);

    const paiements = await Paiement.find({ reservation: { $in: reservationIds } })
      .populate({
        path: 'reservation',
        select: 'dateDeb dateFin prixTotal statut vehicule',
        populate: { path: 'vehicule', select: 'marque modele' }
      })
      .sort({ datePaiement: -1 });

    res.status(200).json({ success: true, count: paiements.length, data: paiements });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
