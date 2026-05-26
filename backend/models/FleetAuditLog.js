/**
 * ==============================================================================
 * FICHIER : models/FleetAuditLog.js
 * RÔLE    : Définit le schéma MongoDB pour l'historique d'audit des mouvements de flotte
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const fleetAuditSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      required: true,
      enum: [
        'reservation_cree',
        'relocation_suggeree',
        'mission_cree',
        'mission_terminee',
        'vehicule_mouvement',
        'recommandation_retour',
        'shortage_critique',
        'surplus_alerte'
      ]
    },
    titre: { type: String },
    payload: { type: mongoose.Schema.Types.Mixed },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' },
    agenceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Agence' }],
    refModel: {
      type: String,
      enum: ['Reservation', 'SmartRelocation', 'RelocationMission', 'Vehicule']
    },
    refId: { type: mongoose.Schema.Types.ObjectId }
  },
  { timestamps: true }
);

fleetAuditSchema.index({ type: 1, createdAt: -1 });
fleetAuditSchema.index({ createdAt: -1 });

module.exports = mongoose.model('FleetAuditLog', fleetAuditSchema);
