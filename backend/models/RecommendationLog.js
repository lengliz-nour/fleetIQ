/**
 * ==============================================================================
 * FICHIER : models/RecommendationLog.js
 * RÔLE    : Définit le schéma MongoDB pour l'enregistrement et l'explicabilité des recommandations IA
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

/**
 * Journal des recommandations IA générées.
 * Permet le suivi KPI dans le dashboard admin (taux d'acceptation, scores moyens, etc.).
 */
const recommendationLogSchema = new mongoose.Schema({
  userId:      { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur', default: null },
  vehicleId:   { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule', required: true },
  agenceId:    { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  score:       { type: Number, required: true, min: 0, max: 1 },
  scorePct:    { type: Number, required: true, min: 0, max: 100 },
  badges:      [{ type: String }],
  accepted:    { type: Boolean, default: false },
  filters:     { type: mongoose.Schema.Types.Mixed, default: {} },
  generatedAt: { type: Date, default: Date.now }
}, { timestamps: true });

recommendationLogSchema.index({ userId: 1, generatedAt: -1 });
recommendationLogSchema.index({ vehicleId: 1 });
recommendationLogSchema.index({ agenceId: 1 });
recommendationLogSchema.index({ generatedAt: -1 });

module.exports = mongoose.model('RecommendationLog', recommendationLogSchema);
