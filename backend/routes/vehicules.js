/**
 * ==============================================================================
 * FICHIER : routes/vehicules.js
 * RÔLE    : Contient la logique applicative pour le module vehicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/vehiculeController');
const { protect, authorize, optionalProtect } = require('../middleware/auth');
const { validateCreateVehicule, validateMongoId, validate } = require('../middleware/validation');

// Enums
router.get('/enums', (req, res) => {
  res.json({
    success: true,
    categories:    ['economique', 'compacte', 'berline', 'SUV', 'luxe', 'utilitaire'],
    transmissions: ['manuelle', 'automatique'],
    statuts: [
      'disponible',
      'reserve',
      'louee',
      'en_maintenance',
      'en_transfert',
      'hors_service'
    ],
    carburants:    ['essence', 'diesel', 'electrique', 'hybride'],
  });
});

// Public

//  optionalProtect: si admin → filtre par agence automatiquement
router.get('/stats/flotte', protect, authorize('admin', 'superadmin'), ctrl.getFleetStats);
router.get('/disponibles', optionalProtect, ctrl.getDisponibles);
router.get('/categorie/:categorie', optionalProtect, ctrl.getByCategorie);
router.get('/',    optionalProtect, ctrl.getVehicules);
router.get('/:id', validateMongoId, validate, ctrl.getVehicule);

// Admin only
router.post('/',              protect, authorize('admin', 'superadmin'), validateCreateVehicule, validate, ctrl.createVehicule);
router.put('/:id',            protect, authorize('admin', 'superadmin'), validateMongoId, validate, ctrl.updateVehicule);
router.delete('/:id',         protect, authorize('admin', 'superadmin'), validateMongoId, validate, ctrl.deleteVehicule);
router.get('/:id/historique', protect, authorize('admin', 'superadmin'), validateMongoId, validate, ctrl.getHistorique);

module.exports = router;
