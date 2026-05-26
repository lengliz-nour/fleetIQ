/**
 * ==============================================================================
 * FICHIER : controllers/fleetController.js
 * RÔLE    : Contrôleur gérant le suivi temps réel et l'audit de la flotte de véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const FleetAuditService = require('../services/fleetAuditService');
const FleetNotification = require('../models/FleetNotification');

/**
 * Liste l'historique d'audit de la flotte (mouvements, réservations, etc.).
 * @route GET /api/fleet/audit
 * @param {Object} req - Objet de la requête Express (query: type, since, limit)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Historique d'audit
 */
exports.listAudit = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 120, 500);
    const data = await FleetAuditService.list({
      type: req.query.type || undefined,
      since: req.query.since || undefined,
      limit
    });
    res.json({ success: true, count: data.length, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

/**
 * Liste les notifications de flotte pour l'utilisateur connecté (Admin).
 * @route GET /api/fleet/notifications
 * @param {Object} req - Objet de la requête Express (query: nonLu, limit)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des notifications
 */
exports.listNotifications = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 200);
    const q = { userId: req.user._id };
    if (req.query.nonLu === '1') q.lu = false;
    const data = await FleetNotification.find(q).sort({ createdAt: -1 }).limit(limit).lean();
    res.json({ success: true, count: data.length, data });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

/**
 * Marque une notification spécifique comme lue.
 * @route PUT /api/fleet/notifications/:id/read
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Notification mise à jour
 * @returns {Object} 404 - Notification introuvable
 */
exports.markNotificationRead = async (req, res) => {
  try {
    const n = await FleetNotification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user._id },
      { lu: true },
      { new: true }
    );
    if (!n) return res.status(404).json({ success: false, message: 'Notification introuvable' });
    res.json({ success: true, data: n });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};

/**
 * Marque toutes les notifications non lues comme lues pour l'utilisateur.
 * @route PUT /api/fleet/notifications/read-all
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Nombre de notifications modifiées
 */
exports.markAllNotificationsRead = async (req, res) => {
  try {
    const r = await FleetNotification.updateMany({ userId: req.user._id, lu: false }, { lu: true });
    res.json({ success: true, modified: r.modifiedCount });
  } catch (e) {
    res.status(500).json({ success: false, message: e.message });
  }
};
