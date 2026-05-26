/**
 * ==============================================================================
 * FICHIER : routes/stats.js
 * RÔLE    : Contient la logique applicative pour le module stats
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/statsController');
const { protect, authorize } = require('../middleware/auth');

// Les routes statiques restent avant les routes dynamiques.
router.get('/',                 protect, authorize('admin', 'superadmin'), ctrl.getDashboard);
router.get('/dashboard',        protect, authorize('admin', 'superadmin'), ctrl.getDashboard);
router.get('/ai-dashboard',     protect, authorize('admin', 'superadmin'), ctrl.getAIDashboard);
router.get('/clients/:id',      protect, ctrl.getClientStats);
router.get('/decision-engine',  protect, authorize('admin', 'superadmin'), ctrl.getDecisionEngine);
router.post('/simulate',                protect, authorize('admin', 'superadmin'), ctrl.simulateDemand);
router.post('/simulate-fleet-scenarios', protect, authorize('admin', 'superadmin'), ctrl.simulateFleetScenarios);
router.get('/fleet-reporting',         protect, authorize('admin', 'superadmin'), ctrl.getFleetReporting);
router.get('/demand-graph',             protect, authorize('admin', 'superadmin'), ctrl.getDemandGraph);

module.exports = router;
