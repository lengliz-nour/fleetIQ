/**
 * ==============================================================================
 * FICHIER : models/FleetNotification.js
 * RÔLE    : Définit le schéma MongoDB pour la file d'attente des notifications système et alertes
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const fleetNotificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur', required: true },
    type: {
      type: String,
      required: true,
      enum: ['shortage', 'surplus', 'retour_recommande', 'transfert_requis', 'general']
    },
    titre: { type: String, required: true },
    corps: { type: String },
    lu: { type: Boolean, default: false },
    meta: { type: mongoose.Schema.Types.Mixed },
    niveau: { type: String, enum: ['info', 'warning', 'critique'], default: 'info' }
  },
  { timestamps: true }
);

fleetNotificationSchema.index({ userId: 1, lu: 1, createdAt: -1 });

module.exports = mongoose.model('FleetNotification', fleetNotificationSchema);
