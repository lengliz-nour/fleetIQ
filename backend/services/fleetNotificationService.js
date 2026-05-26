/**
 * ==============================================================================
 * FICHIER : services/fleetNotificationService.js
 * RÔLE    : Service gérant la publication d'alertes et de notifications système temps réel
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const Utilisateur = require('../models/Utilisateur');
const FleetNotification = require('../models/FleetNotification');

class FleetNotificationService {
  /**
   * Envoie une notification système aux administrateurs.
   * Filtre par agences si `agenceIds` est fourni, sinon notifie tous les admins et superadmins.
   * 
   * @param {Object} options - Options de notification
   * @param {string} options.type - Type de notification (ex: 'transfert_requis', 'vehicule_en_panne')
   * @param {string} options.titre - Titre court
   * @param {string} options.corps - Corps détaillé du message
   * @param {Object} [options.meta] - Données additionnelles
   * @param {string} [options.niveau='info'] - Niveau de criticité ('info', 'warning', 'critical')
   * @param {Array<string>} [options.agenceIds=[]] - Liste des IDs d'agences cibles
   * @returns {Promise<{count: number}>} Nombre de notifications insérées
   */
  static async notifyFleetAdmins({ type, titre, corps, meta, niveau = 'info', agenceIds = [] }) {
    let users;
    if (agenceIds?.length) {
      const aids = agenceIds.filter(Boolean).map(id => new mongoose.Types.ObjectId(id));
      users = await Utilisateur.find({
        $or: [{ role: 'superadmin' }, { role: 'admin', agence: { $in: aids } }]
      })
        .select('_id')
        .lean();
    } else {
      users = await Utilisateur.find({ role: { $in: ['admin', 'superadmin'] } })
        .select('_id')
        .lean();
    }
    const docs = users.map(u => ({
      userId: u._id,
      type,
      titre,
      corps,
      meta,
      niveau,
      lu: false
    }));
    if (!docs.length) return { count: 0 };
    await FleetNotification.insertMany(docs);
    return { count: docs.length };
  }
}

module.exports = FleetNotificationService;
