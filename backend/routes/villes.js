/**
 * ==============================================================================
 * FICHIER : routes/villes.js
 * RÔLE    : Contient la logique applicative pour le module villes
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const Ville = require('../models/Ville');
const { protect, authorize } = require('../middleware/auth');

// Important: les routes statiques doivent rester avant les routes dynamiques.

// GET /api/villes - liste toutes les villes actives.
router.get('/', async (req, res) => {
  try {
    const villes = await Ville.find({ active: true }).sort('nom');
    res.json({ success: true, data: villes });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/villes/frais-one-way?depart=Tunis&arrivee=Sfax
router.get('/frais-one-way', async (req, res) => {
  try {
    const { depart, arrivee } = req.query;
    if (!depart || !arrivee) {
      return res.status(400).json({ success: false, message: 'depart et arrivee requis' });
    }

    if (depart === arrivee) {
      return res.json({ success: true, fraisOneWay: 0, distance: 0, depart, arrivee });
    }

    const fraisOneWay = await Ville.calculerFraisOneWay(depart, arrivee);
    const [vDep, vArr] = await Promise.all([
      Ville.findOne({ nom: depart }),
      Ville.findOne({ nom: arrivee }),
    ]);
    const distance = vDep && vArr ? vDep.distanceVers(vArr) : null;

    res.json({ success: true, fraisOneWay, distance, depart, arrivee });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/villes/stats - statistiques par ville pour le tableau admin.
router.get('/stats', protect, authorize('admin', 'superadmin'), async (req, res) => {
  try {
    const Vehicule = require('../models/Vehicule');
    const villes = await Ville.find({ active: true });
    const stats = [];

    for (const v of villes) {
      const [total, disponibles] = await Promise.all([
        Vehicule.countDocuments({ villeActuelle: v.nom }),
        Vehicule.countDocuments({ villeActuelle: v.nom, statut: 'disponible' }),
      ]);

      stats.push({
        ville: v.nom,
        code: v.code,
        region: v.region,
        total,
        disponibles,
        enLocation: total - disponibles,
        tauxDispo: total > 0 ? Math.round((disponibles / total) * 100) : 0,
      });
    }

    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// GET /api/villes/:villeNom/vehicules - vehicules disponibles dans une ville.
router.get('/:villeNom/vehicules', async (req, res) => {
  try {
    const Agence = require('../models/Agence');
    const Vehicule = require('../models/Vehicule');
    const agences = await Agence.find({ ville: req.params.villeNom });
    const agenceIds = agences.map(a => a._id);

    const vehicules = await Vehicule.find({
      $or: [
        { agenceActuelle: { $in: agenceIds } },
        { agence: { $in: agenceIds }, agenceActuelle: null },
      ],
      statut: 'disponible',
    }).populate('agence', 'nom ville telephone');

    res.json({ success: true, count: vehicules.length, data: vehicules });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// POST /api/villes - creation reservee au superadmin.
router.post('/', protect, authorize('superadmin'), async (req, res) => {
  try {
    const ville = await Ville.create(req.body);
    res.status(201).json({ success: true, data: ville });
  } catch (err) {
    res.status(400).json({ success: false, message: err.message });
  }
});

// DELETE /api/villes/:id - desactive une ville sans supprimer son historique.
router.delete('/:id', protect, authorize('superadmin'), async (req, res) => {
  try {
    await Ville.findByIdAndUpdate(req.params.id, { active: false });
    res.json({ success: true, message: 'Ville desactivee' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

module.exports = router;
