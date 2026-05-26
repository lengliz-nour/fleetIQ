const request = require('supertest');
const app = require('../app');
const { getAdminToken, registerAndLogin } = require('./helpers');
const Utilisateur = require('../models/Utilisateur');
const Agence = require('../models/Agence');

let tokenAdmin  = '';
let tokenClient = '';
let adminUserId = '';
let agenceAdminId = '';

beforeAll(async () => {
  tokenAdmin  = await getAdminToken();
  tokenClient = await registerAndLogin('client.admin.test@fleetiq.tn', 'test1234', 'client');

  const agence = await Agence.create({ nom: `AdminTestAgence-${Date.now()}`, ville: 'Monastir', adresse: 'Rue Admin' });
  agenceAdminId = agence._id.toString();
});

// ─── CRUD users ───────────────────────────────────────────────────────────────
describe('Admin - Gestion users', () => {
  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.statusCode).toBe(401);
  });

  test('Client → 403', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(403);
  });

  test('Superadmin liste les users → 200', async () => {
    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  });

  test('Superadmin crée un admin → 201 + status approved', async () => {
    const email = `admin.created.full.${Date.now()}@fleetiq.tn`;
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nom: 'Admin', prenom: 'Créé',
        email, motDePasse: 'admin1234',
        role: 'admin', agenceId: agenceAdminId,
      });
    expect(res.statusCode).toBe(201);
    adminUserId = res.body.data._id;

    // Vérifier que le statut est bien approved (bug #7 corrigé)
    const user = await Utilisateur.findById(adminUserId);
    expect(user.status).toBe('approved');
  });

  test('L\'admin créé peut se connecter immédiatement (pas pending)', async () => {
    if (!adminUserId) return;
    const user = await Utilisateur.findById(adminUserId);
    const res = await request(app).post('/api/auth/login').send({
      email: user.email, motDePasse: 'admin1234',
    });
    expect(res.statusCode).toBe(200);
    expect(res.body.token ?? res.body.data?.token).toBeDefined();
  });

  test('Email déjà utilisé → 400', async () => {
    if (!adminUserId) return;
    const user = await Utilisateur.findById(adminUserId);
    const res = await request(app)
      .post('/api/admin/users')
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({
        nom: 'Dup', prenom: 'Admin',
        email: user.email, motDePasse: 'admin1234',
        role: 'admin', agenceId: agenceAdminId,
      });
    expect(res.statusCode).toBe(400);
  });

  test('Superadmin lit un user par ID → 200', async () => {
    if (!adminUserId) return;
    const res = await request(app)
      .get(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data._id).toBe(adminUserId);
  });

  test('Superadmin met à jour un user → 200', async () => {
    if (!adminUserId) return;
    const res = await request(app)
      .put(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ telephone: '+216 72 000 111' });
    expect(res.statusCode).toBe(200);
  });

  test('Superadmin supprime un user → 200', async () => {
    if (!adminUserId) return;
    const res = await request(app)
      .delete(`/api/admin/users/${adminUserId}`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);

    const user = await Utilisateur.findById(adminUserId);
    expect(user).toBeNull();
  });
});

// ─── System overview ──────────────────────────────────────────────────────────
describe('Admin - Overview système', () => {
  test('GET /api/admin/stats/overview → 200', async () => {
    const res = await request(app)
      .get('/api/admin/stats/overview')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toBeDefined();
    expect(res.body.data.vehicules).toBeDefined();
    expect(res.body.data.reservations).toBeDefined();
  });

  test('Client → 403', async () => {
    const res = await request(app)
      .get('/api/admin/stats/overview')
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(403);
  });
});

// ─── Demandes admin (request flow) ───────────────────────────────────────────
describe('Admin - Flux approbation', () => {
  let pendingUserId = '';

  beforeAll(async () => {
    const email = `admin.request.${Date.now()}@fleetiq.tn`;
    const res = await request(app).post('/api/auth/request-admin').send({
      nom: 'Demande', prenom: 'Admin',
      email, motDePasse: 'admin1234',
      agenceId: agenceAdminId,
      agenceNom: 'Agence Test',
      message: 'Je veux être admin',
    });
    if (res.statusCode === 201 || res.statusCode === 200) {
      pendingUserId = res.body.data?._id ?? '';
    }
  });

  test('GET /api/admin/requests (pending) → 200', async () => {
    const res = await request(app)
      .get('/api/admin/requests')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('Approuver une demande → 200', async () => {
    if (!pendingUserId) return;
    const res = await request(app)
      .put(`/api/admin/requests/${pendingUserId}/approve`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    const user = await Utilisateur.findById(pendingUserId);
    expect(user.status).toBe('approved');
  });

  test('Re-approuver déjà approuvé → 400', async () => {
    if (!pendingUserId) return;
    const res = await request(app)
      .put(`/api/admin/requests/${pendingUserId}/approve`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(400);
  });
});

// ─── Assigner agence ──────────────────────────────────────────────────────────
describe('Admin - Assigner agence', () => {
  test('Superadmin assigne un admin à une agence → 200', async () => {
    // Créer un admin sans agence
    const email = `admin.assign.${Date.now()}@fleetiq.tn`;
    const u = await Utilisateur.create({
      nom: 'Assign', prenom: 'Admin',
      email, motDePasse: 'admin1234',
      role: 'admin', status: 'approved',
    });
    const res = await request(app)
      .put(`/api/admin/users/${u._id}/assign-agence`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ agenceId: agenceAdminId });
    expect(res.statusCode).toBe(200);
    expect(res.body.data.agence).toBeDefined();
  });
});
