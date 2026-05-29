/**
 * ==============================================================================
 * FICHIER : controllers/reservationController.js
 * RÔLE    : Contrôleur gérant le cycle de vie complet des réservations (devis, validation, restitution)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const Reservation = require('../models/Reservation');
const Vehicule = require('../models/Vehicule');
const Agence = require('../models/Agence');
const Paiement = require('../models/Paiement');
const Utilisateur = require('../models/Utilisateur');
const FleetBalanceService = require('../services/fleetBalanceService');
const FleetAuditService = require('../services/fleetAuditService');
const PricingService = require('../services/pricingService');
const logger = require('../config/logger');
const socketManager = require('../config/socketManager');
const statsController = require('./statsController');

function emitToDashboards(event, payload) {
  try {
    const io = socketManager.getIO();
    if (io) {
      io.to('dashboard:admin').to('dashboard:superadmin').emit(event, payload);
    }
  } catch (err) {
    logger.warn(`Failed to emit socket event: ${err.message}`);
  }
}

function statusForConfirmedReservation(dateDeb) {
  return new Date(dateDeb) <= new Date() ? 'louee' : 'reserve';
}

/**
 * Simule l'impact d'une réservation sur l'équilibre de la flotte (one-way), sans la créer.
 * @route POST /api/reservations/preview
 * @param {Object} req - Objet de la requête Express (body: agenceDepart, agenceRetour)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Impact simulé sur l'équilibre de la flotte
 * @returns {Object} 400 - Paramètres manquants
 */
exports.previewReservationImpact = async (req, res) => {
  try {
    const { agenceDepart, agenceRetour } = req.body;
    if (!agenceDepart || !mongoose.Types.ObjectId.isValid(agenceDepart)) {
      return res.status(400).json({
        success: false,
        message: 'agenceDepart (MongoId) est requis'
      });
    }
    const flux = await FleetBalanceService.analyseParAgences();
    const dest = agenceRetour && mongoose.Types.ObjectId.isValid(agenceRetour)
      ? agenceRetour
      : agenceDepart;
    const isOneWay = String(dest) !== String(agenceDepart);

    const impact = FleetBalanceService.impactReservationOneWay(
      flux,
      agenceDepart,
      dest,
      isOneWay
    );
    res.json({ success: true, data: impact });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

/**
 * Crée une nouvelle réservation.
 * Vérifie la disponibilité du véhicule, les chevauchements de dates, et calcule les prix (incluant frais one-way).
 * 
 * @route POST /api/reservations
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Réservation créée et impact calculé
 * @returns {Object} 400 - Données invalides
 * @returns {Object} 404 - Véhicule ou agence non trouvée
 * @returns {Object} 409 - Véhicule déjà réservé
 */
exports.createReservation = async (req, res) => {
  try {
    const { vehicule, agenceDepart, agenceRetour, dateDeb, dateFin, notes } = req.body;
 
    if (!vehicule || !agenceDepart || !dateDeb || !dateFin) {
      return res.status(400).json({
        success: false,
        message: 'Champs obligatoires: vehicule, agenceDepart, dateDeb, dateFin'
      });
    }

    // Validation stricte des ObjectId et dates côté contrôleur
    if (!mongoose.Types.ObjectId.isValid(vehicule) || !mongoose.Types.ObjectId.isValid(agenceDepart)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }
    if (agenceRetour && !mongoose.Types.ObjectId.isValid(agenceRetour)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }
 
    const dateDebutObj = new Date(dateDeb);
    const dateFinObj = new Date(dateFin);

    if (Number.isNaN(dateDebutObj.getTime()) || Number.isNaN(dateFinObj.getTime())) {
      return res.status(400).json({ success: false, message: 'Dates invalides' });
    }
    if (dateDebutObj < new Date()) {
      return res.status(400).json({ success: false, message: 'La date de début ne peut pas être dans le passé' });
    }
    if (dateFinObj <= dateDebutObj) {
      return res.status(400).json({ success: false, message: 'La date de fin doit être après la date de début' });
    }

    const vehiculeDoc = await Vehicule.findById(vehicule);

    if (!vehiculeDoc)
      return res.status(404).json({ success: false, message: 'Véhicule non trouvé' });
 
    if (vehiculeDoc.statut !== 'disponible')
      return res.status(400).json({ success: false, message: `Véhicule non disponible (statut: ${vehiculeDoc.statut})` });

    // Vérification de la localisation réelle du véhicule avant d'accepter la réservation
    const realLocationId = vehiculeDoc.agenceActuelle || vehiculeDoc.agence;
    if (String(realLocationId) !== String(agenceDepart)) {
      return res.status(400).json({
        success: false,
        message: `Le véhicule sélectionné n'est pas localisé physiquement dans l'agence de départ demandée. Localisation réelle actuelle : ${vehiculeDoc.villeActuelle || 'Autre agence'}.`
      });
    }
 
    const agenceDepartDoc = await Agence.findById(agenceDepart);
    if (!agenceDepartDoc)
      return res.status(404).json({ success: false, message: 'Agence de départ non trouvée' });
 
    let agenceRetourId = agenceDepart;
    let isOneWay = false;
    let fraisOneWay = 0;
 
    if (agenceRetour && agenceRetour.toString() !== agenceDepart.toString()) {
      const agenceRetourDoc = await Agence.findById(agenceRetour);
      if (!agenceRetourDoc)
        return res.status(404).json({ success: false, message: 'Agence de retour non trouvée' });
      agenceRetourId = agenceRetour;
      isOneWay = true;

      // Calcul des frais One-Way basés sur la distance réelle (0.3 DT/km, min 30, max 200)
      const Ville = require('../models/Ville');
      fraisOneWay = await Ville.calculerFraisOneWay(agenceDepartDoc.ville, agenceRetourDoc.ville);
    }
 
    const jours = Math.max(Math.ceil((dateFinObj - dateDebutObj) / 86400000), 1);

    const tarifJournalier = Math.max(1, Math.round(Number(vehiculeDoc.tarifJour) || 0));
    const { prixBase, prixTotal } = PricingService.calculateReservationPrice(
      vehiculeDoc.tarifJour,
      jours,
      { fraisOneWay }
    );

    // Calcul de la remise Fidélité (Bronze 0%, Silver 5%, Gold 10%, Platinum 15%)
    const userFidelite = req.user.fidelite || { niveau: 'Bronze', points: 0 };
    let loyaltyReductionPct = 0;
    if (userFidelite.niveau === 'Silver') loyaltyReductionPct = 0.05;
    else if (userFidelite.niveau === 'Gold') loyaltyReductionPct = 0.10;
    else if (userFidelite.niveau === 'Platinum') loyaltyReductionPct = 0.15;

    const remiseFidelite = Math.round(prixBase * loyaltyReductionPct);
    const prixTotalFinal = Math.max(0, prixTotal - remiseFidelite);

    const chevauchement = await Reservation.findOne({
      vehicule,
      statut: { $in: ['en_attente', 'confirmee', 'en_cours'] },
      dateDeb: { $lt: dateFinObj },
      dateFin: { $gt: dateDebutObj }
    });
    if (chevauchement) {
      return res.status(409).json({ success: false, message: 'Véhicule déjà réservé sur cette période' });
    }
 
    const noteFidelite = remiseFidelite > 0 
      ? `[Fidélité ${userFidelite.niveau} : Remise de -${remiseFidelite} DT incluse] ` 
      : '';

    const reservation = await Reservation.create({
      client: req.user._id,
      vehicule,
      agenceDepart,
      agenceRetour: agenceRetourId,
      dateDeb: dateDebutObj,
      dateFin: dateFinObj,
      prixBase,
      prixTotal: prixTotalFinal,
      fraisOneWay,
      isOneWay,
      notes: notes ? `${noteFidelite}${notes}` : noteFidelite.trim(),
      statut: 'en_attente'
    });
 
    const populated = await Reservation.findById(reservation._id)
      .populate('vehicule', 'marque modele image tarifJour')
      .populate('agenceDepart', 'nom ville adresse')
      .populate('agenceRetour', 'nom ville adresse')
      .populate('client', 'nom prenom email telephone');

    let impactEquilibre = null;
    try {
      const fluxAfter = await FleetBalanceService.analyseParAgences();
      impactEquilibre = FleetBalanceService.impactReservationOneWay(
        fluxAfter,
        agenceDepart,
        agenceRetourId,
        isOneWay
      );
    } catch (_) { /* métrique non bloquante */ }

    try {
      await FleetAuditService.log({
        type: 'reservation_cree',
        titre: `Réservation ${populated._id}`,
        userId: req.user._id,
        agenceIds: [agenceDepart, agenceRetourId],
        refModel: 'Reservation',
        refId: populated._id,
        payload: {
          isOneWay,
          deltaParAgence: impactEquilibre?.deltaParAgence,
          prixTotal,
          listeShortageTaille: impactEquilibre?.listeShortage?.length
        }
      });
    } catch (_) {}

    statsController.clearCache();
    emitToDashboards('reservation:created', populated);

    res.status(201).json({ success: true, data: populated, impactEquilibre });
  } catch (error) {
    logger.error(`createReservation error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Récupère les réservations avec filtrage automatique selon le rôle de l'utilisateur.
 * - Client : voit uniquement ses réservations.
 * - Admin : voit les réservations impliquant son agence.
 * - Superadmin : voit tout.
 * 
 * @route GET /api/reservations
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des réservations
 */
exports.getReservations = async (req, res) => {
  try {
    let query = {};
 
    if (req.user.role === 'client') {
      // Client voit seulement les siennes
      query.client = req.user._id;
 
    } else if (req.user.role === 'admin') {
      const agenceId = req.user.agence?._id || req.user.agence;
 
      if (agenceId) {
        // Admin avec agence → ses réservations uniquement
        const vehiculesAgence = await Vehicule.find({ agence: agenceId }).select('_id');
        const vehiculeIds = vehiculesAgence.map(v => v._id);
        query.$or = [
          { agenceDepart: agenceId },
          { agenceRetour: agenceId },
          { vehicule: { $in: vehiculeIds } }
        ];
      }
      //  FIX: admin sans agence → voit tout (pas de 403)
      // Il doit se faire assigner une agence par le superadmin
    }
    // superadmin → query = {} → tout
 
    const reservations = await Reservation.find(query)
      .populate('vehicule', 'marque modele image immatriculation tarifJour')
      .populate('agenceDepart', 'nom ville')
      .populate('agenceRetour', 'nom ville')
      .populate('client', 'nom prenom email telephone')
      .sort({ createdAt: -1 });
 
    res.json({ success: true, count: reservations.length, data: reservations });
  } catch (error) {
    logger.error(`getReservations error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Récupère les détails d'une réservation spécifique par ID.
 * Applique les vérifications d'autorisation (ownership pour le client).
 * 
 * @route GET /api/reservations/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails de la réservation
 * @returns {Object} 403 - Accès refusé
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.getReservation = async (req, res) => {
  try {
    const reservation = await Reservation.findById(req.params.id)
      .populate('vehicule', 'marque modele image tarifJour')
      .populate('agenceDepart', 'nom ville adresse')
      .populate('agenceRetour', 'nom ville adresse')
      .populate('client', 'nom prenom email telephone')
      .populate('paiement');
 
    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
 
    if (req.user.role === 'client' &&
        reservation.client._id.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Accès non autorisé' });
 
    res.json({ success: true, data: reservation });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Confirme manuellement une réservation (par un admin).
 * Met à jour le statut du véhicule à 'louee'.
 * 
 * @route PUT /api/reservations/:id/confirmer
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Réservation confirmée
 * @returns {Object} 400 - Statut actuel incompatible
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.confirmerReservation = async (req, res) => {
  try {
    const idParam = req.params.id;
 
    if (!mongoose.Types.ObjectId.isValid(idParam)) {
      return res.status(400).json({
        success: false,
        message: `ID invalide: "${idParam}". Utilisez l'_id MongoDB de la réservation.`
      });
    }
 
    const reservation = await Reservation.findById(idParam);
 
    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
 
    if (reservation.statut !== 'en_attente')
      return res.status(400).json({
        success: false,
        message: `Impossible de confirmer: statut actuel "${reservation.statut}"`
      });
 
    await reservation.confirmer(); // statut = 'confirmee' + save()
    await Vehicule.findByIdAndUpdate(reservation.vehicule, {
      statut: statusForConfirmedReservation(reservation.dateDeb)
    });
 
    const populated = await Reservation.findById(reservation._id)
      .populate('vehicule', 'marque modele')
      .populate('client', 'nom prenom email');
 
    statsController.clearCache();
    emitToDashboards('reservation:updated', populated);

    res.json({ success: true, data: populated, message: 'Réservation confirmée' });
  } catch (error) {
    logger.error(`confirmerReservation error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Annule une réservation et calcule le remboursement éventuel.
 * Si la réservation était en cours ou confirmée, libère le véhicule.
 * 
 * @route PUT /api/reservations/:id/annuler
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Réservation annulée avec détails du remboursement
 * @returns {Object} 400 - Statut actuel incompatible
 * @returns {Object} 403 - Accès refusé
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.annulerReservation = async (req, res) => {
  try {
    const idParam = req.params.id;

    //  FIX: valider l'ID d'abord, puis chercher la réservation,
    // puis vérifier l'autorisation — ordre correct
    if (!mongoose.Types.ObjectId.isValid(idParam)) {
      return res.status(400).json({ success: false, message: `ID invalide: "${idParam}"` });
    }

    const reservation = await Reservation.findById(idParam);

    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });

    // Authorization APRÈS avoir récupéré la réservation (indépendant de la validation ID)
    if (req.user.role === 'client' &&
        reservation.client.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Accès non autorisé' });
 
    if (['terminee', 'annulee'].includes(reservation.statut))
      return res.status(400).json({
        success: false,
        message: `Impossible d'annuler: statut actuel "${reservation.statut}"`
      });
 
    //  FIX: sauvegarder AVANT d'annuler
    const ancienStatut = reservation.statut;
    const tauxRemboursement = reservation.calculerTauxRemboursement();
    const montantRemboursement = reservation.prixTotal * tauxRemboursement;
 
    reservation.annuler();
    await reservation.save();
 
    // FIX: libérer le véhicule seulement si c'était confirmé/en cours
    if (['confirmee', 'en_cours'].includes(ancienStatut)) {
      await Vehicule.findByIdAndUpdate(reservation.vehicule, { statut: 'disponible' });
    }
 
    statsController.clearCache();
    emitToDashboards('reservation:cancelled', reservation);
 
    res.json({
      success: true,
      data: reservation,
      message: 'Réservation annulée',
      remboursement: montantRemboursement > 0
        ? { montant: montantRemboursement, taux: Math.round(tauxRemboursement * 100) + '%' }
        : null
    });
  } catch (error) {
    logger.error(`annulerReservation error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Valide le retour du véhicule à l'agence (par un admin).
 * Termine la réservation, enregistre la date de retour, libère le véhicule et met à jour sa localisation si One-Way.
 * 
 * @route PUT /api/reservations/:id/valider-retour
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Retour validé
 * @returns {Object} 400 - Statut actuel incompatible
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.validerRetour = async (req, res) => {
  try {
    const idParam = req.params.id;
 
    if (!mongoose.Types.ObjectId.isValid(idParam)) {
      return res.status(400).json({ success: false, message: `ID invalide: "${idParam}"` });
    }
 
    const reservation = await Reservation.findById(idParam);
 
    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
 
    if (!['confirmee', 'en_cours'].includes(reservation.statut))
      return res.status(400).json({
        success: false,
        message: `Impossible de valider le retour: statut "${reservation.statut}"`
      });
 
    reservation.statut = 'terminee';
    reservation.dateRetour = new Date();
    await reservation.save();
 
    const vehicule = await Vehicule.findById(reservation.vehicule);
    if (vehicule) {
      vehicule.statut = 'disponible';
      if (vehicule.mettreAJourLocalisation) {
        const agenceRestitution = reservation.agenceRetour || reservation.agenceDepart;
        await vehicule.mettreAJourLocalisation(agenceRestitution, 'restitution');
      } else {
        await vehicule.save();
      }
    }

    // Notification email de retour validé
    try {
      const populatedReservation = await Reservation.findById(reservation._id)
        .populate('vehicule', 'marque modele')
        .populate('agenceRetour', 'nom ville');
      const client = await Utilisateur.findById(reservation.client);
      if (client) {
        const NotificationService = require('../services/notificationService');
        await NotificationService.sendReturnValidationEmail(populatedReservation, client);
      }
    } catch (err) {
      logger.error(`sendReturnValidationEmail notification failed: ${err.message}`);
    }
 
    statsController.clearCache();
    emitToDashboards('reservation:updated', reservation);

    res.json({ success: true, data: reservation, message: 'Retour validé' });
  } catch (error) {
    logger.error(`validerRetour error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
/**
 * Effectue le paiement d'une réservation.
 * Crée un objet Paiement, confirme la réservation, et crédite les points de fidélité.
 * 
 * @route POST /api/reservations/:id/payer
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Paiement effectué et points crédités
 * @returns {Object} 400 - Réservation déjà payée
 * @returns {Object} 403 - Accès refusé
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.effectuerPaiement = async (req, res) => {
  try {
    const { methode, transactionID } = req.body;
    const reservation = await Reservation.findById(req.params.id);
 
    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });
 
    if (req.user.role === 'client' &&
        reservation.client.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Accès non autorisé' });
 
    if (reservation.paiement)
      return res.status(400).json({ success: false, message: 'Réservation déjà payée' });
 
    //  FIX: double vérification via Paiement collection aussi
    const paiementExistant = await Paiement.findOne({ reservation: reservation._id, statut: 'paye' });
    if (paiementExistant)
      return res.status(400).json({ success: false, message: 'Un paiement existe déjà pour cette réservation' });
 
    const { v4: uuidv4 } = require('uuid');
    const paiement = await Paiement.create({
      reservation: reservation._id,
      montant: reservation.prixTotal,
      methode,
      transactionID: transactionID || uuidv4(),
      statut: 'paye',
      datePaiement: new Date()
    });
 
    reservation.paiement = paiement._id;
    reservation.statut = 'confirmee';
    await reservation.save();
 
    await Vehicule.findByIdAndUpdate(reservation.vehicule, {
      statut: statusForConfirmedReservation(reservation.dateDeb)
    });
 
    const pointsGagnes = Math.floor(reservation.prixTotal * 0.1);
    let clientUpdated = null;
    if (pointsGagnes > 0) {
      clientUpdated = await Utilisateur.findById(reservation.client);
      if (clientUpdated && clientUpdated.ajouterPoints) {
        clientUpdated.ajouterPoints(pointsGagnes);
        await clientUpdated.save();
      }
    }

    // Notification email de confirmation et points fidélité
    try {
      const populatedReservation = await Reservation.findById(reservation._id)
        .populate('vehicule', 'marque modele image');
      const client = clientUpdated || await Utilisateur.findById(reservation.client);
      if (client) {
        const NotificationService = require('../services/notificationService');
        await NotificationService.sendConfirmationEmail(populatedReservation, client, pointsGagnes);
      }
    } catch (err) {
      logger.error(`sendConfirmationEmail notification failed: ${err.message}`);
    }
 
    statsController.clearCache();
    emitToDashboards('reservation:updated', reservation);

    res.status(201).json({ success: true, data: paiement, message: 'Paiement effectué', pointsGagnes });
  } catch (error) {
    logger.error(`effectuerPaiement error: ${error.message}`, { stack: error.stack });
    res.status(500).json({ success: false, message: error.message });
  }
};
 
