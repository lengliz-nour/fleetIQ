/**
 * Helpers pour classifier les véhicules FleetIQ.
 *
 * Ce fichier est utilisé par seed-voitures-json.js et autoClassifyVehicles.js.
 */

const VALID_CATEGORIES = ['economique', 'compacte', 'berline', 'SUV', 'luxe', 'utilitaire'];

const LUXURY_BRANDS = [
  'bmw', 'mercedes', 'mercedes-benz', 'audi', 'porsche', 'lexus', 'jaguar', 'land rover',
  'range rover', 'tesla', 'maserati', 'infiniti', 'cadillac', 'volvo', 'lincoln', 'mini',
  'rolls', 'bentley', 'aston', 'ferrari', 'mclaren'
];

const SUV_KEYWORDS = [
  'suv', 'crossover', '4x4', '4wd', 'allroad', 'terrain', 'cross', 'sport utility',
  'x1', 'x3', 'x5', 'x7', 'q3', 'q5', 'q7', 'tucson', 'sportage', 'duster', 'kuga',
  'captur', 'kadjar', '3008', '5008', '2008', 'rav4', 'cr-v', 'crv', 'hr-v', 'hrv',
  'cx-5', 'ecosport', 'koleos', 'touareg', 'sharan', 'arkana', 'venza', 'santa fe',
  'karoq', 'kodiaq', 'tiguan', 'terracan',
  'scorpio', 'xuv', 'thar', 'bolero', 'creta', 'venue', 'seltos', 'harrier'
];

const UTILITY_KEYWORDS = [
  'van', 'minivan', 'minibus', 'cargo', 'tourer', 'traveller', 'transporter',
  'trafic', 'traffic', 'kangoo', 'berlingo', 'partner', 'doblo', 'caddy', 'vito',
  'sprinter', 'hiace', 'transit', 'master', 'ducato', 'boxer', 'jumper',
  'pickup', 'pick-up', 'camion', 'truck', 'bus', 'utilitaire'
];

const BERLINE_KEYWORDS = [
  'berline', 'sedan', 'passat', 'jetta', 'octavia', 'superb', 'camry', 'accord',
  'sonata', 'optima', 'mondeo', 'talisman', '508', 'c5', 'a4', 'a6', 'classe c',
  'classe e', 'serie 3', 'serie 5', 'serie 7', 's-class', 'classe s', 'malibu',
  'k5', 'sonic', 'verna', 'elantra', 'azera', 'magentis', 'farteon', 'jaguar xf',
  'jaguar xe', 'db11', 'cls', 'a8', 's500'
];

const COMPACT_KEYWORDS = [
  'golf', 'focus', 'megane', 'astra', 'leon', 'corolla', 'civic', 'ceed', 'cerato',
  'i30', 'mazda 3', 'scala', 'fabia', 'clio', 'polo', 'fiesta', 'swift',
  'yaris', '208', '206', '207', '308', 'c4', 'auris', 'golf'
];

const ECONOMY_KEYWORDS = [
  'i10', 'i20', 'picanto', 'spark', 'alto', 'celerio', 'kwid', 'logan', 'symbol',
  'sandero', 'amaze', 'grande i10', 'go', 'wagon r', 'micra', 'c1', 'c2', 'c3',
  'sail', 'beat', 'swift', 'santro'
];

const SEVEN_SEAT_KEYWORDS = [
  '7 str', '7str', '7 places', '7 seat', '7 seater', 'seven seat', 'seven seater',
  '7seat', '7 seaters', '7passagers', '7 pers', '7places', '7pers', '7personnes',
  'innova', 'ertiga', 'marazzo'
];

const NINE_SEAT_KEYWORDS = [
  '9 places', '9 seat', '9 seater', 'nine seat', 'nine seater', '9pers', '9 passagers'
];

const TWO_SEAT_KEYWORDS = [
  'pickup', 'pick-up', 'cargo', 'truck', 'camion', 'transport', 'utilitaire',
  'fourgon', 'box', 'heavy duty'
];

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/[-_]+/g, ' ')
    .trim();
}

function includesAny(text, keywords) {
  const normalizedText = normalizeText(text);
  return keywords.some((keyword) => normalizedText.includes(normalizeText(keyword)));
}

function buildScores(vehicle) {
  const marque = normalizeText(vehicle.marque || '');
  const modele = normalizeText(vehicle.modele || '');
  const combined = `${marque} ${modele}`.replace(/\s+/g, ' ').trim();
  const tarifJour = Number(vehicle.tarifJour || 0);
  const nombrePlaces = Number(vehicle.nombrePlaces || 0);

  const scores = {
    economique: 0,
    compacte: 0,
    berline: 0,
    SUV: 0,
    luxe: 0,
    utilitaire: 0,
  };

  const reasons = [];
  const add = (category, points, reason) => {
    if (points <= 0) return;
    scores[category] += points;
    reasons.push(reason);
  };

  if (includesAny(combined, UTILITY_KEYWORDS)) {
    add('utilitaire', 6, 'matched UTILITY_KEYWORDS');
  }

  if (includesAny(combined, SUV_KEYWORDS)) {
    add('SUV', 5, 'matched SUV_KEYWORDS');
  }

  if (includesAny(marque, LUXURY_BRANDS)) {
    add('luxe', 5, 'matched LUXURY_BRANDS');
  }

  if (includesAny(combined, BERLINE_KEYWORDS) || /\b(sedan|berline|limousine)\b/.test(combined)) {
    add('berline', 4, 'matched BERLINE_KEYWORDS');
  }

  if (includesAny(combined, COMPACT_KEYWORDS)) {
    add('compacte', 4, 'matched COMPACT_KEYWORDS'); // augmenté de 3 → 4 pour surpasser les heuristiques tarif
  }

  if (includesAny(combined, ECONOMY_KEYWORDS)) {
    add('economique', 4, 'matched ECONOMY_KEYWORDS'); // augmenté de 3 → 4
  }

  // Seuils adaptés au marché tunisien (2026)
  if (tarifJour > 0 && tarifJour <= 80) {
    add('economique', 3, 'price ≤ 80 (économique)');
  }

  if (tarifJour > 80 && tarifJour <= 150) {
    add('compacte', 3, 'price ≤ 150 (compacte)');
  }

  if (tarifJour > 150 && tarifJour <= 220) {
    add('berline', 2, 'price ≤ 220 (berline)');
  }

  if (tarifJour > 220 && tarifJour <= 300) {
    add('berline', 1, 'price ≤ 300 (berline premium)');
  }

  if (tarifJour > 300) {
    add('luxe', 3, 'price > 300 (luxe)');
  }

  if (nombrePlaces >= 7) {
    add('utilitaire', 2, '7+ seats');
  }

  if (nombrePlaces === 4) {
    add('berline', 1, '4 seats');
  }

  if (nombrePlaces === 5) {
    add('SUV', 1, '5 seats');
  }

  return { marque, modele, combined, tarifJour, nombrePlaces, scores, reasons };
}

function selectCategory(scores) {
  const priority = ['utilitaire', 'SUV', 'luxe', 'berline', 'compacte', 'economique'];
  const entries = Object.entries(scores).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1];
    return priority.indexOf(a[0]) - priority.indexOf(b[0]);
  });
  // Si le score maximal est 0 (aucun signal trouvé), fallback à economique
  if (entries[0][1] === 0) return 'economique';
  return entries[0][0];
}

function calculateConfidence(scores) {
  const values = Object.values(scores);
  const maxScore = Math.max(...values);
  const secondScore = values.sort((a, b) => b - a)[1] || 0;
  if (maxScore === 0) return 0.2;
  return Number((maxScore / (maxScore + secondScore + 1)).toFixed(2));
}

function classifyVehicle(vehicle = {}, { debug = false } = {}) {
  const { scores, reasons } = buildScores(vehicle);
  const category = selectCategory(scores);
  const confidence = calculateConfidence(scores);

  if (debug) {
    return {
      category,
      confidence,
      scores,
      reasons,
    };
  }

  return category;
}

function inferNombrePlaces(vehicle = {}, category) {
  const modele = normalizeText(vehicle.modele || '');
  const marque = normalizeText(vehicle.marque || '');
  const combined = `${marque} ${modele}`.replace(/\s+/g, ' ').trim();
  const declared = Number(vehicle.nombrePlaces || 0);

  // On accepte uniquement une valeur déclarée strictement positive et plausible
  if (declared >= 2 && declared <= 9) {
    return declared;
  }
  // declared === 0 ou invalide → on ignore et on infère

  if (includesAny(combined, SEVEN_SEAT_KEYWORDS)) {
    return 7;
  }

  if (includesAny(combined, NINE_SEAT_KEYWORDS)) {
    return 9;
  }

  if (category === 'utilitaire') {
    if (includesAny(combined, ['minibus', 'bus', 'sprinter', 'transporter', 'traveller', 'vito', 'hiace', 'transit', 'trafic', 'traffic', 'master', 'ducato', 'boxer', 'jumper'])) {
      return 9;
    }
    if (includesAny(combined, TWO_SEAT_KEYWORDS)) {
      return 2;
    }
    return 3;
  }

  if (category === 'SUV') {
    return includesAny(combined, SEVEN_SEAT_KEYWORDS) ? 7 : 5;
  }

  if (category === 'berline' || category === 'luxe') {
    return includesAny(combined, ['coupe', 'cabriolet', 'a5', 'a7', 'serie 4', 'serie 6', 's-class', 'classe s']) ? 4 : 5;
  }

  if (category === 'compacte') {
    return includesAny(combined, ['i10', 'picanto', 'spark', 'alto', 'kwid', 'c1', 'c2', 'c3', 'polo']) ? 4 : 5;
  }

  if (category === 'economique') {
    return 4;
  }

  return 5;
}

module.exports = {
  VALID_CATEGORIES,
  classifyVehicle,
  inferNombrePlaces,
};
