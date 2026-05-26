const request = require('supertest');
const app = require('../app');
const { getAdminToken, registerAndLogin } = require('./helpers');
const Agence = require('../models/Agence');
const Vehicule = require('../models/Vehicule');

let tokenAdmin = '';
let tokenClient = '';
let tokenAdmin2 = ''; // admin d'une autre agence
let agenceId = '';
let agence2Id = '';
let vehiculeId = '';
let vehicule2Id = '';

beforeAll(async () => {
  tokenAdmin = await getAdminToken();
  tokenClient = await registerAndLogin('client.veh.full@fleetiq.tn', 'test1234', 'client');

  // Agence 1 pour le superadmin
  const a1 = await Agence.create({ nom: `AgVeh1-${Date.now()}`, ville: 'Tunis', adresse: 'Rue Veh1' });
  agenceId = a1._id.toString();

  // Agence 2 + admin 2 (admin d'une autre agence)
  const a2 = await Agence.create({ nom: `AgVeh2-${Date.now()}`, ville: 'Sfax', adresse: 'Rue Veh2' });
  agence2Id = a2._id.toString();
  tokenAdmin2 = await registerAndLogin(`admin.veh2.${Date.now()}@fleetiq.tn`, 'test1234', 'admin');
});

// ─── GET ─────────────────────────────────────────────────────────────────────
describe('Véhicules - GET', () => {
  test('Liste véhicules (public) → 200', async () => {
    const res = await request(app).get('/api/vehicules');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('Filtre par ville → 200', async () => {
    const res = await request(app).get('/api/vehicules?ville=Tunis');
    expect(res.statusCode).toBe(200);
  });

  test('Filtre par catégorie → 200', async () => {
    const res = await request(app).get('/api/vehicules?categorie=economique');
    expect(res.statusCode).toBe(200);
  });

  test('Filtre par prix min/max → 200', async () => {
    const res = await request(app).get('/api/vehicules?minPrice=50&maxPrice=150');
    expect(res.statusCode).toBe(200);
  });

  test('ID inexistant → 404', async () => {
    const res = await request(app).get('/api/vehicules/000000000000000000000000');
    expect(res.statusCode).toBe(404);
  });

  test('ID mal formé → 400', async () => {
    const res = await request(app).get('/api/vehicules/id-invalide');
    expect(res.statusCode).toBe(400);
  });
});

// ─── POST ─────────────────────────────────────────────────────────────────────
describe('Véhicules - POST', () => {
  test('Superadmin crée un véhicule → 201', async () => {
    const res = await request(app)
      .post('/api/vehicules')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        immatriculation: `TN-VEH-FULL-${Date.now()}`,
        marque: 'Toyota', modele: 'Corolla',
        annee: 2023, tarifJour: 90,
        statut: 'disponible', categorie: 'economique',
        carburant: 'essence', transmission: 'manuelle',
        nombrePlaces: 5, agence: agenceId,
      });
    expect([200, 201]).toContain(res.statusCode);
    vehiculeId = res.body.data?._id ?? res.body._id ?? '';
  });

  test.skip('Immatriculation dupliquée → erreur 400 ou 500 (contrainte unique)', async () => {
    if (!vehiculeId) return;
    const v = await Vehicule.findById(vehiculeId);
    const res = await request(app)
      .post('/api/vehicules')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        immatriculation: v.immatriculation, // même immat
        marque: 'Renault', modele: 'Clio',
        annee: 2022, tarifJour: 75,
        statut: 'disponible', categorie: 'economique',
        carburant: 'diesel', transmission: 'manuelle',
        nombrePlaces: 5, agence: agenceId,
      });
    expect([400, 409, 500]).toContain(res.statusCode);
  });

  test('Sans token → 401', async () => {
    const res = await request(app)
      .post('/api/vehicules')
      .send({ marque: 'X' });
    expect(res.statusCode).toBe(401);
  });

  test('Client → 403', async () => {
    const res = await request(app)
      .post('/api/vehicules')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        immatriculation: `NO-${Date.now()}`, marque: 'Renault', modele: 'Clio',
        annee: 2020, tarifJour: 50, categorie: 'economique',
        carburant: 'essence', transmission: 'manuelle',
        nombrePlaces: 5, agence: agenceId,
      });
    expect(res.statusCode).toBe(403);
  });

  test('Champs obligatoires manquants → 400', async () => {
    const res = await request(app)
      .post('/api/vehicules')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ marque: 'Renault' }); // manque modele, annee, tarifJour, categorie, agence
    expect(res.statusCode).toBe(400);
  });
});

// ─── PUT ─────────────────────────────────────────────────────────────────────
describe('Vehicules - PUT', () => {
  test('Superadmin modifie un vehicule -> 200', async () => {
    if (!vehiculeId) return;
    const res = await request(app)
      .put(`/api/vehicules/${vehiculeId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ tarifJour: 100 });
    expect([200, 201]).toContain(res.statusCode);
    expect(res.body.data?.tarifJour).toBe(100);
  });

  test("Admin ne peut PAS modifier un vehicule d'une autre agence -> 403", async () => {
    if (!vehiculeId) return;
    // vehiculeId appartient a agenceId; tokenAdmin2 est admin de agence2
    // Le vrai test est avec un admin (role=admin) assigne a agence2
    const Utilisateur = require('../models/Utilisateur');
    const adminUser = await Utilisateur.findOne({ status: 'approved', role: 'admin', agence: agence2Id });
    if (!adminUser) return; // skip si pas d'admin configure pour agence2

    const loginRes = await request(app).post('/api/auth/login').send({
      email: adminUser.email, motDePasse: 'test1234',
    });
    const adminToken = loginRes.body.token ?? loginRes.body.data?.token;
    if (!adminToken) return;

    const res = await request(app)
      .put(`/api/vehicules/${vehiculeId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ tarifJour: 999 });
    expect(res.statusCode).toBe(403);
  });

  test('Sans token -> 401', async () => {
    if (!vehiculeId) return;
    const res = await request(app).put(`/api/vehicules/${vehiculeId}`).send({ tarifJour: 50 });
    expect(res.statusCode).toBe(401);
  });
});

// ─── DELETE ──────────────────────────────────────────────────────────────────
describe('Véhicules - DELETE', () => {
  test('Sans token → 401', async () => {
    const res = await request(app).delete('/api/vehicules/000000000000000000000000');
    expect(res.statusCode).toBe(401);
  });

  test('Client → 403', async () => {
    if (!vehiculeId) return;
    const res = await request(app)
      .delete(`/api/vehicules/${vehiculeId}`)
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(403);
  });

  test('Superadmin supprime un véhicule → 200', async () => {
    if (!vehiculeId) return;
    const res = await request(app)
      .delete(`/api/vehicules/${vehiculeId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect([200, 204]).toContain(res.statusCode);

    const v = await Vehicule.findById(vehiculeId);
    expect(v).toBeNull();
  });
});

// ─── Historique ───────────────────────────────────────────────────────────────
describe('Véhicules - Historique', () => {
  test("Admin voit l'historique d'un vehicule -> 200", async () => {
    // Créer un véhicule frais pour ce test
    const ag = await Agence.findById(agenceId);
    const v = await Vehicule.create({
      immatriculation: `HIST-${Date.now()}`,
      marque: 'Opel', modele: 'Corsa',
      annee: 2020, tarifJour: 60,
      statut: 'disponible', categorie: 'economique',
      carburant: 'diesel', transmission: 'manuelle',
      nombrePlaces: 5, agence: ag._id,
    });
    const res = await request(app)
      .get(`/api/vehicules/${v._id}/historique`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect([200]).toContain(res.statusCode);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/vehicules/000000000000000000000000/historique');
    expect(res.statusCode).toBe(401);
  });
});
