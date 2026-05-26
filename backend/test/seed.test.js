// test/seed.test.js  ← ا

const Vehicule = require('../models/Vehicule');
const Agence   = require('../models/Agence');

describe('🗄️ Seed - Base de données', () => {

  let agenceId;

  // ── 1. Créer une agence d'abord ──────────────
  test('Créer une agence de test', async () => {
    const agence = await Agence.create({
      nom: 'Agence Test',
      ville: 'Tunis',
      adresse: 'Rue de Test, Tunis',
    });
    expect(agence._id).toBeDefined();
    agenceId = agence._id; // ← ObjectId réel
  });

  // ── 2. Créer un véhicule avec les bons champs ─
  test('Créer un véhicule avec champs requis', async () => {
    const vehicule = await Vehicule.create({
      immatriculation: 'TN-SEED-01',  // ← requis
      marque: 'BMW',
      modele: 'X5',
      annee: 2022,                     // ← requis
      tarifJour: 250,                  // ← requis (pas prixParJour)
      categorie: 'luxe',               // ← requis
      carburant: 'essence',
      transmission: 'automatique',
      nombrePlaces: 5,
      statut: 'disponible',
      agence: agenceId,                // ← ObjectId (pas string)
    });
    expect(vehicule._id).toBeDefined();
    expect(vehicule.marque).toBe('BMW');
  });

  // ── 3. Vérifier que les données existent ──────
  test('Base de données contient des véhicules', async () => {
    const count = await Vehicule.countDocuments();
    expect(count).toBeGreaterThan(0);
  });

  test('Véhicule a les champs requis', async () => {
    const vehicule = await Vehicule.findOne({ marque: 'BMW' });
    expect(vehicule).not.toBeNull();
    expect(vehicule).toHaveProperty('marque');
    expect(vehicule).toHaveProperty('tarifJour');   // ← pas prixParJour
    expect(vehicule).toHaveProperty('immatriculation');
    expect(vehicule).toHaveProperty('agence');
  });

});
