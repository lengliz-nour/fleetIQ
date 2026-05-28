/**
 * seed-voitures-json.js
 * 
 * Importe les voitures depuis voitures_tunisie.json dans la collection Vehicule
 * et crée les Agences correspondantes (liées entre elles) ainsi que les administrateurs approuvés.
 * 
 * Usage: node scripts/seed-voitures-json.js
 * Options:
 *   --limit 50     importer seulement 50 voitures
 *   --keep-users   ne pas supprimer les utilisateurs existants
 */

require('dotenv').config();
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');

const Vehicule = require('../models/Vehicule');
const Agence = require('../models/Agence');
const Ville = require('../models/Ville');
const Utilisateur = require('../models/Utilisateur');
const { classifyVehicle, inferNombrePlaces } = require('./vehicleClassification');
const VILLES_GPS = require('../config/villesGps');
const { resolveVehicleImages } = require('./seedImages');


// ─── Config ───────────────────────────────────────────────────────────────────
const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/fleetiq';
const JSON_PATH = path.join(__dirname, '../data/voitures_tunisie.json');

// Mapping carburant JSON → enum du modèle
const CARBURANT_MAP = {
  'Petrol': 'essence',
  'Diesel': 'diesel',
  'Electric': 'electrique',
  'Hybrid': 'hybride',
  'CNG': 'essence',
  'LPG': 'essence',
};

// Mapping transmission JSON → enum du modèle
const TRANSMISSION_MAP = {
  'Manual': 'manuelle',
  'Automatic': 'automatique',
};

// ─── Main ─────────────────────────────────────────────────────────────────────
async function main() {
  // Lire les options CLI
  const args = process.argv.slice(2);
  const limitIdx = args.indexOf('--limit');
  const limit = limitIdx !== -1 ? parseInt(args[limitIdx + 1]) : null;
  const keepUsers = args.includes('--keep-users');

  // Lire le JSON
  if (!fs.existsSync(JSON_PATH)) {
    console.error(' Fichier JSON introuvable:', JSON_PATH);
    process.exit(1);
  }
  const rawData = JSON.parse(fs.readFileSync(JSON_PATH, 'utf8'));
  const voitures = limit ? rawData.slice(0, limit) : rawData;
  console.log(` ${voitures.length} voitures lues depuis le JSON`);

  // Connexion MongoDB
  await mongoose.connect(MONGO_URI);
  console.log(' MongoDB connecté:', MONGO_URI);

  // ── 1. Nettoyer les collections (sauf users si --keep-users) ───────────────
  await Vehicule.deleteMany({});
  await Agence.deleteMany({});
  console.log('  Véhicules et agences existants supprimés');

  if (!keepUsers) {
    await Utilisateur.deleteMany({});
    await Ville.deleteMany({}).catch(() => { }); // Ville est optionnelle
    console.log('  Utilisateurs et villes supprimés');
  }

  // ── 2. Créer les villes ────────────────────────────────────────────────────
  const villesUniques = [...new Set(voitures.map(v => v.Ville).filter(Boolean))];
  const villesCreees = {};

  try {
    for (const nomVille of villesUniques) {
      const gps = VILLES_GPS[nomVille] || { lat: 36.8, lng: 10.1, region: 'Nord' };
      const ville = await Ville.findOneAndUpdate(
        { nom: nomVille },
        { nom: nomVille, code: nomVille.substring(0, 3).toUpperCase(), region: gps.region, latitude: gps.lat, longitude: gps.lng },
        { upsert: true, new: true }
      );
      villesCreees[nomVille] = ville;
    }
    console.log(`  ${Object.keys(villesCreees).length} villes créées/mises à jour`);
  } catch (err) {
    console.warn('  Modèle Ville non trouvé, on continue sans villes');
  }

  // ── 3. Grouper les voitures par agence ────────────────────────────────────
  const agenceMap = {}; // "nomAgence|ville" → ObjectId
  const grouped = {};

  for (const v of voitures) {
    const key = `${v.Agence}|${v.Ville}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(v);
  }

  // ── 4. Créer les agences ───────────────────────────────────────────────────
  console.log('\n Création des agences...');
  for (const key of Object.keys(grouped)) {
    const [nomAgence, ville] = key.split('|');
    const gps = VILLES_GPS[ville] || {};

    const agence = await Agence.create({
      nom: nomAgence,
      ville: ville,
      adresse: `${nomAgence}, ${ville}, Tunisie`,
      telephone: '+216 XX XXX XXX',
      coordonnees: {
        lat: gps.lat || null,
        lng: gps.lng || null,
      },
      populariteVille: 1.0,
      niveauFlux: 'equilibre',
    });

    agenceMap[key] = agence._id;
    console.log(`   ✔ ${nomAgence} (${ville})`);
  }
  console.log(`\n ${Object.keys(agenceMap).length} agences créées`);

  // ── 5. Créer les super-admin + admins par agence ───────────────────────────
  if (!keepUsers) {
    await Utilisateur.create({
      nom: 'Super', prenom: 'Admin',
      email: 'superadmin@fleetiq.tn',
      motDePasse: 'admin123',
      role: 'superadmin',
      status: 'approved',
    });
    console.log('\n SuperAdmin: superadmin@fleetiq.tn / admin123');

    // Un admin par agence
    let adminCount = 0;
    let tunisAgenceId = null;
    for (const [key, agenceId] of Object.entries(agenceMap)) {
      const [nomAgence, ville] = key.split('|');
      const emailBase = nomAgence.toLowerCase()
        .replace(/[^a-z0-9]/g, '.')
        .replace(/\.+/g, '.')
        .replace(/^\.|\.$/, '');

      const admin = await Utilisateur.create({
        nom: 'Admin', prenom: nomAgence,
        email: `admin.${emailBase}@fleetiq.tn`,
        motDePasse: 'admin123',
        role: 'admin',
        status: 'approved',
        agence: agenceId,
      });

      if (ville.toLowerCase() === 'tunis' && !tunisAgenceId) {
        tunisAgenceId = agenceId;
      }

      // Lier l'admin à l'agence
      await Agence.findByIdAndUpdate(agenceId, { admin: admin._id });
      adminCount++;
    }
    console.log(` ${adminCount} admins créés (admin.NOM@fleetiq.tn / admin123)`);

    // Créer explicitement admin.tunis@fleetiq.tn pour les besoins de la démonstration
    const tunisExists = await Utilisateur.findOne({ email: 'admin.tunis@fleetiq.tn' });
    if (!tunisExists) {
      await Utilisateur.create({
        nom: 'Admin', prenom: 'Tunis',
        email: 'admin.tunis@fleetiq.tn',
        motDePasse: 'admin123',
        role: 'admin',
        status: 'approved',
        agence: tunisAgenceId || Object.values(agenceMap)[0],
      });
      console.log(' Explicit admin created: admin.tunis@fleetiq.tn / admin123');
    }

    // Client test
    await Utilisateur.create({
      nom: 'Test', prenom: 'Client',
      email: 'client@test.tn',
      motDePasse: 'test123',
      role: 'client',
      status: 'approved',
    });
    console.log(' Client test: client@test.tn / test123');
  }

  // ── 6. Importer les véhicules ──────────────────────────────────────────────
  console.log('\n Import des véhicules...');
  let imported = 0;
  let errors = 0;
  const stats = {
    byCategory: {
      economique: 0,
      compacte: 0,
      berline: 0,
      SUV: 0,
      luxe: 0,
      utilitaire: 0,
    },
    byPlaces: {},
  };

  for (const v of voitures) {
    const key = `${v.Agence}|${v.Ville}`;
    const agenceId = agenceMap[key];
    if (!agenceId) { errors++; continue; }

    const marque = v.Marque || 'Inconnue';
    const modele = v['Modèle'] || v.Modele || 'Inconnu';
    const annee = v['Année'] || v.Annee || 2020;
    const tarifJour = v['Prix/Jour (TND)'] || v.prix_jour || 80;
    const carburant = CARBURANT_MAP[v.Carburant] || 'essence';
    const trans = TRANSMISSION_MAP[v.Transmission] || 'manuelle';
    const categorie = classifyVehicle({
      marque,
      modele,
      tarifJour,
      transmission: trans,
      nombrePlaces: v.NombrePlaces || v.nombrePlaces,
    });

    const nombrePlaces = inferNombrePlaces({
      marque,
      modele,
      tarifJour,
      nombrePlaces: v.NombrePlaces || v.nombrePlaces,
    }, categorie);

    stats.byCategory[categorie] += 1;
    stats.byPlaces[nombrePlaces] = (stats.byPlaces[nombrePlaces] || 0) + 1;

    // Immatriculation unique
    const immat = `TN-${String(imported + 1).padStart(4, '0')}`;

    try {
        // Note: on initialise `rating` (critère IA) avec une valeur réaliste pseudo-aléatoire,
        // corrélée légèrement à l'état pour éviter un rating identique pour tous les véhicules.
        const baseRating = (() => {
          // Seed déterministe-ish: mélange marque+modele+année+tarifJour
          const seedStr = `${marque}|${modele}|${annee}|${tarifJour}`;
          let hash = 0;
          for (let i = 0; i < seedStr.length; i++) {
            hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
          }
          const rnd01 = (hash % 10000) / 10000; // 0..0.9999

          // Bornes réalistes
          const etatKey = String(v.État || v.etat || v.État || 'Bon').toLowerCase();
          const etat = (etatKey.includes('excellent')) ? 'Excellent'
            : etatKey.includes('tr') ? 'Très bon'
            : etatKey.includes('moyen') ? 'Moyen'
            : 'Bon';

          const range = {
            'Excellent': [4.3, 5.0],
            'Très bon': [3.8, 4.7],
            'Bon': [3.2, 4.2],
            'Moyen': [2.4, 3.5]
          }[etat] || [3.2, 4.2];

          const [minR, maxR] = range;
          const raw = minR + rnd01 * (maxR - minR);

          // Arrondi à 0.1 pour un rendu naturel
          return Math.round(raw * 10) / 10;
        })();

        const nombreAvisInit = (() => {
          // Déterministe: hash basé sur immat + marque pour reproductibilité
          const seed2 = `${immat}|${marque}`;
          let h = 0;
          for (let i = 0; i < seed2.length; i++) h = (h * 31 + seed2.charCodeAt(i)) >>> 0;
          return 20 + (h % 181); // 20..200
        })();
        const ratingInit = baseRating;

        const vehicule = await Vehicule.create({
        immatriculation: immat,
        marque,
        modele,
        annee,
        categorie,
        tarifJour,
        statut: 'disponible',
        agence: agenceId,
        agenceActuelle: agenceId,
        villeActuelle: v.Ville,
        transmission: trans,
        carburant,
        nombrePlaces,
        images: resolveVehicleImages({
          marque,
          modele,
          annee,
          categorie,
        }),
        État: v.État || 'Bon',
        état: v.État || 'Bon',
        rating: ratingInit,
        nombreAvis: nombreAvisInit,

        description: `${marque} ${modele} ${annee} – ${v.État || 'Bon état'} – ${v.Kilométrage || '?'} km`,
        historiqueLocalisations: [{
          agence: agenceId,
          ville: v.Ville,
          date: new Date(),
          raison: 'initial',
        }],
      });

      // Ajouter le véhicule dans la liste de l'agence
      await Agence.findByIdAndUpdate(agenceId, { $push: { vehicules: vehicule._id } });
      imported++;
    } catch (err) {
      errors++;
      if (errors <= 3) console.warn(`     Erreur sur ${marque} ${modele}:`, err.message);
    }
  }

  console.log(`\n Import terminé!`);
  console.log(`    ${imported} véhicules importés`);
  if (errors > 0) console.log(`     ${errors} erreurs ignorées`);

  console.log('\n Distribution par catégorie:');
  for (const [category, count] of Object.entries(stats.byCategory)) {
    console.log(`   ${category}: ${count}`);
  }

  console.log('\n Distribution par nombre de places:');
  for (const [places, count] of Object.entries(stats.byPlaces).sort((a, b) => Number(a[0]) - Number(b[0]))) {
    console.log(`   ${places} places: ${count}`);
  }

  // ── 7. Résumé ──────────────────────────────────────────────────────────────
  console.log('\n Résumé base de données:');
  console.log(`   Agences  : ${await Agence.countDocuments()}`);
  console.log(`   Véhicules: ${await Vehicule.countDocuments()}`);
  try {
    console.log(`   Villes   : ${await Ville.countDocuments()}`);
    console.log(`   Utilisateurs: ${await Utilisateur.countDocuments()}`);
  } catch (_) { }

  console.log('\n Le site peut maintenant afficher tous les véhicules!');
  process.exit(0);
}

main().catch(err => {
  console.error(' Erreur fatale:', err);
  process.exit(1);
});
