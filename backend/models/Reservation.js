/**
 * ==============================================================================
 * FICHIER : models/Reservation.js
 * RÔLE    : Définit le schéma MongoDB pour la gestion des réservations de véhicules (statut, dates, tarifs, One-Way)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const logger = require('../config/logger');
 
/**
 * Schéma Mongoose pour les Réservations.
 * Gère le cycle de vie complet d'une réservation, du paiement au retour.
 * Inclut la gestion One-Way, des tarifs et des transitions d'état.
 */
const reservationSchema = new mongoose.Schema({
  client:       { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur', required: true },
  vehicule:     { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule',    required: true },
  agenceDepart: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence',      required: true },
  agenceRetour: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence',      required: true },
  dateDeb:  { type: Date, required: true },
  dateFin:  { type: Date, required: true },
  dateRetour: { type: Date },
  statut: {
    type: String,
    enum: ['en_attente', 'confirmee', 'en_cours', 'terminee', 'annulee'],
    default: 'en_attente'
  },
  prixBase:     { type: Number, required: true },
  prixTotal:    { type: Number, required: true },
  fraisOneWay:  { type: Number, default: 0 },
  paiement:     { type: mongoose.Schema.Types.ObjectId, ref: 'Paiement' },
  isOneWay:     { type: Boolean, default: false },
  notes:        { type: String },
  reminderSent: { type: Boolean, default: false }
}, { timestamps: true });
 
// ─── Virtuals ────────────────────────────────────────────────────────────────
reservationSchema.virtual('nombreJours').get(function () {
  return Math.max(Math.ceil((this.dateFin - this.dateDeb) / 86400000), 1);
});
 
// ─── Methods ─────────────────────────────────────────────────────────────────
reservationSchema.methods.calculerPrix = function (tarifJour) {
  const jours = this.nombreJours;
  this.prixBase  = tarifJour * jours;
  this.prixTotal = this.prixBase + this.fraisOneWay;
  return this.prixTotal;
};
 
reservationSchema.methods.annuler = function () {
  this.statut = 'annulee';
 
  // pour pouvoir capturer l'ancienStatut avant l'appel
};
 
reservationSchema.methods.confirmer = async function () {
  this.statut = 'confirmee';
  return this.save();
};
 
reservationSchema.methods.demarrer = async function () {
  const now = new Date();
  // Tolérance: permettre de démarrer jusqu'à 6h avant la date prévue
  const tolerance = new Date(this.dateDeb);
  tolerance.setHours(tolerance.getHours() - 6);
  if (now < tolerance) {
    throw new Error(`Impossible de démarrer avant le ${this.dateDeb.toLocaleDateString('fr-FR')}`);
  }
  this.statut = 'en_cours';
  return this.save();
};
 

// Le controller validerRetour gère la logique, pas ce model
reservationSchema.methods.terminer = async function () {
  this.statut = 'terminee';
  return this.save();
};
 
reservationSchema.methods.calculerTauxRemboursement = function () {
  const now = new Date();
  const joursAvant = (this.dateDeb - now) / 86400000;
  if (joursAvant > 7)  return 1.0;
  if (joursAvant > 3)  return 0.75;
  if (joursAvant > 1)  return 0.5;
  if (joursAvant > 0)  return 0.25;
  return 0;
};
 
// ─── Statics ─────────────────────────────────────────────────────────────────
reservationSchema.statics.autoTransitionAll = async function () {
  const now = new Date();
  const Vehicule = require('./Vehicule');
  let started = 0, ended = 0, errors = [];



  // confirmee → en_cours (dateDeb passée)
  const aDemarrer = await this.find({ statut: 'confirmee', dateDeb: { $lte: now } });
  for (const res of aDemarrer) {
    try {
      res.statut = 'en_cours';
      await res.save();
      await Vehicule.findByIdAndUpdate(res.vehicule, { statut: 'louee' });
      started++;
    } catch (err) {
      errors.push({ id: res._id, etape: 'demarrer', err: err.message });
    }
  }

  // en_cours → terminee (dateFin passée)
  const aTerminer = await this.find({ statut: 'en_cours', dateFin: { $lte: now } })
    .populate('agenceRetour');
  for (const res of aTerminer) {
    try {
      res.statut = 'terminee';
      await res.save();
      if (res.vehicule) {
        const vehicule = await Vehicule.findById(res.vehicule);
        if (vehicule) {
          vehicule.statut = 'disponible';
          if (vehicule.mettreAJourLocalisation) {
            await vehicule.mettreAJourLocalisation(res.agenceRetour || res.agenceDepart, 'restitution');
          } else {
            await vehicule.save();
          }
        }
      }
      ended++;
    } catch (err) {
      errors.push({ id: res._id, etape: 'terminer', err: err.message });
    }
  }

  if (errors.length > 0) {
    logger.error('Reservation auto-transition partial errors', { errors });
  }

  return { started, ended, errors };
};
 
reservationSchema.index({ vehicule: 1, statut: 1, dateDeb: 1, dateFin: 1 });
reservationSchema.index({ agenceDepart: 1, statut: 1, dateDeb: 1 });
reservationSchema.index({ agenceDepart: 1, createdAt: -1 });
reservationSchema.index({ client: 1, statut: 1, createdAt: -1 });

module.exports = mongoose.model('Reservation', reservationSchema);
 
