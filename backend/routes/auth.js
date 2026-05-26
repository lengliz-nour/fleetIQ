/**
 * ==============================================================================
 * FICHIER : routes/auth.js
 * RÔLE    : Contient la logique applicative pour le module auth
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const router = express.Router();
const authCtrl = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { authRateLimit } = require('../middleware/security');
const {
  validateRegister,
  validateLogin,
  validateUpdateProfile,
  validate
} = require('../middleware/validation');

// Routes publiques
router.post('/register', authRateLimit, validateRegister, validate, authCtrl.register);
router.post('/login', authRateLimit, validateLogin, validate, authCtrl.login);
router.post('/refresh', authRateLimit, authCtrl.refreshToken);
router.post('/request-admin', authRateLimit, authCtrl.requestAdmin);

// Routes protégées
router.get('/me', protect, authCtrl.getMe);
router.get('/profile', protect, authCtrl.getMe);
router.put('/update', protect, validateUpdateProfile, validate, authCtrl.updateProfile);
router.put('/profile', protect, validateUpdateProfile, validate, authCtrl.updateProfile);
router.put('/update-password', protect, authCtrl.updatePassword);

// Déconnexion
router.post('/logout', protect, (req, res) => {
  res.status(200).json({ success: true, message: 'Déconnexion réussie' });
});

// Health check
router.get('/health', (req, res) => {
  res.status(200).json({ success: true, message: 'Auth service is running' });
});

module.exports = router;