const request = require('supertest');
const app = require('../app');
const { getAdminToken, getClientToken } = require('./helpers');

let tokenAdmin = '';
let tokenClient = '';
let villeId = '';
let agenceId = '';
let adminUserId = '';

beforeAll(async () => {
  tokenAdmin = await getAdminToken();
  tokenClient = await getClientToken('client.extra@fleetiq.tn');
});

describe('Villes', () => {
  test('GET /api/villes', async () => {
    const res = await request(app).get('/api/villes');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('GET frais one way sans params -> 400', async () => {
    const res = await request(app).get('/api/villes/frais-one-way');
    expect(res.statusCode).toBe(400);
  });

  test('Superadmin cree une ville', async () => {
    const res = await request(app)
      .post('/api/villes')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nom: 'Ville Jest',
        code: 'VJT',
        region: 'Test',
        latitude: 36.8,
        longitude: 10.1,
      });

    expect(res.statusCode).toBe(201);
    villeId = res.body.data._id;
  });

  test('Client ne peut pas creer une ville -> 403', async () => {
    const res = await request(app)
      .post('/api/villes')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({ nom: 'Ville Refusee', code: 'VRF' });

    expect(res.statusCode).toBe(403);
  });

  test('Stats villes admin', async () => {
    const res = await request(app)
      .get('/api/villes/stats')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
  });

  test('Vehicules par ville', async () => {
    const res = await request(app).get('/api/villes/Tunis/vehicules');
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('Superadmin desactive une ville', async () => {
    const res = await request(app)
      .delete(`/api/villes/${villeId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
  });
});

describe('Admin users', () => {
  test('Admin users sans token -> 401', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.statusCode).toBe(401);
  });

  test('Client interdit sur admin users -> 403', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${tokenClient}`);

    expect(res.statusCode).toBe(403);
  });

  test('Superadmin liste les users', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('Superadmin cree une agence pour admin', async () => {
    const res = await request(app)
      .post('/api/agences')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ nom: 'Agence Admin Jest', ville: 'Tunis', adresse: 'Rue Admin Jest' });

    expect(res.statusCode).toBe(201);
    agenceId = res.body.data?._id || res.body._id;
  });

  test('Superadmin cree un admin', async () => {
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nom: 'Admin',
        prenom: 'Jest',
        email: 'admin.created@fleetiq.tn',
        motDePasse: 'admin1234',
        role: 'admin',
        agenceId,
      });

    expect(res.statusCode).toBe(201);
    adminUserId = res.body.data._id;
  });

  test('Superadmin lit un user', async () => {
    const res = await request(app)
      .get(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data._id).toBe(adminUserId);
  });

  test('Superadmin met a jour un user', async () => {
    const res = await request(app)
      .put(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ telephone: '+216 71 000 000' });

    expect(res.statusCode).toBe(200);
  });

  test('Overview systeme admin', async () => {
    const res = await request(app)
      .get('/api/admin/stats/overview')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toBeDefined();
  });

  test('Superadmin supprime un user', async () => {
    const res = await request(app)
      .delete(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(200);
  });
});

describe('Users preferences', () => {
  test('GET /api/users/test', async () => {
    const res = await request(app).get('/api/users/test');
    expect(res.statusCode).toBe(200);
  });

  test('Client lit ses preferences', async () => {
    const res = await request(app)
      .get('/api/users/preferences')
      .set('Authorization', `Bearer ${tokenClient}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data).toBeDefined();
  });

  test('Client modifie ses preferences', async () => {
    const res = await request(app)
      .put('/api/users/preferences')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({ language: 'fr', theme: 'dark', newsletter: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.theme).toBe('dark');
  });
});
