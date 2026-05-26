const request = require('supertest');
const app = require('../app');
const { getAdminToken, registerAndLogin } = require('./helpers');

let tokenAdmin = '';
let tokenClient = '';
let vehiculeId = '';
let incidentId = '';

beforeAll(async () => {
  tokenAdmin  = await getAdminToken();
  tokenClient = await registerAndLogin('client.autres@fleetiq.tn');

  const Vehicule = require('../models/Vehicule');
  const v = await Vehicule.findOne();
  if (v) vehiculeId = v._id.toString();
});

// ══════════════════════════════════════════
//  INCIDENTS
// ══════════════════════════════════════════
describe('Incidents - GET', () => {
  test('Liste incidents - admin', async () => {
    const res = await request(app)
      .get('/api/incidents')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/incidents');
    expect(res.statusCode).toBe(401);
  });
});

describe(' Incidents - POST', () => {
  test('Déclarer un incident', async () => {
    if (!vehiculeId) return;
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({ vehicule: vehiculeId, type: 'accident', description: 'Test incident', date: new Date() });
    expect([200, 201]).toContain(res.statusCode);
    incidentId = res.body._id ?? res.body.data?._id ?? '';
  });

  test('Sans token → 401', async () => {
    const res = await request(app).post('/api/incidents').send({ vehicule: vehiculeId });
    expect(res.statusCode).toBe(401);
  });
});

describe(' Incidents - PUT', () => {
  test('Admin résout un incident', async () => {
    if (!incidentId) return;
    const res = await request(app)
      .put(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ statut: 'resolu' });
    expect([200, 201]).toContain(res.statusCode);
  });
});

// ══════════════════════════════════════════


// ══════════════════════════════════════════
//  STATISTIQUES
// ══════════════════════════════════════════
describe('Statistiques - GET', () => {
  test('Stats globales - admin', async () => {
    const res = await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.statusCode).toBe(401);
  });

  test('Client → 403', async () => {
    const res = await request(app)
      .get('/api/stats')
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(403);
  });
});

// ══════════════════════════════════════════
//  RELOCATION
// ══════════════════════════════════════════
describe(' Relocation - GET', () => {
  test('Liste relocalisations - admin', async () => {
    const res = await request(app)
      .get('/api/relocations/suggestions')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/relocations/suggestions');
    expect(res.statusCode).toBe(401);
  });
});

describe('Relocation - POST', () => {
  test('Créer relocation', async () => {
    if (!vehiculeId) return;
    const res = await request(app)
      .post('/api/relocations/generer')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ vehicule: vehiculeId, villeDepart: 'Tunis', villeArrivee: 'Sfax', datePrevu: '2026-09-01' });
    expect([200, 201]).toContain(res.statusCode);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).post('/api/relocations/generer').send({});
    expect(res.statusCode).toBe(401);
  });
});
