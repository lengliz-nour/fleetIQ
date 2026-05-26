/**
 * ==============================================================================
 * FICHIER : routes/relocations.js
 * RÔLE    : Contient la logique applicative pour le module relocations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const router = require('./relocation');

// Alias de route pour conserver la logique existante.
// L'API expose désormais uniquement /api/relocations.
module.exports = router;
