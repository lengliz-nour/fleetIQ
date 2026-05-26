/**
 * ==============================================================================
 * FICHIER : models/Paiement.js
 * RÔLE    : Définit le schéma MongoDB pour le suivi des transactions et paiements des réservations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

/**
 * Schéma Mongoose pour les Paiements.
 * Enregistre les transactions liées aux réservations (carte, espèces, virement, Konnect).
 * Garde une trace de la méthode, du statut et du Transaction ID.
 */
const paiementSchema = new mongoose.Schema({
  reservation: { type: mongoose.Schema.Types.ObjectId, ref: 'Reservation', required: true },
  montant: { type: Number, required: true },
  datePaiement: { type: Date, default: Date.now },
  methode: { type: String, enum: ['carte', 'especes', 'virement', 'konnect'], required: true },
  statut: { type: String, enum: ['en_attente', 'paye', 'rembourse', 'echoue'], default: 'en_attente' },
  transactionID: { type: String, unique: true, sparse: true },
  details: { type: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

paiementSchema.methods.rembourser = function () {
  this.statut = 'rembourse';
};

module.exports = mongoose.model('Paiement', paiementSchema);
