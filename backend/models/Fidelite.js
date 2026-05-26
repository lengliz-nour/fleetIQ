/**
 * ==============================================================================
 * FICHIER : models/Fidelite.js
 * RÔLE    : Définit le schéma MongoDB pour les cartes de fidélité et le cumul de points des clients
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const programmeFideliteSchema = new mongoose.Schema({
  typeP: { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum'], required: true },
  reduction: { type: Number, required: true }, // pourcentage
  description: { type: String },
  pointsMin: { type: Number, required: true },
  avantages: [{ type: String }]
}, { timestamps: true });

programmeFideliteSchema.methods.appliquerReduction = function (prix) {
  return prix * (1 - this.reduction / 100);
};

const ProgrammeFidelite = mongoose.model('ProgrammeFidelite', programmeFideliteSchema);

const recompenseSchema = new mongoose.Schema({
  typeRec: { type: String, enum: ['reduction', 'upgrade', 'jour_gratuit', 'bonus'], required: true },
  pointsNecessaires: { type: Number, required: true },
  description: { type: String },
  valeur: { type: Number },
  programme: { type: mongoose.Schema.Types.ObjectId, ref: 'ProgrammeFidelite' }
}, { timestamps: true });

const Recompense = mongoose.model('Recompense', recompenseSchema);

module.exports = { ProgrammeFidelite, Recompense };
