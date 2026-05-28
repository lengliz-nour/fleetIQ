/**
 * ==============================================================================
 * FICHIER : middleware/validators/recommendationValidator.js
 * RÔLE    : Validation des requêtes liées aux recommandations personnalisées
 * CRÉÉ LE : 28/05/2026
 * AUTEUR  : GitHub Copilot
 * ==============================================================================
 */

const { query } = require('express-validator');
const { validate } = require('../../middleware/validation');

exports.validatePersonalizedRecommendationsQuery = [
  query('budget')
    .optional({ checkFalsy: true })
    .isFloat({ gt: 0 })
    .withMessage('budget doit être un nombre strictement positif'),

  query('passagers')
    .optional({ checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage('passagers doit être un entier positif'),

  query('page')
    .optional({ checkFalsy: true })
    .isInt({ min: 1 })
    .withMessage('page doit être un entier positif'),

  query('dateDebut')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('dateDebut doit être au format YYYY-MM-DD'),

  query('dateFin')
    .optional({ checkFalsy: true })
    .isISO8601()
    .withMessage('dateFin doit être au format YYYY-MM-DD')
    .custom((value, { req }) => {
      if (value && req.query.dateDebut && new Date(value) <= new Date(req.query.dateDebut)) {
        throw new Error('dateFin doit être postérieure à dateDebut');
      }
      return true;
    }),

  query('ville')
    .optional({ checkFalsy: true })
    .trim()
    .notEmpty()
    .withMessage('ville ne peut pas être vide'),

  query('categorie')
    .optional({ checkFalsy: true })
    .trim()
    .notEmpty()
    .withMessage('categorie ne peut pas être vide'),

  query('userLat')
    .optional({ checkFalsy: true })
    .isFloat()
    .withMessage('userLat doit être un nombre valide'),

  query('userLng')
    .optional({ checkFalsy: true })
    .isFloat()
    .withMessage('userLng doit être un nombre valide'),

  validate,
];
