/**
 * ==============================================================================
 * FICHIER : constants/categoryMapping.js
 * RÔLE    : Mapping complet et précis marques/modèles → catégories véhicules
 * CRÉÉ LE : 28/05/2026
 * AUTEUR  : GitHub Copilot
 * ==============================================================================
 */

/**
 * Mapping détaillé des modèles vers catégories
 * Maintient la précision et facilite les mises à jour
 */
const CATEGORY_MAPPING = {
  // ─── SUV ──────────────────────────────────────────────────────────────────
  'creta': 'SUV',
  'seltos': 'SUV',
  'xuv500': 'SUV',
  'duster': 'SUV',
  'captur': 'SUV',
  'qashqai': 'SUV',
  'juke': 'SUV',
  'rogue': 'SUV',
  'tahoe': 'SUV',
  'traverse': 'SUV',
  'equinox': 'SUV',
  'cherokee': 'SUV',
  'wrangler': 'SUV',
  'grand cherokee': 'SUV',
  'range rover': 'SUV',
  'discovery': 'SUV',
  'evoque': 'SUV',
  'sportage': 'SUV',
  'sorento': 'SUV',
  'telluride': 'SUV',
  'tucson': 'SUV',
  'santa fe': 'SUV',
  'kona': 'SUV',
  'venue': 'SUV',
  'cx3': 'SUV',
  'cx5': 'SUV',
  'cx9': 'SUV',
  'tiguan': 'SUV',
  'touareg': 'SUV',
  'q5': 'SUV',
  'q7': 'SUV',
  'x1': 'SUV',
  'x3': 'SUV',
  'x5': 'SUV',
  'x7': 'SUV',
  'glc': 'SUV',
  'gle': 'SUV',
  'glb': 'SUV',
  'ix35': 'SUV',
  'i-pace': 'SUV',
  'f-pace': 'SUV',
  'ecosport': 'SUV',
  'endeavour': 'SUV',

  // ─── Berline ──────────────────────────────────────────────────────────────
  'accord': 'Berline',
  'excel': 'Berline',
  'elantra': 'Berline',
  'sonata': 'Berline',
  'optima': 'Berline',
  'cerato': 'Berline',
  'forte': 'Berline',
  'altima': 'Berline',
  'maxima': 'Berline',
  'corolla': 'Berline',
  'camry': 'Berline',
  'avensis': 'Berline',
  'prius': 'Berline',
  'verna': 'Berline',
  'fusion': 'Berline',
  'mondeo': 'Berline',
  'passat': 'Berline',
  'jetta': 'Berline',
  'i40': 'Berline',
  'xe': 'Berline',
  'xf': 'Berline',
  '330i': 'Berline',
  '530i': 'Berline',
  '740i': 'Berline',
  'm340i': 'Berline',
  'm440i': 'Berline',
  'a4': 'Berline',
  'a6': 'Berline',
  'c-class': 'Berline',
  'e-class': 'Berline',
  's-class': 'Berline',

  // ─── Compacte ─────────────────────────────────────────────────────────────
  'civic': 'Compacte',
  'amaze': 'Compacte',
  'city': 'Compacte',
  'accent': 'Compacte',
  'i30': 'Compacte',
  'swift': 'Compacte',
  'dzire': 'Compacte',
  'baleno': 'Compacte',
  'glanza': 'Compacte',
  'etios': 'Compacte',
  'sentra': 'Compacte',
  'almera': 'Compacte',
  'sunny': 'Compacte',
  'versa': 'Compacte',
  'march': 'Compacte',
  'golf': 'Compacte',
  'polo': 'Citadine',
  'i20': 'Citadine',
  'fiesta': 'Compacte',
  'focus': 'Compacte',
  'aspire': 'Compacte',

  // ─── Citadine ─────────────────────────────────────────────────────────────
  'micra': 'Citadine',
  'yaris': 'Citadine',
  'celerio': 'Citadine',
  'ignis': 'Citadine',
  'alto': 'Citadine',
  'i10': 'Citadine',
  'getz': 'Citadine',
  'up': 'Citadine',
  'figo': 'Citadine',

  // ─── Monospace / Familiale ────────────────────────────────────────────────
  'innova': 'Monospace',
  'scenic': 'Monospace',
  'picasso': 'Monospace',
  'touran': 'Monospace',
  'ertiga': 'Monospace',
  'freestyle': 'Monospace',

  // ─── Utilitaire / Cargo ───────────────────────────────────────────────────
  'caddy': 'Utilitaire',
  'transporter': 'Utilitaire',
  'crafter': 'Utilitaire',

  // ─── Pickup ───────────────────────────────────────────────────────────────
  'fortuner': 'Pickup',
  'bolero': 'Pickup',

  // ─── Sportive / Coupé ─────────────────────────────────────────────────────
  'mustang': 'Sportive',
  'tt': 'Sportive',
  'scirocco': 'Sportive',

  // ─── Luxe ─────────────────────────────────────────────────────────────────
  'a8': 'Luxe',
  'xj': 'Luxe',
  'audi rs': 'Luxe',
};

/**
 * Catégories disponibles avec ordre de priorité
 */
const VEHICLE_CATEGORIES = [
  'SUV',
  'Berline',
  'Compacte',
  'Citadine',
  'Monospace',
  'Utilitaire',
  'Pickup',
  'Sportive',
  'Luxe',
  'Économique',
  'Inconnue',
];

/**
 * Heuristiques par tarif journalier (TND)
 */
const TARIF_HEURISTICS = {
  'Luxe': { min: 250 },
  'Berline': { min: 150, max: 250 },
  'SUV': { min: 130, max: 250 },
  'Compacte': { min: 80, max: 150 },
  'Citadine': { min: 50, max: 100 },
  'Économique': { min: 0, max: 80 },
};

/**
 * Heuristiques par nombre de places
 */
const PLACES_HEURISTICS = {
  'Monospace': { min: 6 },
  'Utilitaire': { min: 2 },
};

module.exports = {
  CATEGORY_MAPPING,
  VEHICLE_CATEGORIES,
  TARIF_HEURISTICS,
  PLACES_HEURISTICS,
};
