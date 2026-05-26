/**
 * ==============================================================================
 * FICHIER : models/Agence.js
 * RÔLE    : Définit le schéma MongoDB pour les agences physiques de location
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const agenceSchema = new mongoose.Schema({
  nom: { type: String, required: true, trim: true },
  ville: { type: String, required: true },
  adresse: { type: String, required: true },
  telephone: { type: String },
  vehicules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule' }],
  admin: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' },
  // Coordonnées GPS pour la carte
  coordonnees: {
    lat: { type: Number, default: null },
    lng: { type: Number, default: null }
  },
  populariteVille: { type: Number, default: 1.0 },
  // Statut flux pour relocation
  niveauFlux: { type: String, enum: ['surplus', 'equilibre', 'manque'], default: 'equilibre' }
}, { timestamps: true });

agenceSchema.methods.getVehiculesDisponibles = async function () {
  const Vehicule = require('./Vehicule');
  return await Vehicule.find({ agence: this._id, statut: 'disponible' });
};

agenceSchema.methods.getStock = async function () {
  const Vehicule = require('./Vehicule');
  return await Vehicule.countDocuments({ agence: this._id });
};

agenceSchema.index({ ville: 1 });
agenceSchema.index({ niveauFlux: 1 });

module.exports = mongoose.model('Agence', agenceSchema);
