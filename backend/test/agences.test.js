const request = require('supertest');
const app = require('../app');
const { isArray, getAdminToken } = require('./helpers');

let tokenAdmin = '';
let agenceId = '';

beforeAll(async () => {
  tokenAdmin = await getAdminToken();
}, 30000);

describe(' Agences - GET', () => {
  test('GET /api/agences - liste', async () => {
    const res = await request(app).get('/api/agences');
    expect(res.statusCode).toBe(200);
    expect(isArray(res.body)).toBe(true);
  });

  test('GET /api/agences?ville=Tunis', async () => {
    const res = await request(app).get('/api/agences?ville=Tunis');
    expect(res.statusCode).toBe(200);
  });

  test('GET /api/agences/:id inexistant → 404', async () => {
    const res = await request(app).get('/api/agences/000000000000000000000000');
    expect(res.statusCode).toBe(404);
  });
});

describe('Agences - POST', () => {
  test('Créer agence avec superadmin', async () => {
    const res = await request(app)
      .post('/api/agences')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ nom: 'Agence Jest Tunis', ville: 'Tunis', adresse: 'Rue Jest, Tunis' });
    expect([200, 201]).toContain(res.statusCode);
    agenceId = res.body._id ?? res.body.data?._id ?? '';
  });

  test('Créer agence sans token → 401', async () => {
    const res = await request(app).post('/api/agences').send({ nom: 'Test' });
    expect(res.statusCode).toBe(401);
  });
});

describe(' Agences - PUT', () => {
  test('Modifier agence avec admin', async () => {
    if (!agenceId) return;
    const res = await request(app)
      .put(`/api/agences/${agenceId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ telephone: '+216 71 999 999' });
    expect([200, 201]).toContain(res.statusCode);
  });
});

describe(' Agences - DELETE', () => {
  test('Supprimer agence avec superadmin', async () => {
    if (!agenceId) return;
    const res = await request(app)
      .delete(`/api/agences/${agenceId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect([200, 204]).toContain(res.statusCode);
  });
});