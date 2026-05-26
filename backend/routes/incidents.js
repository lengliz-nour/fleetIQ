/**
 * ==============================================================================
 * FICHIER : routes/incidents.js
 * RÔLE    : Contient la logique applicative pour le module incidents
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/incidentController');
const { protect, authorize } = require('../middleware/auth');
const { validateCreateIncident, validateMongoId, validate } = require('../middleware/validation');

router.post('/',           protect, authorize('client'), validateCreateIncident, validate, ctrl.declarerIncident);
router.get('/',            protect, ctrl.getIncidents);
router.get('/:id',         protect, validateMongoId, validate, ctrl.getIncident);
router.put('/:id/traiter', protect, authorize('admin', 'superadmin'), validateMongoId, validate, ctrl.traiterIncident);

module.exports = router;
