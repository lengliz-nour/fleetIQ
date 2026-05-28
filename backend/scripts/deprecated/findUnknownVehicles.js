/**
 * ==============================================================================
 * FICHIER : scripts/findUnknownVehicles.js
 * RÔLE    : Identifier les véhicules non catégorisés et les modèles manquants
 * CRÉÉ LE : 28/05/2026
 * AUTEUR  : GitHub Copilot
 * ==============================================================================
 */

const fs = require('fs');
const path = require('path');

function findUnknownVehicles() {
  const enrichedPath = path.join(__dirname, '../data/voitures_tunisie_with_categories.json');

  try {
    const data = fs.readFileSync(enrichedPath, 'utf8');
    const vehicles = JSON.parse(data);

    // Filtrer les Inconnues
    const unknowns = vehicles.filter(v => v.categorie_detectee === 'Inconnue');

    if (unknowns.length === 0) {
      console.log('✅ Aucun véhicule "Inconnue" trouvé!');
      return;
    }

    console.log(`\n⚠️  ${unknowns.length} véhicules non catégorisés trouvés (${((unknowns.length / vehicles.length) * 100).toFixed(1)}%)\n`);

    // Extraire modèles uniques
    const uniqueModels = [...new Set(
      unknowns.map(v => `${v.Marque} ${v.Modèle}`.trim())
    )].sort();

    console.log('📋 MODÈLES MANQUANTS DANS LE MAPPING:\n');
    uniqueModels.forEach(model => {
      console.log(`  • ${model}`);
    });

    // Sauvegarder la liste
    const unknownsPath = path.join(__dirname, '../data/unknown_vehicles_list.json');
    const unknownsData = {
      timestamp: new Date().toISOString(),
      totalUnknowns: unknowns.length,
      coveragePercentage: ((vehicles.length - unknowns.length) / vehicles.length * 100).toFixed(1),
      uniqueModels,
      vehicles: unknowns.map(v => ({
        Marque: v.Marque,
        Modèle: v.Modèle,
        tarifJour: v.tarifJour,
        nombrePlaces: v.nombrePlaces,
        agence: v.Agence,
      })),
    };

    fs.writeFileSync(unknownsPath, JSON.stringify(unknownsData, null, 2), 'utf8');
    console.log(`\n✅ Liste complète sauvegardée: ${unknownsPath}\n`);

    return unknownsData;
  } catch (err) {
    console.error('❌ Erreur:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  findUnknownVehicles();
}

module.exports = { findUnknownVehicles };
