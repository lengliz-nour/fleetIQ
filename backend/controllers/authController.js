/**
 * ==============================================================================
 * FICHIER : controllers/authController.js
 * RÔLE    : Contrôleur gérant l'authentification, l'inscription et la gestion de session utilisateur
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const jwt = require('jsonwebtoken');
const Utilisateur = require('../models/Utilisateur');
const NotificationService = require('../services/notificationService');
const logger = require('../config/logger');

const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRE || '7d' });

// Refresh secret obligatoire en production. En développement, valeur dérivée si absent (avec avertissement).
if (!process.env.JWT_REFRESH_SECRET) {
  if (process.env.NODE_ENV === 'test') {
    process.env.JWT_REFRESH_SECRET =
      process.env.JWT_REFRESH_SECRET || 'test_jwt_refresh_secret';
  } else if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_REFRESH_SECRET must be defined in .env');
  } else if (process.env.JWT_SECRET) {
    logger.warn('JWT_REFRESH_SECRET missing; using derived development refresh secret');
    process.env.JWT_REFRESH_SECRET = `${process.env.JWT_SECRET}_refresh_dev`;
  } else {
    throw new Error(
      'Definissez JWT_SECRET et JWT_REFRESH_SECRET dans votre fichier .env (voir .env.example).'
    );
  }
}

const generateRefreshToken = (id) =>
  jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, { expiresIn: '30d' });

/**
 * Formate les données utilisateur pour le retour API.
 * @param {Object} user - Document Mongoose Utilisateur
 * @returns {Object} Objet contenant les champs publics de l'utilisateur
 */
const userPayload = (user) => ({
  id: user._id,
  nom: user.nom,
  prenom: user.prenom,
  email: user.email,
  role: user.role,
  status: user.status,
  agence: user.agence,
  telephone: user.telephone,
  numPermis: user.numPermis,
  points: user.fidelite?.points || 0,
  niveau: user.fidelite?.niveau || 'Bronze',
  fidelite: user.fidelite,
  preferences: user.getPreferences ? user.getPreferences() : user.preferences,
});

/**
 * Inscription d'un nouveau compte client.
 * @route POST /api/auth/register
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Utilisateur créé avec tokens
 * @returns {Object} 400 - Erreur de validation
 * @returns {Object} 500 - Erreur serveur
 */
exports.register = async (req, res) => {
  try {
    const { nom, prenom, email, motDePasse, password, telephone, numPermis } = req.body;
    const mdp = motDePasse || password;

    if (!mdp) {
      return res.status(400).json({ success: false, message: 'Le mot de passe est requis' });
    }

    const exists = await Utilisateur.findOne({ email });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Email deja utilise' });
    }

    const user = await Utilisateur.create({
      nom,
      prenom,
      email,
      motDePasse: mdp,
      telephone,
      numPermis,
      role: 'client',
      status: 'approved',
    });

    const refreshToken = generateRefreshToken(user._id);
    await Utilisateur.findByIdAndUpdate(user._id, { $push: { refreshTokens: refreshToken } });

    res.status(201).json({
      success: true,
      token: generateToken(user._id),
      refreshToken,
      user: userPayload(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Soumission d'une demande de compte administrateur.
 * Cette demande devra être approuvée par un superadmin.
 * @route POST /api/auth/request-admin
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Demande envoyée
 * @returns {Object} 400 - Champs manquants ou email existant
 */
exports.requestAdmin = async (req, res) => {
  try {
    const { nom, prenom, email, motDePasse, telephone, agenceId, agenceNom, message } = req.body;
    if (!nom || !prenom || !email || !motDePasse || !agenceId) {
      return res.status(400).json({ success: false, message: 'Champs requis manquants' });
    }

    const exists = await Utilisateur.findOne({ email });
    if (exists) {
      return res.status(400).json({ success: false, message: 'Email deja utilise' });
    }

    await Utilisateur.create({
      nom,
      prenom,
      email,
      motDePasse,
      telephone,
      role: 'admin',
      status: 'pending',
      adminRequest: { agenceId, agenceNom, message, requestedAt: new Date() },
    });

    // L'echec d'envoi email ne doit pas bloquer la demande admin.
    try {
      const superadmins = await Utilisateur.find({ role: 'superadmin' }).select('email prenom');
      for (const sa of superadmins) {
        await NotificationService.sendAdminRequestNotification(sa, { nom, prenom, email, agenceNom });
      }
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: 'Demande envoyee. Le super admin va examiner votre demande.',
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Authentification d'un utilisateur et génération des tokens JWT.
 * @route POST /api/auth/login
 * @param {Object} req - Objet de la requête Express (email, motDePasse)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Connexion réussie avec tokens
 * @returns {Object} 401 - Identifiants incorrects
 * @returns {Object} 403 - Compte admin en attente ou rejeté
 */
exports.login = async (req, res) => {
  try {
    const { email, motDePasse, password } = req.body;
    const mdp = motDePasse || password;

    if (!mdp) {
      return res.status(400).json({ success: false, message: 'Le mot de passe est requis' });
    }

    // Le mot de passe est masque par defaut; on le demande explicitement pour bcrypt.
    const user = await Utilisateur.findOne({ email }).select('+motDePasse').populate('agence', 'nom ville');

    if (!user || !(await user.matchPassword(mdp))) {
      return res.status(401).json({ success: false, message: 'Email ou mot de passe incorrect' });
    }

    if (user.role === 'admin' && user.status === 'pending') {
      return res.status(403).json({
        success: false,
        pending: true,
        message: "Votre demande est en attente d'approbation par le super admin.",
      });
    }

    if (user.role === 'admin' && user.status === 'rejected') {
      return res.status(403).json({
        success: false,
        rejected: true,
        message: "Votre demande a ete rejetee. Contactez l'administrateur.",
      });
    }

    const refreshToken = generateRefreshToken(user._id);
    await Utilisateur.findByIdAndUpdate(user._id, { $push: { refreshTokens: refreshToken } });

    res.json({
      success: true,
      token: generateToken(user._id),
      refreshToken,
      user: userPayload(user),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Renouvellement du token d'accès via le refresh token.
 * Vérifie que le token n'a pas été révoqué à la déconnexion.
 * @route POST /api/auth/refresh
 * @param {Object} req - Objet de la requête Express (refreshToken)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Nouveau token d'accès généré
 * @returns {Object} 401 - Refresh token invalide, expiré, manquant ou révoqué
 */
exports.refreshToken = async (req, res) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken) {
      return res.status(401).json({ success: false, message: 'Refresh token manquant' });
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    const user = await Utilisateur.findById(decoded.id).populate('agence', 'nom ville');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Utilisateur non trouve' });
    }

    if (!user.refreshTokens || !user.refreshTokens.includes(refreshToken)) {
      return res.status(401).json({ success: false, message: 'Refresh token revoque ou invalide' });
    }

    res.json({ success: true, token: generateToken(user._id), user: userPayload(user) });
  } catch (err) {
    res.status(401).json({ success: false, message: 'Refresh token invalide ou expire' });
  }
};

/**
 * Récupération du profil de l'utilisateur connecté.
 * @route GET /api/auth/me
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Profil de l'utilisateur
 */
exports.getMe = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.user._id)
      .select('-motDePasse')
      .populate('agence', 'nom ville');

    res.json({ success: true, user: userPayload(user) });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Mise à jour des informations de base du profil (nom, prénom, téléphone).
 * @route PUT /api/auth/update
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Profil mis à jour
 */
exports.updateProfile = async (req, res) => {
  try {
    const { nom, prenom, telephone } = req.body;
    const user = await Utilisateur.findByIdAndUpdate(
      req.user._id,
      { nom, prenom, telephone },
      { new: true, runValidators: true }
    ).select('-motDePasse').populate('agence', 'nom ville');

    res.json({ success: true, user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Mise à jour du mot de passe de l'utilisateur.
 * @route PUT /api/auth/update-password
 * @param {Object} req - Objet de la requête Express (currentPassword, newPassword)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Mot de passe modifié avec succès
 * @returns {Object} 400 - Mots de passe manquants
 * @returns {Object} 401 - Ancien mot de passe incorrect
 */
exports.updatePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Les mots de passe sont requis' });
    }

    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit contenir au moins 8 caractères'
      });
    }


    const user = await Utilisateur.findById(req.user._id).select('+motDePasse');
    if (!(await user.matchPassword(currentPassword))) {
      return res.status(401).json({ success: false, message: 'Mot de passe actuel incorrect' });
    }

    // Validation minimale de la force du mot de passe (évite les mots de passe trop courts)
    if (String(newPassword).length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Le mot de passe doit contenir au moins 8 caractères'
      });
    }

    user.motDePasse = newPassword;
    await user.save();

    res.json({ success: true, message: 'Mot de passe mis à jour avec succès' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Déconnexion et révocation du refresh token.
 * Invalide le refresh token pour empêcher son réutilisation.
 * @route POST /api/auth/logout
 * @param {Object} req - Objet de la requête Express (body: refreshToken)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Déconnexion réussie
 */
exports.logout = async (req, res) => {
  try {
    const { refreshToken } = req.body;

    if (refreshToken && req.user) {
      await Utilisateur.findByIdAndUpdate(
        req.user._id,
        { $pull: { refreshTokens: refreshToken } }
      );
    }

    res.json({ success: true, message: 'Déconnexion réussie' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
