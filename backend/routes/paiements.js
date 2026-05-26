/**
 * ==============================================================================
 * FICHIER : routes/paiements.js
 * RÔLE    : Contient la logique applicative pour le module paiements
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect, authorize } = require('../middleware/auth');
const {
  getAllPaiements,
  getPaiementById,
  createPaiement,
  rembourserPaiement,
  updateStatutPaiement,
  getStatsPaiements,
  getMesPaiements,
} = require('../controllers/paiementController');

// Stats - admin only
router.get('/stats', protect, authorize('admin', 'superadmin'), getStatsPaiements);

// Current user payments
router.get('/mes-paiements', protect, getMesPaiements);

// All payments - admin only
router.get('/', protect, authorize('admin', 'superadmin'), getAllPaiements);

// Single payment
router.get('/:id', protect, getPaiementById);

// Create payment
router.post('/', protect, createPaiement);

// Refund payment - admin only
router.put('/:id/rembourser', protect, authorize('admin', 'superadmin'), rembourserPaiement);

// Update status - admin only
router.put('/:id/statut', protect, authorize('admin', 'superadmin'), updateStatutPaiement);

module.exports = router;
