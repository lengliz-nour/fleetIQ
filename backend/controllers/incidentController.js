/**
 * ==============================================================================
 * FICHIER : controllers/incidentController.js
 * RÔLE    : Contrôleur gérant la déclaration et le traitement des incidents véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Incident = require('../models/Incident');
const Reservation = require('../models/Reservation');
const Vehicule = require('../models/Vehicule');
const socketManager = require('../config/socketManager');

function emitToDashboards(event, payload) {
  try {
    const io = socketManager.getIO();
    if (io) {
      io.to('dashboard:admin').to('dashboard:superadmin').emit(event, payload);
    }
  } catch (err) {
    console.error(`Failed to emit socket event: ${err.message}`);
  }
}
 
/**
 * Permet à un client de déclarer un incident sur l'une de ses réservations.
 * @route POST /api/incidents
 * @param {Object} req - Objet de la requête Express (body: reservationId, description, type, images)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Incident créé
 * @returns {Object} 403 - Réservation n'appartient pas au client
 * @returns {Object} 404 - Réservation non trouvée
 */
exports.declarerIncident = async (req, res) => {
  try {
    const { reservationId, description, type, images } = req.body;
 
    const reservation = await Reservation.findById(reservationId).populate('vehicule');
    if (!reservation)
      return res.status(404).json({ success: false, message: 'Réservation non trouvée' });

  
    if (reservation.client.toString() !== req.user._id.toString())
      return res.status(403).json({ success: false, message: 'Non autorisé — ce n\'est pas votre réservation' });
 
    const incident = await Incident.create({
      reservation: reservationId,
      client: req.user._id,
      vehicule: reservation.vehicule._id,
      description,
      type,
      images: images || []
    });
 
    emitToDashboards('incident:created', incident);

    res.status(201).json({ success: true, data: incident });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Récupère la liste des incidents, filtrée selon le rôle de l'utilisateur.
 * - Client : voit ses propres incidents.
 * - Admin : voit les incidents des véhicules de son agence.
 * - SuperAdmin : voit tous les incidents.
 * @route GET /api/incidents
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des incidents
 */
exports.getIncidents = async (req, res) => {
  try {
    let filter = {};
 
    if (req.user.role === 'client') {
      // Client voit seulement ses propres incidents
      filter.client = req.user._id;
 
    } else if (req.user.role === 'admin') {
      const agenceId = req.user.agence?._id || req.user.agence;
 
      if (agenceId) {
        // Admin avec agence → seulement les incidents des véhicules de son agence
        const vehicules = await Vehicule.find({ agence: agenceId }, '_id');
        filter.vehicule = { $in: vehicules.map(v => v._id) };
      }

      // Le superadmin doit lui assigner une agence
    }
    // superadmin → filter = {} → tout voir
 
    const incidents = await Incident.find(filter)
      .populate('client', 'nom prenom email')
      .populate('vehicule', 'marque modele immatriculation')
      .populate('reservation', 'dateDeb dateFin')
      .sort({ createdAt: -1 });
 
    res.json({ success: true, count: incidents.length, data: incidents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Récupère les détails d'un incident spécifique.
 * @route GET /api/incidents/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails de l'incident
 * @returns {Object} 404 - Incident non trouvé
 */
exports.getIncident = async (req, res) => {
  try {
    const incident = await Incident.findById(req.params.id)
      .populate('client vehicule reservation adminTraitant');
 
    if (!incident)
      return res.status(404).json({ success: false, message: 'Incident non trouvé' });
 
    res.json({ success: true, data: incident });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Met à jour le statut d'un incident (réservé aux admins).
 * Remet le véhicule en statut 'disponible' si l'incident est 'resolu'.
 * @route PUT /api/incidents/:id/traiter
 * @param {Object} req - Objet de la requête Express (body: statut, coutReparation, notes)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Incident mis à jour
 * @returns {Object} 404 - Incident non trouvé
 */
exports.traiterIncident = async (req, res) => {
  try {
    const { statut, coutReparation, notes } = req.body;
 
    const incident = await Incident.findByIdAndUpdate(
      req.params.id,
      { statut, coutReparation, notes, adminTraitant: req.user._id },
      { new: true }
    ).populate('vehicule');
 
    if (!incident)
      return res.status(404).json({ success: false, message: 'Incident non trouvé' });
 
    // Si résolu → remettre le véhicule disponible
    if (statut === 'resolu' && incident.vehicule) {
      await Vehicule.findByIdAndUpdate(incident.vehicule._id, { statut: 'disponible' });
    }
 
    emitToDashboards('incident:updated', incident);

    res.json({ success: true, data: incident });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};