const request = require('supertest');
const app = require('../app');
const { getAdminToken, getClientToken } = require('./helpers');

let tokenAdmin = '';
let tokenClient = '';

beforeAll(async () => {
  tokenAdmin = await getAdminToken();
  tokenClient = await getClientToken(`client.clients.${Date.now()}@fleetiq.tn`);
});

describe('Clients - securite et CRUD admin', () => {
  test('GET /api/clients sans token -> 401', async () => {
    const res = await request(app).get('/api/clients');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/clients avec role client -> 403', async () => {
    const res = await request(app)
      .get('/api/clients')
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(403);
  });

  test('Admin cree, recherche, modifie puis supprime un client', async () => {
    const email = `created.client.${Date.now()}@fleetiq.tn`;

    const createRes = await request(app)
      .post('/api/clients')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nom: 'Client',
        prenom: 'Admin',
        email,
        password: 'test1234',
        telephone: '+216 22 333 444',
        permis: 'TN123456',
        adresse: 'Tunis',
      });

    expect(createRes.statusCode).toBe(201);
    expect(createRes.body.data.email).toBe(email);
    expect(createRes.body.data.role).toBe('client');
    expect(createRes.body.data.motDePasse).toBeUndefined();
    expect(createRes.body.data.permis).toBe('TN123456');

    const clientId = createRes.body.data._id;

    const searchRes = await request(app)
      .get('/api/clients/search')
      .query({ q: email })
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(searchRes.statusCode).toBe(200);
    expect(searchRes.body.data.some((client) => client.email === email)).toBe(true);

    const updateRes = await request(app)
      .put(`/api/clients/${clientId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ telephone: '+216 99 888 777', permis: 'TN654321' });
    expect(updateRes.statusCode).toBe(200);
    expect(updateRes.body.data.telephone).toBe('+216 99 888 777');
    expect(updateRes.body.data.permis).toBe('TN654321');

    const deleteRes = await request(app)
      .delete(`/api/clients/${clientId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(deleteRes.statusCode).toBe(200);
  });
});
