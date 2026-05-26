/**
 * Auto-classification des vehicules FleetIQ.
 *
 * Usage:
 *   node scripts/autoClassifyVehicles.js
 *   node scripts/autoClassifyVehicles.js --dry-run
 *
 * Le script analyse marque, modele, tarifJour et nombrePlaces, puis renseigne
 * le champ categorie avec une valeur compatible avec l'enum du modele Vehicule.
 */

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
const mongoose = require('mongoose');
const Vehicule = require('../models/Vehicule');
const { VALID_CATEGORIES, classifyVehicle, inferNombrePlaces } = require('./vehicleClassification');

async function connectMongo() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/fleetiq';
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

async function run() {
  const dryRun = process.argv.includes('--dry-run');

  console.log('FleetIQ vehicle auto-classification');
  console.log(`Mode: ${dryRun ? 'dry-run (aucune sauvegarde)' : 'write (sauvegarde MongoDB)'}`);

  await connectMongo();

  const vehicles = await Vehicule.find()
    .select('marque modele tarifJour nombrePlaces categorie immatriculation')
    .sort({ marque: 1, modele: 1 });

  console.log(`Vehicules trouves: ${vehicles.length}`);

  const stats = {
    scanned: 0,
    updated: 0,
    unchanged: 0,
    byCategory: Object.fromEntries(VALID_CATEGORIES.map((category) => [category, 0])),
    bySeats: {},
  };

  for (const vehicle of vehicles) {
    stats.scanned += 1;

    const nextCategory = classifyVehicle(vehicle);
    const nextPlaces = inferNombrePlaces(vehicle, nextCategory);
    stats.byCategory[nextCategory] += 1;
    stats.bySeats[nextPlaces] = (stats.bySeats[nextPlaces] || 0) + 1;

    const currentCategory = vehicle.categorie || '(vide)';
    const currentPlaces = Number(vehicle.nombrePlaces || 0);
    const label = `${vehicle.marque || ''} ${vehicle.modele || ''}`.trim();

    if (vehicle.categorie === nextCategory && currentPlaces === nextPlaces) {
      stats.unchanged += 1;
      console.log(`[OK] ${label} (${vehicle.immatriculation || 'sans immatriculation'}) reste ${nextCategory} / ${nextPlaces} places`);
      continue;
    }

    console.log(`[UPDATE] ${label} (${vehicle.immatriculation || 'sans immatriculation'}): ${currentCategory} -> ${nextCategory}` +
      (currentPlaces !== nextPlaces ? `, places ${currentPlaces} -> ${nextPlaces}` : ''));

    if (!dryRun) {
      vehicle.categorie = nextCategory;
      vehicle.nombrePlaces = nextPlaces;
      await vehicle.save();
    }

    stats.updated += 1;
  }

  console.log('\nResume classification');
  console.log(`- Analyses: ${stats.scanned}`);
  console.log(`- A mettre a jour: ${stats.updated}`);
  console.log(`- Inchanges: ${stats.unchanged}`);
  console.log('- Repartition par catégorie:');
  for (const [category, count] of Object.entries(stats.byCategory)) {
    console.log(`  ${category}: ${count}`);
  }

  console.log('- Repartition par nombre de places:');
  for (const [places, count] of Object.entries(stats.bySeats).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    console.log(`  ${places} places: ${count}`);
  }

  await mongoose.disconnect();
  console.log('\nDone.');
}

run().catch(async (error) => {
  console.error('\nErreur autoClassifyVehicles:', error.message);
  if (error.stack) console.error(error.stack);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
