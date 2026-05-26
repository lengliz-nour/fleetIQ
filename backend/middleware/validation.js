/**
 * ==============================================================================
 * FICHIER : middleware/validation.js
 * RÔLE    : Middleware validant les données d'entrée des requêtes HTTP (corps, query, params) avec Joi/Custom
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

/**
 * FleetIQ — Input Validation Middleware
 * Using express-validator (already in package.json)
 */
 
const { body, param, query, validationResult } = require('express-validator');
 
// ─── Helper: run validation and return errors ────────────────────────────────
exports.validate = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: 'Données invalides',
      errors: errors.array().map(e => ({ field: e.path, message: e.msg }))
    });
  }
  next();
};
 
// ─── Auth Validators ─────────────────────────────────────────────────────────
exports.validateRegister = [
  body('nom')
    .trim().notEmpty().withMessage('Le nom est requis')
    .isLength({ min: 2, max: 50 }).withMessage('Le nom doit contenir entre 2 et 50 caractères'),
 
  body('prenom')
    .trim().notEmpty().withMessage('Le prénom est requis')
    .isLength({ min: 2, max: 50 }).withMessage('Le prénom doit contenir entre 2 et 50 caractères'),
 
  body('email')
    .trim().notEmpty().withMessage("L'email est requis")
    .isEmail().withMessage('Email invalide')
    .normalizeEmail(),
 
  body('motDePasse').optional()
    .isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
 
  body('password').optional()
    .isLength({ min: 6 }).withMessage('Le mot de passe doit contenir au moins 6 caractères'),
 
  body('telephone')
    .optional()
    .matches(/^[+\d\s\-()]{7,20}$/).withMessage('Numéro de téléphone invalide'),
 
  body('numPermis')
    .optional()
    .isLength({ min: 5, max: 20 }).withMessage('Numéro de permis invalide'),
];
 

exports.validateLogin = [
  body('email')
    .trim().notEmpty().withMessage("L'email est requis")
    .isEmail().withMessage('Email invalide')
    .normalizeEmail(),
 

  body().custom((body) => {
    const mdp = body.motDePasse || body.password;
    if (!mdp || mdp.trim() === '') {
      throw new Error('Le mot de passe est requis');
    }
    if (mdp.length < 6) {
      throw new Error('Le mot de passe doit contenir au moins 6 caractères');
    }
    return true;
  }),
];
 
exports.validateUpdateProfile = [
  body('nom')
    .optional()
    .trim().isLength({ min: 2, max: 50 }).withMessage('Nom invalide'),
 
  body('prenom')
    .optional()
    .trim().isLength({ min: 2, max: 50 }).withMessage('Prénom invalide'),
 
  body('telephone')
    .optional()
    .matches(/^[+\d\s\-()]{7,20}$/).withMessage('Numéro de téléphone invalide'),
];
 
// ─── Reservation Validators ──────────────────────────────────────────────────
exports.validateCreateReservation = [
  body('vehicule')
    .notEmpty().withMessage('vehicule est requis')
    .isMongoId().withMessage('vehicule invalide'),
 
  body('dateDeb')
    .notEmpty().withMessage('La date de début est requise')
    .isISO8601().withMessage('Date de début invalide (format: YYYY-MM-DD)')
    .custom((val) => {
      const todayUTC = new Date();
      todayUTC.setUTCHours(0, 0, 0, 0);
      const valUTC = new Date(val);
      valUTC.setUTCHours(0, 0, 0, 0);
      if (valUTC < todayUTC) {
        throw new Error('La date de début ne peut pas être dans le passé');
      }
      return true;
    }),
 
  body('dateFin')
    .notEmpty().withMessage('La date de fin est requise')
    .isISO8601().withMessage('Date de fin invalide (format: YYYY-MM-DD)')
    .custom((val, { req }) => {
      if (new Date(val) <= new Date(req.body.dateDeb)) {
        throw new Error('La date de fin doit être après la date de début');
      }
      return true;
    }),
 
  body('agenceDepart')
    .notEmpty().withMessage('agenceDepart est requis')
    .isMongoId().withMessage('agenceDepart invalide'),
 
  body('agenceRetour')
    .optional()
    .isMongoId().withMessage('agenceRetour invalide'),
 
  body('notes')
    .optional()
    .isLength({ max: 500 }).withMessage('Notes trop longues (max 500 caractères)'),
];
 
exports.validatePaiement = [
  body('methode')
    .notEmpty().withMessage('La méthode de paiement est requise')
    .isIn(['carte', 'virement', 'especes', 'konnect']).withMessage('Méthode invalide (carte, virement, especes, konnect)'),
];
 
// ─── Vehicle Validators ──────────────────────────────────────────────────────
exports.validateCreateVehicule = [
  body('marque')
    .trim().notEmpty().withMessage('La marque est requise')
    .isLength({ max: 50 }).withMessage('Marque trop longue'),
 
  body('modele')
    .trim().notEmpty().withMessage('Le modèle est requis')
    .isLength({ max: 50 }).withMessage('Modèle trop long'),
 
  body('annee')
    .notEmpty().withMessage("L'année est requise")
    .isInt({ min: 2000, max: new Date().getFullYear() + 1 })
    .withMessage(`Année invalide (2000 - ${new Date().getFullYear() + 1})`),
 
  body('tarifJour')
    .notEmpty().withMessage('Le tarif journalier est requis')
    .isFloat({ min: 1, max: 10000 }).withMessage('Tarif invalide (1 - 10000 TND)'),
 
  body('categorie')
    .notEmpty().withMessage('La catégorie est requise')
    .isIn(['economique', 'compacte', 'SUV', 'luxe', 'utilitaire']).withMessage('Catégorie invalide'),
 
  body('carburant')
    .notEmpty().withMessage('Le carburant est requis')
    .isIn(['essence', 'diesel', 'electrique', 'hybride']).withMessage('Type de carburant invalide'),
 
  body('transmission')
    .notEmpty().withMessage('La transmission est requise')
    .isIn(['manuelle', 'automatique']).withMessage('Transmission invalide'),
 
  body('agence')
    .notEmpty().withMessage("L'agence est requise")
    .isMongoId().withMessage('agence ID invalide'),
 
  body('immatriculation')
    .trim().notEmpty().withMessage("L'immatriculation est requise"),
];
 
// ─── Incident Validators ─────────────────────────────────────────────────────
exports.validateCreateIncident = [
  body('vehiculeId')
    .notEmpty().withMessage('vehiculeId est requis')
    .isMongoId().withMessage('vehiculeId invalide'),
 
  body('reservationId')
    .notEmpty().withMessage('reservationId est requis')
    .isMongoId().withMessage('reservationId invalide'),
 
  body('type')
    .notEmpty().withMessage("Le type d'incident est requis")
    .isIn(['accident', 'collision', 'panne', 'rayure', 'retard', 'autre']).withMessage('Type invalide'),
 
  body('description')
    .trim().notEmpty().withMessage('La description est requise')
    .isLength({ min: 10, max: 1000 }).withMessage('Description entre 10 et 1000 caractères'),
];
 
// ─── Param Validators ────────────────────────────────────────────────────────
exports.validateMongoId = [
  param('id')
    .isMongoId().withMessage('ID invalide'),
];
 