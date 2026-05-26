/**
 * ==============================================================================
 * FICHIER : routes/agences.js
 * RÔLE    : Contient la logique applicative pour le module agences
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

// routes/agences.js
const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/agenceController');
const { protect, authorize } = require('../middleware/auth');

router.get('/villes', ctrl.getVilles);
router.get('/', ctrl.getAgences);
router.get('/:id', ctrl.getAgence);
router.get('/:id/vehicules', ctrl.getVehiculesAgence);
router.post('/', protect, authorize('superadmin'), ctrl.createAgence);
router.put('/:id', protect, authorize('superadmin', 'admin'), ctrl.updateAgence);
router.delete('/:id', protect, authorize('superadmin'), ctrl.deleteAgence);

module.exports = router;
