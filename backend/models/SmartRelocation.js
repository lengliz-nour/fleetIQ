/**
 * ==============================================================================
 * FICHIER : models/SmartRelocation.js
 * RÔLE    : Définit le schéma MongoDB pour les missions de rééquilibrage (Relocation) prédictif de flotte
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

// ========== DemandStats ==========
const demandStatsSchema = new mongoose.Schema({
  agence: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  ville: { type: String, required: true },
  demande: { type: Number, default: 0 },
  vehiculesDisponibles: { type: Number, default: 0 },
  periode: { type: String, enum: ['weekend', 'semaine', 'vacances', 'normal'], default: 'normal' },
  date: { type: Date, default: Date.now }
}, { timestamps: true });

const DemandStats = mongoose.model('DemandStats', demandStatsSchema);

// ========== SmartRelocation ==========
const smartRelocationSchema = new mongoose.Schema({
  agenceSurplus: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  agenceManque: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  nombreVehicules: { type: Number, required: true },
  scoreOptimisation: { type: Number, default: 0 },
  /** Score métier : TransportCost_DT + ImbalancePenalty ; plus bas = meilleur */
  scoreComposite: { type: Number },
  transportCostDT: { type: Number },
  imbalancePenaltyBefore: { type: Number },
  imbalancePenaltyAfter: { type: Number },
  imbalancePenalty: { type: Number },
  statut: { 
    type: String, 
    enum: ['suggere', 'approuve', 'en_cours', 'termine', 'annule'], 
    default: 'suggere' 
  },
  dateProposition: { type: Date, default: Date.now },
  dateExecution: { type: Date },
  adminApproval: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' },
  vehicules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule' }],
  notes: { type: String }
}, { timestamps: true });

// Méthode statique pour analyser le flux (corrigée)
smartRelocationSchema.statics.analyserFlux = async function() {
  return require('../services/fleetBalanceService').analyseParAgences();
};

// Méthode d'instance pour analyser le flux (corrigée)
smartRelocationSchema.methods.analyserFlux = async function() {
  const flux = await require('../services/fleetBalanceService').analyseParAgences();
  const source = flux.find((row) => row.agence.toString() === this.agenceSurplus?.toString());
  const destination = flux.find((row) => row.agence.toString() === this.agenceManque?.toString());
  this.scoreOptimisation = source && destination
    ? (Number(source.surplus) || 0) + (Number(destination.besoin) || 0)
    : 0;
  return this.scoreOptimisation;
};

smartRelocationSchema.index({ statut: 1, scoreOptimisation: -1 });
smartRelocationSchema.index({ agenceSurplus: 1, agenceManque: 1, statut: 1 });
smartRelocationSchema.index({ statut: 1, scoreComposite: 1 });

const SmartRelocation = mongoose.model('SmartRelocation', smartRelocationSchema);

// ========== RelocationMission ==========
const relocationMissionSchema = new mongoose.Schema({
  smartRelocation: { type: mongoose.Schema.Types.ObjectId, ref: 'SmartRelocation' },
  villeDepart: { type: String, required: true },
  villeArrivee: { type: String, required: true },
  vehicules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule' }],
  dateLimite: { type: Date },
  etatMission: { 
    type: String, 
    enum: ['en_attente', 'en_cours', 'terminee', 'annulee'], 
    default: 'en_attente' 
  },
  bonus: { type: mongoose.Schema.Types.ObjectId, ref: 'BonusRelocation' },
  conducteur: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' }
}, { timestamps: true });

const RelocationMission = mongoose.model('RelocationMission', relocationMissionSchema);

// ========== BonusRelocation ==========
const bonusRelocationSchema = new mongoose.Schema({
  typeBon: { type: String, enum: ['reduction', 'credit', 'gratuit'], required: true },
  valeur: { type: Number, required: true },
  description: { type: String },
  dateExpiration: { type: Date },
  utilisateur: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' },
  utilise: { type: Boolean, default: false }
}, { timestamps: true });

const BonusRelocation = mongoose.model('BonusRelocation', bonusRelocationSchema);

module.exports = { 
  DemandStats, 
  SmartRelocation, 
  RelocationMission, 
  BonusRelocation 
};
