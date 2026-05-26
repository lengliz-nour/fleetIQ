/**
 * ==============================================================================
 * FICHIER : routes/fleet.js
 * RÔLE    : Contient la logique applicative pour le module fleet
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const fleet = require('../controllers/fleetController');

router.get('/audit', protect, authorize('admin', 'superadmin'), fleet.listAudit);

router.get('/notifications', protect, authorize('admin', 'superadmin'), fleet.listNotifications);
router.patch('/notifications/lire-tout', protect, authorize('admin', 'superadmin'), fleet.markAllNotificationsRead);
router.patch('/notifications/:id/lu', protect, authorize('admin', 'superadmin'), fleet.markNotificationRead);

module.exports = router;
