/**
 * ==============================================================================
 * FICHIER : routes/relocations.js
 * RÔLE    : Contient la logique applicative pour le module relocations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/relocationController');
const { protect, authorize } = require('../middleware/auth');

router.get('/stats', protect, authorize('admin', 'superadmin'), ctrl.getStats);
router.get('/suggest-return', protect, ctrl.suggestOptimizedReturn);
router.get('/opportunities', protect, ctrl.getRelocationOpportunities);
router.get('/map', protect, ctrl.getAgencesMap);
router.post('/generer', protect, authorize('admin', 'superadmin'), ctrl.genererSuggestions);
router.get('/suggestions', protect, authorize('admin', 'superadmin'), ctrl.getSuggestions);
router.post('/:id/mission', protect, authorize('admin', 'superadmin'), ctrl.creerMission);
router.get('/missions', protect, authorize('admin', 'superadmin'), ctrl.getMissions);
router.put('/missions/:id/statut', protect, authorize('admin', 'superadmin'), ctrl.updateMissionStatut);
router.put('/missions/:id/terminer', protect, authorize('admin', 'superadmin'), ctrl.terminerMission);

module.exports = router;
