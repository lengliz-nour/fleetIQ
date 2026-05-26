/**
 * Seed des villes tunisiennes utilisees par FleetIQ.
 * Run: node scripts/seed-villes.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Ville = require('../models/Ville');
const VILLES_GPS = require('../config/villesGps');

const villes = Object.entries(VILLES_GPS)
  .filter(([nom]) => nom !== 'Gabes')
  .map(([nom, gps]) => ({
    nom,
    code: gps.code || nom.substring(0, 3).toUpperCase(),
    region: gps.region || 'Nord',
    latitude: gps.lat,
    longitude: gps.lng,
    populaire: true,
    active: true,
  }));

async function run() {
  await mongoose.connect(process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/fleetiq');
  await Ville.deleteMany({});
  const created = await Ville.insertMany(villes);
  console.log(` ${created.length} villes creees`);

  const tunis = created.find(v => v.nom === 'Tunis');
  if (tunis) {
    console.log('\nDistances depuis Tunis:');
    for (const v of created.filter(v => v.nom !== 'Tunis')) {
      const dist = tunis.distanceVers(v);
      const frais = await Ville.calculerFraisOneWay('Tunis', v.nom);
      console.log(`  Tunis -> ${v.nom}: ${dist} km | Frais One Way: ${frais} DT`);
    }
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
