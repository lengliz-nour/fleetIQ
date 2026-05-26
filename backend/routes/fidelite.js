/**
 * ==============================================================================
 * FICHIER : routes/fidelite.js
 * RÔLE    : Contient la logique applicative pour le module fidelite
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const {
  getMyFidelite,
  echangerRecompense,
  getProgrammes,
} = require('../controllers/fideliteController');

// Toutes les routes de fidélité nécessitent une authentification
router.use(protect);

// GET  /api/fidelite/me          — points, niveau, progression de l'utilisateur
router.get('/me', getMyFidelite);

// POST /api/fidelite/echanger    — échanger une récompense contre des points
router.post('/echanger', echangerRecompense);

// GET  /api/fidelite/programmes  — lister les paliers et récompenses disponibles
router.get('/programmes', getProgrammes);

module.exports = router;
