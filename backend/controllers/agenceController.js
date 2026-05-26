/**
 * ==============================================================================
 * FICHIER : controllers/agenceController.js
 * RÔLE    : Contrôleur gérant le CRUD des agences de location
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Agence = require('../models/Agence');
const Vehicule = require('../models/Vehicule');

/**
 * Récupère la liste des agences.
 * Permet d'inclure les données d'équilibre (stock, demande, besoin) si balance=1.
 * @route GET /api/agences
 * @param {Object} req - Objet de la requête Express (query: ville, balance)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des agences
 */
exports.getAgences = async (req, res) => {
  try {
    const { ville, balance } = req.query;
    const filter = ville ? { ville } : {};
    const agences = await Agence.find(filter).populate('admin', 'nom prenom email');

    if (balance === '1' || balance === 'true') {
      const FleetBalanceService = require('../services/fleetBalanceService');
      const rows = await FleetBalanceService.analyseParAgences();
      const byId = new Map(rows.map(r => [String(r.agence), r]));
      const data = agences.map(a => ({
        ...a.toObject(),
        equilibreFlotte: byId.get(String(a._id)) || null
      }));
      return res.json({ success: true, count: data.length, data });
    }

    res.json({ success: true, count: agences.length, data: agences });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les informations détaillées d'une agence spécifique.
 * @route GET /api/agences/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails de l'agence
 * @returns {Object} 404 - Agence non trouvée
 */
exports.getAgence = async (req, res) => {
  try {
    const agence = await Agence.findById(req.params.id).populate('admin', 'nom prenom');
    if (!agence) return res.status(404).json({ success: false, message: 'Agence non trouvée' });
    res.json({ success: true, data: agence });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Crée une nouvelle agence (réservé au SuperAdmin).
 * @route POST /api/agences
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Agence créée
 */
exports.createAgence = async (req, res) => {
  try {
    const agence = await Agence.create(req.body);
    res.status(201).json({ success: true, data: agence });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Met à jour une agence existante (Admin de l'agence ou SuperAdmin).
 * @route PUT /api/agences/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Agence mise à jour
 * @returns {Object} 404 - Agence non trouvée
 */
exports.updateAgence = async (req, res) => {
  try {
    const agence = await Agence.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!agence) return res.status(404).json({ success: false, message: 'Agence non trouvée' });
    res.json({ success: true, data: agence });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Supprime une agence (réservé au SuperAdmin).
 * @route DELETE /api/agences/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Confirmation de suppression
 */
exports.deleteAgence = async (req, res) => {
  try {
    await Agence.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Agence supprimée' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère tous les véhicules appartenant à une agence donnée.
 * @route GET /api/agences/:id/vehicules
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des véhicules de l'agence
 */
exports.getVehiculesAgence = async (req, res) => {
  try {
    const vehicules = await Vehicule.find({ agence: req.params.id });
    res.json({ success: true, count: vehicules.length, data: vehicules });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère la liste des villes uniques où des agences sont présentes.
 * @route GET /api/agences/villes
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des villes
 */
exports.getVilles = async (req, res) => {
  try {
    const villes = await Agence.distinct('ville');
    res.json({ success: true, data: villes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
