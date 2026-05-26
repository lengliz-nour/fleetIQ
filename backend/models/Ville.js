/**
 * ==============================================================================
 * FICHIER : models/Ville.js
 * RÔLE    : Définit le schéma MongoDB pour le référentiel des villes tunisiennes et leurs coordonnées géographiques
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');

const villeSchema = new mongoose.Schema({
  nom: { type: String, required: true, unique: true, trim: true },
  code: { type: String, required: true, unique: true, uppercase: true }, // ex: TUN, SFX, SUS
  region: { type: String }, // Nord, Centre, Sud
  latitude: { type: Number },
  longitude: { type: Number },
  active: { type: Boolean, default: true }
}, { timestamps: true });

// Distance en km entre 2 villes (Haversine)
villeSchema.methods.distanceVers = function (autreVille) {
  if (!this.latitude || !autreVille.latitude) return null;
  const R = 6371;
  const dLat = (autreVille.latitude - this.latitude) * Math.PI / 180;
  const dLon = (autreVille.longitude - this.longitude) * Math.PI / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos(this.latitude * Math.PI / 180) *
    Math.cos(autreVille.latitude * Math.PI / 180) *
    Math.sin(dLon / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

// Frais One Way basés sur la distance
villeSchema.statics.calculerFraisOneWay = async function (villeDepart, villeArrivee) {
  if (villeDepart === villeArrivee) return 0;
  const [vDep, vArr] = await Promise.all([
    this.findOne({ nom: villeDepart }),
    this.findOne({ nom: villeArrivee })
  ]);
  if (!vDep || !vArr) return 50; // frais forfait si villes inconnues
  const dist = vDep.distanceVers(vArr);
  if (!dist) return 50;
  // Tarif: 0.3 DT/km, min 30, max 200
  return Math.min(200, Math.max(30, Math.round(dist * 0.3)));
};

module.exports = mongoose.model('Ville', villeSchema);
