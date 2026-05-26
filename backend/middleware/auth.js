/**
 * ==============================================================================
 * FICHIER : middleware/auth.js
 * RÔLE    : Middleware gérant l'authentification JWT, l'extraction des rôles et l'autorisation d'accès
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const jwt = require('jsonwebtoken');
const Utilisateur = require('../models/Utilisateur');

// protect: vérifie le token JWT et charge l'utilisateur
exports.protect = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer'))
    token = req.headers.authorization.split(' ')[1];

  if (!token)
    return res.status(401).json({ success: false, message: 'Non autorisé, token manquant' });

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await Utilisateur.findById(decoded.id)
      .select('-motDePasse')
      .populate('agence');

    if (!req.user)
      return res.status(401).json({ success: false, message: 'Utilisateur non trouvé' });

    if (req.user.role === 'admin' && req.user.status && req.user.status !== 'approved') {
      return res.status(403).json({
        success: false,
        message: req.user.status === 'pending'
          ? 'Votre compte admin est en attente d\'approbation'
          : 'Votre compte admin a été rejeté'
      });
    }

    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Token invalide ou expiré' });
  }
};

// authorize: vérifie que le rôle est dans la liste autorisée
exports.authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role))
    return res.status(403).json({
      success: false,
      message: `Rôle '${req.user.role}' non autorisé pour cette action`
    });
  next();
};

// optionalProtect: charge l'utilisateur si token présent, sinon continue
exports.optionalProtect = async (req, res, next) => {
  let token;
  if (req.headers.authorization?.startsWith('Bearer'))
    token = req.headers.authorization.split(' ')[1];

  if (!token) return next(); // pas de token → on continue sans user

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    req.user = await Utilisateur.findById(decoded.id)
      .select('-motDePasse')
      .populate('agence');
    next();
  } catch {
    next(); // token invalide → on continue sans user
  }
};

// filterByAgence: filtre automatique par agence pour les admins
exports.filterByAgence = (Model, agenceField = 'agence') => {
  return async (req, res, next) => {
    if (req.user.role === 'superadmin') return next();

    if (req.user.role === 'admin') {
      if (!req.user.agence) {
        return res.status(403).json({
          success: false,
          message: 'Admin non assigné à une agence — contactez le superadmin'
        });
      }
      if (!req.query[agenceField]) {
        req.query[agenceField] = req.user.agence._id || req.user.agence;
      }
    }

    next();
  };
};

//  checkAgenceOwnership: vérifie qu'un admin ne modifie que ses ressources
exports.checkAgenceOwnership = (Model, resourceIdParam = 'id') => {
  return async (req, res, next) => {
    if (req.user.role === 'superadmin') return next();

    if (req.user.role === 'admin') {
      try {
        const resource = await Model.findById(req.params[resourceIdParam]);

        if (!resource) {
          return res.status(404).json({ success: false, message: 'Ressource non trouvée' });
        }

        const resourceAgenceId = resource.agence?._id || resource.agence;
        const userAgenceId = req.user.agence?._id || req.user.agence;

        if (!userAgenceId) {
          return res.status(403).json({
            success: false,
            message: 'Admin non assigné à une agence'
          });
        }

        if (resourceAgenceId?.toString() !== userAgenceId.toString()) {
          return res.status(403).json({
            success: false,
            message: 'Vous ne pouvez modifier que les ressources de votre agence'
          });
        }
      } catch (err) {
        return res.status(500).json({ success: false, message: err.message });
      }
    }

    next();
  };
};