/**
 * ==============================================================================
 * FICHIER : models/Utilisateur.js
 * RÔLE    : Définit le schéma MongoDB pour les utilisateurs du système (Clients, Admins, SuperAdmins, Chauffeurs)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
 
/**
 * Schéma Mongoose pour les Utilisateurs (Clients, Admins, SuperAdmins).
 * Gère l'authentification, les informations de profil, les préférences,
 * le système de fidélité et le flux d'approbation des administrateurs.
 */
const utilisateurSchema = new mongoose.Schema({
  nom: { type: String, required: true, trim: true },
  prenom: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true },
  motDePasse: { type: String, required: true, minlength: 6, select: false },
  role: { type: String, enum: ['superadmin', 'admin', 'client'], default: 'client' },
 
  // Status for admin approval flow
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: function () {
      return this.role === 'admin' ? 'pending' : 'approved';
    }
  },
 
  // Admin request info
  adminRequest: {
    agenceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence' },
    agenceNom: { type: String },
    message: { type: String },
    requestedAt: { type: Date },
    reviewedAt: { type: Date },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' }
  },
 
  // Admin fields - Agence assignment
  agence: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Agence',
    required: false
  },
 
  // Client fields
  telephone: { type: String },
  adresse: { type: String, trim: true },
  numPermis: { type: String },
 
  // Fidelité
  fidelite: {
    points: { type: Number, default: 0 },
    niveau: { type: String, enum: ['Bronze', 'Silver', 'Gold', 'Platinum'], default: 'Bronze' }
  },
 
  // Programme Fidélité appliqué
  programmeFidelite: { type: mongoose.Schema.Types.ObjectId, ref: 'ProgrammeFidelite' },
 
  // Préférences utilisateur
  preferences: {
    language: {
      type: String,
      enum: ['fr', 'ar', 'en'],
      default: 'fr'
    },
    theme: {
      type: String,
      enum: ['light', 'dark', 'system'],
      default: 'light'
    },
    notifications: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      sms: { type: Boolean, default: false }
    },
    emailNotifications: { type: Boolean, default: true },
    newsletter: { type: Boolean, default: false }
  },

  // Refresh tokens for revocation on logout
  refreshTokens: [{ type: String }]

}, {
  timestamps: true,
  discriminatorKey: 'role'
});
 
//  Hash password before save
utilisateurSchema.pre('save', async function (next) {
  if (!this.isModified('motDePasse')) return next();
  this.motDePasse = await bcrypt.hash(this.motDePasse, 10);
  next();
});
 
//  Méthode pour comparer les mots de passe
utilisateurSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.motDePasse);
};
 
// Méthode pour ajouter des points de fidélité
utilisateurSchema.methods.ajouterPoints = function (points) {
  this.fidelite.points += points;
  if (this.fidelite.points >= 1000) {
    this.fidelite.niveau = 'Platinum';
  } else if (this.fidelite.points >= 500) {
    this.fidelite.niveau = 'Gold';
  } else if (this.fidelite.points >= 200) {
    this.fidelite.niveau = 'Silver';
  } else {
    this.fidelite.niveau = 'Bronze';
  }
};
 
// Méthode pour obtenir les préférences avec valeurs par défaut
utilisateurSchema.methods.getPreferences = function () {
  const defaultPreferences = {
    language: 'fr',
    theme: 'light',
    notifications: {
      email: true,
      push: true,
      sms: false
    },
    emailNotifications: true,
    newsletter: false
  };
 
  return {
    ...defaultPreferences,
    ...(this.preferences || {})
  };
};
 
// Méthode pour mettre à jour les préférences
utilisateurSchema.methods.updatePreferences = function (updates) {
  if (!this.preferences) {
    this.preferences = {};
  }
 
  const allowedFields = ['language', 'theme', 'notifications', 'emailNotifications', 'newsletter'];
 
  allowedFields.forEach(field => {
    if (updates[field] !== undefined) {
      if (field === 'notifications' && typeof updates[field] === 'object') {
        this.preferences.notifications = {
          ...this.preferences.notifications,
          ...updates[field]
        };
      } else {
        this.preferences[field] = updates[field];
      }
    }
  });
 
  return this.save();
};
 
module.exports = mongoose.model('Utilisateur', utilisateurSchema);
 
