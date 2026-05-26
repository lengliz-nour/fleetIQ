/**
 * ==============================================================================
 * FICHIER : models/Vehicule.js
 * RÔLE    : Définit le schéma MongoDB pour les véhicules (statut, spécifications, agence, historique de localisation)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

/**
 * Schéma Mongoose pour les Véhicules.
 * Gère les informations des véhicules, leur statut, leur historique
 * de localisation (pour le suivi One-Way et de Relocation), et la tarification.
 */
const vehiculeSchema = new mongoose.Schema({
  immatriculation: { type: String, required: true, unique: true },
  marque: { type: String, required: true },
  modele: { type: String, required: true },
  annee: { type: Number, required: true },
  categorie: {
    type: String,
    enum: ['economique', 'compacte', 'berline', 'SUV', 'luxe', 'utilitaire'],
    default: 'economique',
    required: true,
    trim: true
  },
  tarifJour: { type: Number, required: true },
  statut: {
    type: String,
    enum: ['disponible', 'reserve', 'louee', 'en_maintenance', 'en_transfert', 'hors_service'],
    default: 'disponible'
  },
  agence: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  images: [{ type: String }],
  image: { type: String },
  description: { type: String },
  imageStatus: { type: String },
  imageSource: { type: String },
  imageCount: { type: Number },
  nombrePlaces: { type: Number, default: 5 },
  transmission: { type: String, enum: ['manuelle', 'automatique'], default: 'manuelle' },
  carburant: { type: String, enum: ['essence', 'diesel', 'electrique', 'hybride'], default: 'essence' },
  rating: { type: Number, default: 0, min: 0, max: 5 },
  nombreAvis: { type: Number, default: 0 },
  État: { type: String, enum: ['Excellent','Très bon','Bon','Moyen'], default: 'Bon' },
  état: { type: String, enum: ['Excellent','Très bon','Bon','Moyen'], default: 'Bon' },

  // Localisation actuelle
  agenceActuelle: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence' },
  villeActuelle: { type: String }, // dupliqué pour lecture rapide sans populate
  historiqueLocalisations: [{
    agence: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence' },
    ville: { type: String },
    date: { type: Date, default: Date.now },
    raison: { type: String, enum: ['livraison', 'restitution', 'relocation', 'initial'], default: 'initial' }
  }]

}, { timestamps: true });

vehiculeSchema.methods.estDisponible = function () {
  return this.statut === 'disponible';
};

vehiculeSchema.methods.changerStatut = async function (newStatut) {
  this.statut = newStatut;
  return this.save();
};

vehiculeSchema.methods.getTarif = function () {
  return this.tarifJour;
};

// Met à jour la localisation du véhicule
vehiculeSchema.methods.mettreAJourLocalisation = async function (agence, raison = 'restitution') {
  const Agence = require('./Agence');
  const ag = typeof agence === 'object' && agence.ville ? agence : await Agence.findById(agence);
  if (!ag) return;
  this.agence = ag._id;
  this.agenceActuelle = ag._id;
  this.villeActuelle = ag.ville;
  this.historiqueLocalisations.push({ agence: ag._id, ville: ag.ville, raison, date: new Date() });
  return this.save();
};

vehiculeSchema.index({ agence: 1, statut: 1, tarifJour: 1 });
vehiculeSchema.index({ statut: 1, agence: 1, tarifJour: 1, rating: -1 });
vehiculeSchema.index({ agence: 1, categorie: 1, nombrePlaces: 1 });
vehiculeSchema.index({ statut: 1, categorie: 1, tarifJour: 1 });
vehiculeSchema.index({ agenceActuelle: 1, statut: 1 });
vehiculeSchema.index({ villeActuelle: 1, statut: 1 });
vehiculeSchema.index({ tarifJour: 1, rating: -1 });

module.exports = mongoose.model('Vehicule', vehiculeSchema);
