const request = require('supertest');
const app = require('../app');
const { getAdminToken, registerAndLogin } = require('./helpers');
const RelocationService = require('../services/relocationService');
const { RelocationMission } = require('../models/SmartRelocation');
const Agence  = require('../models/Agence');
const Vehicule = require('../models/Vehicule');

let tokenAdmin  = '';
let tokenClient = '';
let missionId   = '';

beforeAll(async () => {
  tokenAdmin  = await getAdminToken();
  tokenClient = await registerAndLogin('client.reloc@fleetiq.tn', 'test1234', 'client');

  // Créer une mission de test
  const a1 = await Agence.create({ nom: `SurplusReloc-${Date.now()}`, ville: 'Tunis', adresse: 'A1' });
  const a2 = await Agence.create({ nom: `ManqueReloc-${Date.now()}`, ville: 'Sfax',  adresse: 'A2' });
  const v  = await Vehicule.create({
    immatriculation: `RELOC-${Date.now()}`, marque: 'Peugeot', modele: '206',
    annee: 2019, tarifJour: 55,
    statut: 'disponible', categorie: 'economique',
    carburant: 'diesel', transmission: 'manuelle',
    nombrePlaces: 5, agence: a1._id,
  });
  const mission = await RelocationMission.create({
    villeDepart: 'Tunis', villeArrivee: 'Sfax',
    vehicules: [v._id],
    dateLimite: new Date(Date.now() + 5 * 86400000),
    etatMission: 'en_attente',
  });
  missionId = mission._id.toString();
});

// ─── Suggestions & Stats ─────────────────────────────────────────────────────
describe('Relocation - Stats et suggestions', () => {
  test('GET /api/relocations/stats - admin → 200', async () => {
    const res = await request(app)
      .get('/api/relocations/stats')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('GET /api/relocations/stats - sans token → 401', async () => {
    const res = await request(app).get('/api/relocations/stats');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/relocations/suggestions - admin → 200', async () => {
    const res = await request(app)
      .get('/api/relocations/suggestions')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('GET /api/relocations/opportunities - admin → 200', async () => {
    const res = await request(app)
      .get('/api/relocations/opportunities')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });
});

// ─── Suggest optimized return ────────────────────────────────────────────────
describe('Dashboard KPI rebalancing', () => {
  test('GET /api/stats/ai-dashboard expose KPI rebalancing', async () => {
    const res = await request(app)
      .get('/api/stats/ai-dashboard')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data?.agencesCritiques)).toBe(true);
    expect(Array.isArray(res.body.data?.agencesSurplus)).toBe(true);
    expect(res.body.data?.impactRebalancing).toBeDefined();
    expect(typeof res.body.data?.disponibiliteFlotte).toBe('number');
  });
});

describe('Relocation - suggestOptimizedReturn', () => {
  test('GET /api/relocations/suggest sans params → 200 (pas de crash)', async () => {
    const res = await request(app)
      .get('/api/relocations/suggest-return')
      .set('Authorization', `Bearer ${tokenClient}`);
    // Doit retourner 200 même sans agenceDepartId
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.suggestions)).toBe(true);
  });

  test('GET /api/relocations/suggest avec agenceDepartId → 200', async () => {
    const agence = await Agence.findOne({ ville: 'Tunis' });
    if (!agence) return;
    const res = await request(app)
      .get(`/api/relocations/suggest-return?agenceDepartId=${agence._id}`)
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(200);
  });
});

// ─── Missions - CRUD statut ───────────────────────────────────────────────────
describe('Relocation - Missions', () => {
  test('GET /api/relocations/missions - admin → 200', async () => {
    const res = await request(app)
      .get('/api/relocations/missions')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('GET /api/relocations/missions - sans token → 401', async () => {
    const res = await request(app).get('/api/relocations/missions');
    expect(res.statusCode).toBe(401);
  });

  test('PUT updateMissionStatut avec valeur valide → 200', async () => {
    if (!missionId) return;
    const res = await request(app)
      .put(`/api/relocations/missions/${missionId}/statut`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ etatMission: 'en_cours' });
    expect(res.statusCode).toBe(200);
    expect(res.body.data?.etatMission).toBe('en_cours');
  });

  test('PUT updateMissionStatut avec valeur INVALIDE → 400 (bug #5 corrigé)', async () => {
    if (!missionId) return;
    const res = await request(app)
      .put(`/api/relocations/missions/${missionId}/statut`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ etatMission: 'hacke' });
    expect(res.statusCode).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('PUT updateMissionStatut - undefined → 400', async () => {
    if (!missionId) return;
    const res = await request(app)
      .put(`/api/relocations/missions/${missionId}/statut`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ etatMission: 'undefined' });
    expect(res.statusCode).toBe(400);
  });

  test('PUT updateMissionStatut - annulee → 200', async () => {
    if (!missionId) return;
    const res = await request(app)
      .put(`/api/relocations/missions/${missionId}/statut`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ etatMission: 'annulee' });
    expect(res.statusCode).toBe(200);
  });
});

// ─── Service RelocationService ────────────────────────────────────────────────
describe('RelocationService - Méthodes', () => {
  test('calculerDistance Tunis→Sfax > 0', () => {
    const d = RelocationService.calculerDistance('Tunis', 'Sfax');
    expect(d).toBeGreaterThan(0);
  });

  test('calculerDistance ville inconnue → 100 (défaut)', () => {
    const d = RelocationService.calculerDistance('VilleInconnue', 'Sfax');
    expect(d).toBe(100);
  });

  test('estimerCoutRelocation Tunis→Sfax → coût > 0', () => {
    const cout = RelocationService.estimerCoutRelocation('Tunis', 'Sfax', 2);
    expect(cout.coutTotal).toBeGreaterThan(0);
    expect(cout.distanceKm).toBeGreaterThan(0);
  });

  test('analyserFlux retourne un tableau', async () => {
    const stats = await RelocationService.analyserFlux();
    expect(Array.isArray(stats)).toBe(true);
  });
});
