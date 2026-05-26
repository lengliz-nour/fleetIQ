/**
 * ==============================================================================
 * FICHIER : routes/userRoutes.js
 * RÔLE    : Contient la logique applicative pour le module userRoutes
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth');
const Utilisateur = require('../models/Utilisateur');

const defaultPreferences = {
  language: 'fr',
  theme: 'light',
  notifications: {
    email: true,
    push: true,
    sms: false,
  },
  emailNotifications: true,
  newsletter: false,
};
const allowedLanguages = new Set(['fr', 'ar', 'en']);

// Retourne les preferences de l'utilisateur connecte.
router.get('/preferences', protect, async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.user._id).select('preferences');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouve',
      });
    }

    res.json({
      success: true,
      data: {
        ...defaultPreferences,
        ...(user.preferences || {}),
      },
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// Met a jour uniquement les champs de preferences autorises.
router.put('/preferences', protect, async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.user._id).select('preferences');

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'Utilisateur non trouve',
      });
    }

    if (!user.preferences) user.preferences = {};

    const allowedFields = ['language', 'theme', 'notifications', 'emailNotifications', 'newsletter'];
    if (req.body.language !== undefined && !allowedLanguages.has(req.body.language)) {
      return res.status(400).json({
        success: false,
        message: 'Langue non supportee',
      });
    }

    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) {
        user.preferences[field] = req.body[field];
      }
    });

    await user.save();

    res.json({
      success: true,
      data: {
        ...defaultPreferences,
        ...user.preferences,
      },
      message: 'Preferences mises a jour avec succes',
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      message: err.message,
    });
  }
});

// Endpoint simple utilise par les tests de disponibilite des routes users.
router.get('/test', (req, res) => {
  res.json({ success: true, message: 'Route users disponible' });
});

module.exports = router;
