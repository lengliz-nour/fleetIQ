/**
 * ==============================================================================
 * FICHIER : models/Incident.js
 * RÔLE    : Définit le schéma MongoDB pour le suivi des incidents déclarés sur les véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
  reservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true },
  client: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur', required: true },
  vehicule: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule', required: true },
  description: { type: String, required: true },
  dateIncident: { type: Date, default: Date.now },
  type: { type: String, enum: ['accident', 'collision', 'panne', 'rayure', 'retard', 'autre'], required: true },
  coutReparation: { type: Number, default: 0 },
  statut: { type: String, enum: ['declare', 'en_cours', 'resolu', 'refuse'], default: 'declare' },
  images: [{ type: String }],
  adminTraitant: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' },
  notes: { type: String }
}, { timestamps: true });

incidentSchema.methods.getStatut = function () {
  return this.statut;
};

module.exports = mongoose.model('Incident', incidentSchema);
