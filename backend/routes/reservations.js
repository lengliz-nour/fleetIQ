/**
 * ==============================================================================
 * FICHIER : routes/reservations.js
 * RÔLE    : Contient la logique applicative pour le module reservations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/reservationController');
const { protect, authorize } = require('../middleware/auth');
const {
  validateCreateReservation,
  validatePaiement,
  validateMongoId,
  validate,
} = require('../middleware/validation');

// Client: creer une reservation.
router.post('/',
  protect,
  authorize('client'),
  validateCreateReservation,
  validate,
  ctrl.createReservation
);

router.post('/preview-impact',
  protect,
  authorize('client'),
  ctrl.previewReservationImpact
);

// Utilisateur connecte: liste filtree selon son role.
router.get('/',
  protect,
  ctrl.getReservations
);

// Utilisateur connecte: consulter une reservation par id.
router.get('/:id',
  protect,
  validateMongoId,
  validate,
  ctrl.getReservation
);

// Admin/superadmin: confirmer une reservation.
// Le controller valide lui-meme l'id pour retourner un message plus clair.
router.put('/:id/confirmer',
  protect,
  authorize('admin', 'superadmin'),
  ctrl.confirmerReservation
);

// Client ou admin: annuler une reservation autorisee.
router.put('/:id/annuler',
  protect,
  ctrl.annulerReservation
);

// Admin/superadmin: valider le retour du vehicule.
router.put('/:id/valider-retour',
  protect,
  authorize('admin', 'superadmin'),
  ctrl.validerRetour
);

// Client: effectuer un paiement lie a une reservation.
router.post('/:id/paiement',
  protect,
  validateMongoId,
  validatePaiement,
  validate,
  ctrl.effectuerPaiement
);

module.exports = router;
