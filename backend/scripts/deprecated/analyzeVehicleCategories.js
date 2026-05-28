/**
 * ==============================================================================
 * FICHIER : scripts/analyzeVehicleCategories.js
 * RÔLE    : Analyser les catégories de véhicules et générer un rapport
 * CRÉÉ LE : 28/05/2026
 * AUTEUR  : GitHub Copilot
 * ==============================================================================
 */

const fs = require('fs');
const path = require('path');
const {
  CATEGORY_MAPPING,
  VEHICLE_CATEGORIES,
  TARIF_HEURISTICS,
  PLACES_HEURISTICS,
} = require('../constants/categoryMapping');

/**
 * Normalise les noms de modèles pour cohérence
 * E-Class, E Class, EClass → e class
 */
function normalizeModelName(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Standardise les catégories en PascalCase cohérent
 * SUV → SUV (inchangé)
 * berline → Berline
 * CITADINE → Citadine
 */
function standardizeCategory(category) {
  if (!category) return 'Inconnue';
  
  const special = ['SUV', 'PDF', 'GPS'];
  const upperCase = category.toUpperCase();
  if (special.includes(upperCase)) {
    return upperCase;
  }
  
  // PascalCase pour les autres
  return category
    .toLowerCase()
    .split(' ')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
/**
 * Identifie la catégorie d'un véhicule avec priorités:
 * 1. Catégorie existante
 * 2. Mapping marque/modèle
 * 3. Heuristiques (tarif, places)
 * 4. Inconnue (défaut)
 */
function identifyCategory(vehicle) {
  // 1️⃣ Catégorie existante
  if (vehicle.categorie && typeof vehicle.categorie === 'string') {
    const existing = normalizeModelName(vehicle.categorie);
    const categoryLower = VEHICLE_CATEGORIES.map(c => c.toLowerCase());
    if (categoryLower.includes(existing)) {
      return standardizeCategory(existing);
    }
  }

  // 2️⃣ Mapping marque + modèle
  const marque = normalizeModelName(vehicle.Marque || '');
  const modele = normalizeModelName(vehicle.Modèle || '');
  const fullName = `${marque} ${modele}`;

  for (const [key, category] of Object.entries(CATEGORY_MAPPING)) {
    if (fullName.includes(key) || modele.includes(key)) {
      return standardizeCategory(category);
    }
  }

  // 3️⃣ Heuristiques
  const tarif = vehicle.tarifJour || vehicle['Prix/Jour (TND)'] || 0;
  const places = vehicle.nombrePlaces || 5;

  // Vérifier places d'abord (plus fiable) — avec contrainte min ET max
  for (const [category, constraints] of Object.entries(PLACES_HEURISTICS)) {
    const meetsMin = places >= constraints.min;
    const meetsMax = !constraints.max || places <= constraints.max;
    if (meetsMin && meetsMax) {
      return standardizeCategory(category);
    }
  }

  // Vérifier tarif
  for (const [category, constraints] of Object.entries(TARIF_HEURISTICS)) {
    if (tarif >= constraints.min && (!constraints.max || tarif < constraints.max)) {
      return standardizeCategory(category);
    }
  }

  // 4️⃣ Inconnue (défaut sûr)
  return 'Inconnue';
}

function analyzeVehicles() {
  const filePath = path.join(__dirname, '../data/voitures_tunisie.json');

  try {
    const data = fs.readFileSync(filePath, 'utf8');
    const vehicles = JSON.parse(data);

    if (!Array.isArray(vehicles)) {
      console.error('❌ Le fichier doit contenir un tableau JSON');
      process.exit(1);
    }

    const categories = {};
    const vehiclesWithCategory = [];

    // Analyser chaque voiture
    vehicles.forEach((vehicle) => {
      const category = identifyCategory(vehicle);
      vehiclesWithCategory.push({
        ...vehicle,
        categorie_detectee: category,
      });

      if (!categories[category]) {
        categories[category] = 0;
      }
      categories[category]++;
    });

    // Trier selon VEHICLE_CATEGORIES order
    const sorted = {};
    for (const cat of VEHICLE_CATEGORIES) {
      if (categories[cat]) {
        sorted[cat] = categories[cat];
      }
    }

    // Affichage tableau
    console.log('\n═══════════════════════════════════════════════════════════════');
    console.log('              📊 RAPPORT ANALYSE DES CATÉGORIES');
    console.log('═══════════════════════════════════════════════════════════════\n');

    let totalVehicles = 0;
    Object.entries(sorted).forEach(([category, count]) => {
      const percentage = ((count / vehicles.length) * 100).toFixed(1);
      const bar = '█'.repeat(Math.ceil(count / 10));
      console.log(
        `  ${category.padEnd(15)} │ ${String(count).padStart(5)} voitures (${percentage.padStart(5)}%) ${bar}`
      );
      totalVehicles += count;
    });

    console.log('\n───────────────────────────────────────────────────────────────');
    console.log(`  TOTAL           │ ${String(totalVehicles).padStart(5)} voitures (100.0%)`);
    console.log('═══════════════════════════════════════════════════════════════\n');

    // Sauvegarde résumé JSON
    const summary = {
      timestamp: new Date().toISOString(),
      totalVehicles: vehicles.length,
      categories: sorted,
      percentages: Object.fromEntries(
        Object.entries(sorted).map(([cat, count]) => [
          cat,
          `${((count / vehicles.length) * 100).toFixed(1)}%`,
        ])
      ),
    };

    const summaryPath = path.join(__dirname, '../data/vehicle_categories_summary.json');
    fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');
    console.log(`✅ Résumé sauvegardé : ${summaryPath}\n`);

    // Sauvegarde liste complète avec catégories détectées
    const enrichedPath = path.join(
      __dirname,
      '../data/voitures_tunisie_with_categories.json'
    );
    fs.writeFileSync(enrichedPath, JSON.stringify(vehiclesWithCategory, null, 2), 'utf8');
    console.log(`✅ Véhicules enrichis sauvegardés : ${enrichedPath}\n`);

    // Return data for programmatic use
    return { summary, vehiclesWithCategory };
  } catch (err) {
    console.error('❌ Erreur lors de la lecture du fichier :', err.message);
    process.exit(1);
  }
}

// Exécuter si lancé directement
if (require.main === module) {
  analyzeVehicles();
}

module.exports = { identifyCategory, analyzeVehicles, normalizeModelName, standardizeCategory };
