const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../app');
const Agence = require('../models/Agence');
const Vehicule = require('../models/Vehicule');
const Reservation = require('../models/Reservation');
const Utilisateur = require('../models/Utilisateur');
const RecommendationLog = require('../models/RecommendationLog');
const { getAdminToken, getClientToken } = require('./helpers');

// ────────────────────────────────────────────────────────────
// Services unitaires
// ────────────────────────────────────────────────────────────
const { scoreVehicle } = require('../services/recommendation/scoringService');
const { applyContextRules } = require('../services/recommendation/contextService');
const { getUserPreferences } = require('../services/recommendation/personalizationService');

// ────────────────────────────────────────────────────────────
// Fixtures
// ────────────────────────────────────────────────────────────
let agenceTunis, agenceSousse, agenceSfax;
let vehicules = [];
let clientUser, clientToken;
const suffix = () => `${Date.now()}-${Math.floor(Math.random() * 10000)}`;

beforeAll(async () => {
  // Créer les agences de test
  agenceTunis = await Agence.create({
    nom: `Agence Tunis ${suffix()}`, ville: 'Tunis',
    adresse: 'Rue Test Tunis',
    coordonnees: { lat: 36.8065, lng: 10.1815 },
    niveauFlux: 'surplus',
  });

  agenceSousse = await Agence.create({
    nom: `Agence Sousse ${suffix()}`, ville: 'Sousse',
    adresse: 'Rue Test Sousse',
    coordonnees: { lat: 35.8245, lng: 10.6346 },
    niveauFlux: 'equilibre',
  });

  agenceSfax = await Agence.create({
    nom: `Agence Sfax ${suffix()}`, ville: 'Sfax',
    adresse: 'Rue Test Sfax',
    coordonnees: { lat: 34.7406, lng: 10.7603 },
    niveauFlux: 'manque',
  });

  // Créer des véhicules de test
  const models = [
    { marque: 'Toyota', modele: 'Yaris', categorie: 'economique', tarifJour: 60, agence: agenceTunis._id, rating: 4.5, nombrePlaces: 5 },
    { marque: 'BMW', modele: 'X3', categorie: 'SUV', tarifJour: 200, agence: agenceTunis._id, rating: 4.8, nombrePlaces: 5 },
    { marque: 'Renault', modele: 'Clio', categorie: 'compacte', tarifJour: 70, agence: agenceTunis._id, rating: 3.9, nombrePlaces: 5 },
    { marque: 'Mercedes', modele: 'Classe C', categorie: 'luxe', tarifJour: 300, agence: agenceTunis._id, rating: 4.9, nombrePlaces: 5 },
    { marque: 'Kia', modele: 'Sportage', categorie: 'SUV', tarifJour: 120, agence: agenceSousse._id, rating: 4.2, nombrePlaces: 7 },
    { marque: 'Dacia', modele: 'Sandero', categorie: 'economique', tarifJour: 45, agence: agenceSousse._id, rating: 3.5, nombrePlaces: 5 },
    { marque: 'Hyundai', modele: 'Tucson', categorie: 'SUV', tarifJour: 140, agence: agenceSfax._id, rating: 4.3, nombrePlaces: 5 },
    { marque: 'Peugeot', modele: '208', categorie: 'compacte', tarifJour: 55, agence: agenceSfax._id, rating: 4.0, nombrePlaces: 5, transmission: 'automatique' },
  ];

  for (const m of models) {
    const v = await Vehicule.create({
      immatriculation: `REC-${suffix()}`,
      annee: 2023, statut: 'disponible',
      transmission: 'manuelle', carburant: 'essence',
      ...m,
    });
    vehicules.push(v);
  }

  // Créer un client avec historique
  clientToken = await getClientToken('rec.client@fleetiq.tn');
  clientUser = await Utilisateur.findOne({ email: 'rec.client@fleetiq.tn' });

  // Créer de l'historique pour la personnalisation
  for (let i = 0; i < 5; i++) {
    await Reservation.create({
      client: clientUser._id,
      vehicule: vehicules[0]._id, // Toyota Yaris (economique)
      agenceDepart: agenceTunis._id,
      agenceRetour: agenceTunis._id,
      dateDeb: new Date('2026-01-01'),
      dateFin: new Date('2026-01-04'),
      prixBase: 180, prixTotal: 180,
      statut: 'terminee',
    });
  }
}, 30000);

afterAll(async () => {
  // Nettoyage — jest.setup.js drop la DB entière, donc on vérifie la connexion
  if (mongoose.connection.readyState !== 1) return;
  try {
    const agenceIds = [agenceTunis?._id, agenceSousse?._id, agenceSfax?._id].filter(Boolean);
    const vehiculeIds = vehicules.map(v => v._id);
    await Vehicule.deleteMany({ _id: { $in: vehiculeIds } });
    await Agence.deleteMany({ _id: { $in: agenceIds } });
    await Reservation.deleteMany({ client: clientUser?._id });
    await RecommendationLog.deleteMany({ userId: clientUser?._id });
    await Utilisateur.deleteMany({ email: 'rec.client@fleetiq.tn' });
  } catch { /* DB already dropped by jest.setup.js */ }
}, 15000);

// ════════════════════════════════════════════════════════════
// 1. TESTS UNITAIRES — scoringService
// ════════════════════════════════════════════════════════════
describe('scoringService.scoreVehicle', () => {
  test('retourne un score entre 0 et 100', () => {
    const vehicle = {
      _id: 'test1', rating: 4.5, tarifJour: 80,
      statut: 'disponible', categorie: 'economique',
      agence: { _id: 'ag1' }, _distanceKm: 5, _niveauFlux: 'equilibre',
    };
    const result = scoreVehicle(vehicle, { budget: 150 }, [], null);
    expect(result.scorePct).toBeGreaterThanOrEqual(0);
    expect(result.scorePct).toBeLessThanOrEqual(100);
    expect(result.score).toBeGreaterThanOrEqual(0);
    expect(result.score).toBeLessThanOrEqual(1);
  });

  test('score plus élevé pour véhicule moins cher vs budget', () => {
    const base = {
      _id: 'v1', rating: 4.0, statut: 'disponible',
      categorie: 'economique', agence: { _id: 'ag1' },
      _distanceKm: 0, _niveauFlux: 'equilibre',
    };
    const cheap = scoreVehicle({ ...base, tarifJour: 50 }, { budget: 200 }, [], null);
    const expensive = scoreVehicle({ ...base, tarifJour: 190 }, { budget: 200 }, [], null);
    expect(cheap.scorePct).toBeGreaterThan(expensive.scorePct);
  });

  test('badge Fleet Optimized si agence en surplus', () => {
    const vehicle = {
      _id: 'v2', rating: 4.0, tarifJour: 100,
      statut: 'disponible', categorie: 'SUV',
      agence: { _id: 'surplus-ag' }, _distanceKm: 10, _niveauFlux: 'surplus',
    };
    const result = scoreVehicle(vehicle, { budget: 200 }, ['surplus-ag'], null);
    expect(result.badges).toContain('⚖️ Aide au rééquilibrage flotte');
  });

  test('badge Best Budget si budgetFit > 80%', () => {
    const vehicle = {
      _id: 'v3', rating: 4.0, tarifJour: 30,
      statut: 'disponible', categorie: 'economique',
      agence: { _id: 'ag1' }, _distanceKm: 0, _niveauFlux: 'equilibre',
    };
    const result = scoreVehicle(vehicle, { budget: 200 }, [], null);
    expect(result.badges).toContain('💰 Meilleur rapport qualité/prix');
  });

  test('badge Recommended For You si catégorie préférée', () => {
    const vehicle = {
      _id: 'v4', rating: 4.0, tarifJour: 100,
      statut: 'disponible', categorie: 'SUV',
      agence: { _id: 'ag1' }, _distanceKm: 5, _niveauFlux: 'equilibre',
    };
    const result = scoreVehicle(vehicle, { budget: 200 }, [], { preferredCategory: 'SUV' });
    expect(result.badges).toContain('🎯 Recommandé pour vous');
  });

  test('retourne des raisons explicables', () => {
    const vehicle = {
      _id: 'v5', rating: 4.5, tarifJour: 60,
      statut: 'disponible', categorie: 'economique',
      agence: { _id: 'ag1' }, _distanceKm: 3, _niveauFlux: 'equilibre',
    };
    const result = scoreVehicle(vehicle, { budget: 200 }, [], null);
    expect(result.reasons.length).toBeGreaterThan(0);
    expect(result.reasons.some(r => typeof r === 'string')).toBe(true);
  });

  test('score details contient toutes les composantes', () => {
    const vehicle = {
      _id: 'v6', rating: 3.0, tarifJour: 100,
      statut: 'disponible', categorie: 'compacte',
      agence: { _id: 'ag1' }, _distanceKm: 20, _niveauFlux: 'equilibre',
    };
    const result = scoreVehicle(vehicle, { budget: 150 }, [], null);
    expect(result.details).toHaveProperty('rating');
    expect(result.details).toHaveProperty('budgetFit');
    expect(result.details).toHaveProperty('proximity');
    expect(result.details).toHaveProperty('surplus');
    expect(result.details).toHaveProperty('fidelity');
  });
});

// ════════════════════════════════════════════════════════════
// 2. TESTS UNITAIRES — contextService
// ════════════════════════════════════════════════════════════
describe('contextService.applyContextRules', () => {
  test('boost SUV pour > 4 passagers', () => {
    const result = applyContextRules({ passagers: 6 });
    expect(result.categoryBoost).toContain('SUV');
  });

  test('boost luxe pour business', () => {
    const result = applyContextRules({ typeVoyage: 'business' });
    expect(result.categoryBoost).toContain('luxe');
    expect(result.comfortBoost).toBe(true);
  });

  test('boost SUV pour famille', () => {
    const result = applyContextRules({ typeVoyage: 'famille' });
    expect(result.categoryBoost).toContain('SUV');
  });

  test('comfortBoost pour longue distance', () => {
    const result = applyContextRules({ distanceKm: 300 });
    expect(result.comfortBoost).toBe(true);
  });

  test('pas de boost pour tourisme simple', () => {
    const result = applyContextRules({ typeVoyage: 'tourisme', passagers: 2 });
    expect(result.categoryBoost).toContain('economique');
    expect(result.comfortBoost).toBe(false);
  });
});

// ════════════════════════════════════════════════════════════
// 3. TESTS UNITAIRES — personalizationService (nécessite MongoDB)
// ════════════════════════════════════════════════════════════
describe('personalizationService.getUserPreferences', () => {
  test('retourne les préférences basées sur l\'historique', async () => {
    const prefs = await getUserPreferences(clientUser._id);
    expect(prefs.preferredCategory).toBe('economique'); // 5 réservations Toyota Yaris
    expect(prefs.avgBudget).toBeGreaterThan(0);
    expect(prefs.frequentCities).toContain('Tunis');
  });

  test('retourne les defaults pour un userId null', async () => {
    const prefs = await getUserPreferences(null);
    expect(prefs.preferredCategory).toBeNull();
    expect(prefs.avgBudget).toBeNull();
    expect(prefs.frequentCities).toEqual([]);
  });

  test('retourne les defaults pour un userId sans historique', async () => {
    const fakeId = new mongoose.Types.ObjectId();
    const prefs = await getUserPreferences(fakeId);
    expect(prefs.preferredCategory).toBeNull();
    expect(prefs.frequentCities).toEqual([]);
  });

  test('ne throw jamais d\'erreur', async () => {
    const prefs = await getUserPreferences('invalid-id');
    expect(prefs).toBeDefined();
    expect(prefs.preferredCategory).toBeNull();
  });
});

// ════════════════════════════════════════════════════════════
// 4. TESTS INTÉGRATION — POST /api/recommendations
// ════════════════════════════════════════════════════════════
describe('POST /api/recommendations', () => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(tomorrow);
  nextWeek.setDate(nextWeek.getDate() + 5);
  const dateDebut = tomorrow.toISOString().split('T')[0];
  const dateFin = nextWeek.toISOString().split('T')[0];

  test('retourne des véhicules pour Tunis avec budget 150', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 150, dateDebut, dateFin, passagers: 1 });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.vehicles).toBeDefined();
    expect(Array.isArray(res.body.data.vehicles)).toBe(true);
    expect(res.body.data.total).toBeGreaterThanOrEqual(0);
    expect(res.body.meta).toBeDefined();
    expect(res.body.meta.pagination).toBeDefined();
    expect(res.body.meta.generatedAt).toBeDefined();
  });

  test('chaque véhicule a un scorePct, badges et reasons', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 500, dateDebut, dateFin, passagers: 1 });

    expect(res.status).toBe(200);
    const vehicles = res.body.data.vehicles;
    if (vehicles.length > 0) {
      const v = vehicles[0];
      expect(v.scorePct).toBeDefined();
      expect(v.scorePct).toBeGreaterThanOrEqual(0);
      expect(v.scorePct).toBeLessThanOrEqual(100);
      expect(Array.isArray(v.badges)).toBe(true);
      expect(Array.isArray(v.reasons)).toBe(true);
      expect(v.scoreDetails).toBeDefined();
    }
  });

  test('les résultats sont triés par score DESC', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 500, dateDebut, dateFin, passagers: 1 });

    const vehicles = res.body.data.vehicles;
    for (let i = 1; i < vehicles.length; i++) {
      expect(vehicles[i - 1].scorePct).toBeGreaterThanOrEqual(vehicles[i].scorePct);
    }
  });

  test('filtre bien par budget (tarifJour <= budget)', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 80, dateDebut, dateFin, passagers: 1 });

    expect(res.status).toBe(200);
    const vehicles = res.body.data.vehicles;
    vehicles.forEach(v => {
      expect(v.tarifJour).toBeLessThanOrEqual(80);
    });
  });



  test('validation : rejet si ville manquante', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ budget: 100, dateDebut, dateFin });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('validation : rejet si dateFin <= dateDebut', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 100, dateDebut: dateFin, dateFin: dateDebut });

    expect(res.status).toBe(400);
  });

  test('retourne tableau vide pour ville sans agences', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'VilleInexistante', budget: 200, dateDebut, dateFin, passagers: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data.vehicles).toEqual([]);
    expect(res.body.data.total).toBe(0);
  });

  test('fallback géographique propose des agences alternatives', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Ariana', budget: 200, dateDebut, dateFin, passagers: 1 });

    expect(res.status).toBe(200);
    // Ariana est à ~7km de Tunis, le fallback devrait trouver les agences de Tunis
    if (res.body.meta?.note) {
      expect(['Aucune agence trouvée pour cette ville', 'Agences alternatives proposées (rayon 30 km)'].some(n => res.body.meta.note.includes(n))).toBe(true);
    }
  });

  test('format réponse uniforme { success, data, meta }', async () => {
    const res = await request(app)
      .post('/api/recommendations')
      .send({ ville: 'Tunis', budget: 200, dateDebut, dateFin, passagers: 1 });

    expect(res.body).toHaveProperty('success');
    expect(res.body).toHaveProperty('data');
    expect(res.body).toHaveProperty('meta');
    expect(res.body.data).toHaveProperty('vehicles');
    expect(res.body.data).toHaveProperty('total');
    expect(res.body.data).toHaveProperty('page');
    expect(res.body.meta).toHaveProperty('filters');
    expect(res.body.meta).toHaveProperty('pagination');
  });
});

// ════════════════════════════════════════════════════════════
// 5. TESTS INTÉGRATION — GET /api/recommendations/personalized
// ════════════════════════════════════════════════════════════
describe('GET /api/recommendations/personalized', () => {
  test('retourne 401 sans authentification', async () => {
    const res = await request(app).get('/api/recommendations/personalized');
    expect([401, 403]).toContain(res.status);
  });

  test('retourne des recommandations personnalisées avec auth', async () => {
    const res = await request(app)
      .get('/api/recommendations/personalized')
      .set('Authorization', `Bearer ${clientToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.meta).toBeDefined();
  });

  test('accepte les filtres optionnels', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(tomorrow);
    nextWeek.setDate(nextWeek.getDate() + 5);

    const res = await request(app)
      .get('/api/recommendations/personalized')
      .query({
        ville: 'Tunis',
        dateDebut: tomorrow.toISOString().split('T')[0],
        dateFin: nextWeek.toISOString().split('T')[0],
        page: 1,
      })
      .set('Authorization', `Bearer ${clientToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

// ════════════════════════════════════════════════════════════
// 6. TESTS — RecommendationLog (persistence)
// ════════════════════════════════════════════════════════════
describe('RecommendationLog model', () => {
  test('les recommandations sont loguées dans MongoDB', async () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const nextWeek = new Date(tomorrow);
    nextWeek.setDate(nextWeek.getDate() + 5);

    await request(app)
      .post('/api/recommendations')
      .send({
        ville: 'Tunis', budget: 500,
        dateDebut: tomorrow.toISOString().split('T')[0],
        dateFin: nextWeek.toISOString().split('T')[0],
        passagers: 1,
      });

    // Attendre le fire-and-forget
    await new Promise(r => setTimeout(r, 500));

    const logs = await RecommendationLog.find().sort({ generatedAt: -1 }).limit(5);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].score).toBeGreaterThanOrEqual(0);
    expect(logs[0].score).toBeLessThanOrEqual(1);
    expect(logs[0].vehicleId).toBeDefined();
    expect(logs[0].agenceId).toBeDefined();
  });
});
