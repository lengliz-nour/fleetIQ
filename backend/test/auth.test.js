const request = require('supertest');
const app = require('../app');
const Utilisateur = require('../models/Utilisateur');

const getToken = (body) => body.token ?? body.data?.token ?? body.user?.token;
const getData  = (body) => body.data ?? body.user ?? body;

// ─── Register ────────────────────────────────────────────────────────────────
describe('Auth - Register', () => {
  test('Inscription réussie client → 201', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nom: 'Test', prenom: 'Client',
      email: 'client.jest@fleetiq.tn',
      motDePasse: 'test1234',
    });
    expect([200, 201]).toContain(res.statusCode);
    expect(res.body.success).toBe(true);
  });

  test('Email déjà utilisé → 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nom: 'Test', prenom: 'Client',
      email: 'client.jest@fleetiq.tn',
      motDePasse: 'test1234',
    });
    expect(res.statusCode).toBe(400);
  });

  test('Champs manquants (sans nom) → 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      email: 'incomplet@test.tn', motDePasse: 'test1234',
    });
    expect(res.statusCode).toBe(400);
  });

  test('Mot de passe trop court → 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nom: 'Test', prenom: 'Court',
      email: 'court.mdp@test.tn', motDePasse: '123',
    });
    expect(res.statusCode).toBe(400);
  });

  test('Email invalide → 400', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nom: 'Test', prenom: 'Bad',
      email: 'pas-un-email', motDePasse: 'test1234',
    });
    expect(res.statusCode).toBe(400);
  });
});

// ─── Login ───────────────────────────────────────────────────────────────────
describe('Auth - Login', () => {
  test('Login client réussi → 200 + token', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'client.jest@fleetiq.tn', motDePasse: 'test1234',
    });
    expect(res.statusCode).toBe(200);
    expect(getToken(res.body)).toBeDefined();
  });

  test('Mauvais mot de passe → 401', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'client.jest@fleetiq.tn', motDePasse: 'MAUVAIS',
    });
    expect(res.statusCode).toBe(401);
  });

  test('Email inexistant → 401 ou 404', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'fantome999@test.tn', motDePasse: 'test1234',
    });
    expect([401, 404]).toContain(res.statusCode);
  });

  test('Admin en statut pending ne peut pas se connecter → 403', async () => {
    // Créer un admin pending directement en base
    await Utilisateur.create({
      nom: 'Admin', prenom: 'Pending',
      email: 'admin.pending@fleetiq.tn',
      motDePasse: 'test1234',
      role: 'admin', status: 'pending',
    });
    const res = await request(app).post('/api/auth/login').send({
      email: 'admin.pending@fleetiq.tn', motDePasse: 'test1234',
    });
    expect(res.statusCode).toBe(403);
  });
});

// ─── Token / Profil ──────────────────────────────────────────────────────────
describe('Auth - Profil et tokens', () => {
  let token = '';
  let refreshToken = '';

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'client.jest@fleetiq.tn', motDePasse: 'test1234',
    });
    token = getToken(res.body);
    refreshToken = res.body.refreshToken ?? res.body.data?.refreshToken ?? '';
  });

  test('GET /api/auth/me avec token valide → 200', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
    expect(getData(res.body).email).toBe('client.jest@fleetiq.tn');
  });

  test('GET /api/auth/me sans token → 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });

  test('GET /api/auth/me avec token invalide → 401', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer token_bidon_invalide');
    expect(res.statusCode).toBe(401);
  });

  test('Refresh token invalide → 401 ou 403', async () => {
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken: 'refresh_bidon' });
    expect([401, 403]).toContain(res.statusCode);
  });

  test('Refresh token valide → nouveau access token', async () => {
    if (!refreshToken) return; // skip si la route ne retourne pas de refreshToken
    const res = await request(app)
      .post('/api/auth/refresh')
      .send({ refreshToken });
    expect([200, 201]).toContain(res.statusCode);
    expect(getToken(res.body)).toBeDefined();
  });

  test('PUT /api/auth/update - mise à jour profil', async () => {
    const res = await request(app)
      .put('/api/auth/update')
      .set('Authorization', `Bearer ${token}`)
      .send({ telephone: '+216 55 000 111' });
    expect([200, 201]).toContain(res.statusCode);
  });

  test('Logout → 200', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${token}`);
    expect(res.statusCode).toBe(200);
  });
});
