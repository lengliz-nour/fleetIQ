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
  statut: { type: String, enum: ['en_attente', 'paye', 'confirme', 'rembourse', 'echoue'], default: 'en_attente' },
  // Transaction ID unique (carte/stripe etc.)
  transactionID: { type: String, unique: true, sparse: true },
  details: { type: mongoose.Schema.Types.Mixed }
}, { timestamps: true });

// Empêche les paiements dupliqués pour une même réservation quand le statut est 'paye'
// MongoDB partial unique index: { reservation: 1 } unique seulement pour { statut: 'paye' }
paiementSchema.index({ reservation: 1 }, { unique: true, partialFilterExpression: { statut: 'paye' } });

paiementSchema.methods.rembourser = function () {
  this.statut = 'rembourse';
};

module.exports = mongoose.model('Paiement', paiementSchema);
