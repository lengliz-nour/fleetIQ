/**
 * ==============================================================================
 * FICHIER : scripts/analyzeUnknownMarques.js
 * RÔLE    : Analyser les marques inconnues et proposer des catégories
 * CRÉÉ LE : 28/05/2026
 * AUTEUR  : GitHub Copilot
 * ==============================================================================
 */

const fs = require('fs');
const path = require('path');

function analyzeUnknownMarques() {
  const unknownsPath = path.join(__dirname, '../data/unknown_vehicles_list.json');

  try {
    const data = fs.readFileSync(unknownsPath, 'utf8');
    const unknownsData = JSON.parse(data);

    // Grouper par marque
    const marqueStats = {};

    unknownsData.vehicles.forEach(vehicle => {
      const marque = vehicle.Marque;
      if (!marqueStats[marque]) {
        marqueStats[marque] = {
          count: 0,
          modeles: [],
          tarifMoyen: 0,
          tarifMin: Infinity,
          tarifMax: 0,
          placesMoyen: 0,
        };
      }
      marqueStats[marque].count++;
      marqueStats[marque].modeles.push(vehicle.Modèle);
      marqueStats[marque].tarifMoyen += vehicle.tarifJour;
      marqueStats[marque].tarifMin = Math.min(marqueStats[marque].tarifMin, vehicle.tarifJour);
      marqueStats[marque].tarifMax = Math.max(marqueStats[marque].tarifMax, vehicle.tarifJour);
      marqueStats[marque].placesMoyen += vehicle.nombrePlaces;
    });

    // Calculer moyennes et trier
    const sorted = Object.entries(marqueStats)
      .map(([marque, stats]) => ({
        marque,
        count: stats.count,
        modeles: [...new Set(stats.modeles)],
        tarifMoyen: Math.round(stats.tarifMoyen / stats.count),
        tarifMin: stats.tarifMin,
        tarifMax: stats.tarifMax,
        placesMoyen: Math.round(stats.placesMoyen / stats.count),
      }))
      .sort((a, b) => b.count - a.count);

    console.log('\n═══════════════════════════════════════════════════════════════════');
    console.log('          🏷️  ANALYSE MARQUES INCONNUES');
    console.log('═══════════════════════════════════════════════════════════════════\n');

    sorted.forEach(({ marque, count, modeles, tarifMoyen, tarifMin, tarifMax, placesMoyen }, index) => {
      console.log(`${index + 1}. ${marque.toUpperCase()}`);
      console.log(`   └─ Véhicules: ${count} | Tarif moy: ${tarifMoyen} TND | Places moy: ${placesMoyen}`);
      console.log(`      └─ Tarif range: ${tarifMin}-${tarifMax} TND`);
      console.log(`      └─ Modèles (${modeles.length}): ${modeles.slice(0, 3).join(', ')}${modeles.length > 3 ? '...' : ''}`);
      console.log();
    });

    console.log('───────────────────────────────────────────────────────────────────\n');

    // Générer suggestions de catégories
    const suggestions = sorted.map(({ marque, count, tarifMoyen, placesMoyen }) => {
      let suggestedCategory = 'Économique';
      if (placesMoyen >= 7) {
        suggestedCategory = 'Monospace';
      } else if (tarifMoyen >= 250) {
        suggestedCategory = 'Luxe';
      } else if (tarifMoyen >= 150) {
        suggestedCategory = 'Berline';
      } else if (tarifMoyen >= 100) {
        suggestedCategory = 'Compacte';
      } else if (tarifMoyen >= 70) {
        suggestedCategory = 'Citadine';
      }

      return {
        marque: marque.toLowerCase(),
        count,
        suggestedCategory,
        confidence: 'medium',
      };
    });

    console.log('💡 SUGGESTIONS DE CATÉGORIES À AJOUTER AU MAPPING:\n');
    suggestions.slice(0, 15).forEach(({ marque, count, suggestedCategory }) => {
      console.log(`  '${marque}': '${suggestedCategory}',  // ${count} véhicules`);
    });

    // Sauvegarder rapport
    const reportPath = path.join(__dirname, '../data/unknown_marques_analysis.json');
    const report = {
      timestamp: new Date().toISOString(),
      totalUnknownMarques: sorted.length,
      totalUnknownVehicles: unknownsData.totalUnknowns,
      marques: sorted,
      suggestions: suggestions.map(s => ({
        marque: s.marque,
        pattern: `/${s.marque}/i`,
        suggestedCategory: s.suggestedCategory,
        count: s.count,
      })),
    };

    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2), 'utf8');
    console.log(`\n✅ Rapport sauvegardé: ${reportPath}\n`);

    return report;
  } catch (err) {
    if (err.code === 'ENOENT') {
      console.error('⚠️  Fichier unknown_vehicles_list.json non trouvé.');
      console.error('   Lancez d\'abord: node scripts/findUnknownVehicles.js');
    } else {
      console.error('❌ Erreur:', err.message);
    }
    process.exit(1);
  }
}

if (require.main === module) {
  analyzeUnknownMarques();
}

module.exports = { analyzeUnknownMarques };
