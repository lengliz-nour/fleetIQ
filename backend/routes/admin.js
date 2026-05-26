/**
 * ==============================================================================
 * FICHIER : routes/admin.js
 * RÔLE    : Contient la logique applicative pour le module admin
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const { validateMongoId, validate } = require('../middleware/validation');

// All routes require superadmin role
router.use(protect, authorize('superadmin'));

// User management
router.get('/users', ctrl.getAllUsers);
router.get('/users/:id', validateMongoId, validate, ctrl.getUser);
router.post('/users', ctrl.createAdmin);
router.put('/users/:id', validateMongoId, validate, ctrl.updateUser);
router.put('/users/:id/assign-agence', validateMongoId, validate, ctrl.assignAgence);
router.delete('/users/:id', validateMongoId, validate, ctrl.deleteUser);

// Admin requests (pending approval)
router.get('/requests', ctrl.getPendingRequests);
router.put('/requests/:id/approve', validateMongoId, validate, ctrl.approveRequest);
router.put('/requests/:id/reject', validateMongoId, validate, ctrl.rejectRequest);

// System stats
router.get('/stats/overview', ctrl.getSystemOverview);

module.exports = router;
