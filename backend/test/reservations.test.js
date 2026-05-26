const request = require('supertest');
const app = require('../app');
const { getAdminToken, registerAndLogin } = require('./helpers');
const Reservation = require('../models/Reservation');
const Vehicule    = require('../models/Vehicule');
const Agence      = require('../models/Agence');
const Utilisateur = require('../models/Utilisateur');

let tokenClient  = '';
let tokenClient2 = ''; // second client — test accès croisé
let tokenAdmin   = '';
let reservationId = '';
let vehiculeId    = '';
let agenceId      = '';
let clientId      = '';

beforeAll(async () => {
  tokenAdmin   = await getAdminToken();
  tokenClient  = await registerAndLogin('res.client1@fleetiq.tn', 'test1234', 'client');
  tokenClient2 = await registerAndLogin('res.client2@fleetiq.tn', 'test1234', 'client');

  const client = await Utilisateur.findOne({ email: 'res.client1@fleetiq.tn' });
  clientId = client._id.toString();

  let agence = await Agence.findOne({ nom: 'Agence Res Full Test' });
  if (!agence) {
    agence = await Agence.create({ nom: 'Agence Res Full Test', ville: 'Tunis', adresse: 'Rue Res' });
  }
  agenceId = agence._id.toString();

  const immat = `RES-FULL-${Date.now()}`;
  const v = await Vehicule.create({
    immatriculation: immat,
    marque: 'Renault', modele: 'Clio',
    annee: 2023, tarifJour: 80,
    statut: 'disponible', categorie: 'economique',
    carburant: 'essence', transmission: 'manuelle',
    nombrePlaces: 5, agence: agence._id,
  });
  vehiculeId = v._id.toString();
});

// ─── Création réservation ────────────────────────────────────────────────────
describe('Réservations - Création', () => {
  test('Client crée une réservation valide (aller-retour) → 201', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: vehiculeId, agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2026-11-01', dateFin: '2026-11-05',
      });
    expect([200, 201]).toContain(res.statusCode);
    expect(res.body.success).toBe(true);
    expect(Object.prototype.hasOwnProperty.call(res.body.data || {}, 'prix' + 'Dynamique')).toBe(false);
    expect(res.body.data?.prixBase).toBe(80 * 4);
    reservationId = res.body.data?._id ?? '';
  });

  test('Chevauchement de dates → 409', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: vehiculeId, agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2026-11-02', dateFin: '2026-11-04', // chevauche la première
      });
    expect(res.statusCode).toBe(409);
  });

  test('Véhicule non disponible → 400', async () => {
    // Mettre le véhicule en maintenance
    const immat2 = `RES-INDISPO-${Date.now()}`;
    const v2 = await Vehicule.create({
      immatriculation: immat2, marque: 'Peugeot', modele: '208',
      annee: 2021, tarifJour: 70,
      statut: 'en_maintenance', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: v2._id.toString(), agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2026-12-01', dateFin: '2026-12-05',
      });
    expect(res.statusCode).toBe(400);
  });

  test('agenceDepart manquant → 400', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: vehiculeId,
        dateDeb: '2026-12-01', dateFin: '2026-12-05',
      });
    expect(res.statusCode).toBe(400);
  });

  test('Date de début dans le passé → 400', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: vehiculeId, agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2020-01-01', dateFin: '2020-01-05',
      });
    expect(res.statusCode).toBe(400);
  });

  test('Date fin avant date début → 400', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: vehiculeId, agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2026-11-10', dateFin: '2026-11-05',
      });
    expect(res.statusCode).toBe(400);
  });

  test('Sans token → 401', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .send({ vehicule: vehiculeId, agenceDepart: agenceId, dateDeb: '2026-12-01', dateFin: '2026-12-05' });
    expect(res.statusCode).toBe(401);
  });
});

// ─── Lecture réservations ────────────────────────────────────────────────────
describe('Réservations - Lecture', () => {
  test('Client voit ses réservations → 200', async () => {
    const res = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(200);
  });

  test('Admin voit toutes les réservations → 200', async () => {
    const res = await request(app)
      .get('/api/reservations')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
  });

  test('Sans token → 401', async () => {
    const res = await request(app).get('/api/reservations');
    expect(res.statusCode).toBe(401);
  });

  test('Client 2 ne peut PAS voir la réservation de client 1 → 403', async () => {
    if (!reservationId) return;
    const res = await request(app)
      .get(`/api/reservations/${reservationId}`)
      .set('Authorization', `Bearer ${tokenClient2}`);
    expect(res.statusCode).toBe(403);
  });

  test('ID invalide → 400 ou 404', async () => {
    const res = await request(app)
      .get('/api/reservations/id-pas-valide')
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect([400, 404]).toContain(res.statusCode);
  });
});

// ─── Confirmation et paiement ────────────────────────────────────────────────
describe('Réservations - Confirmation & Paiement', () => {
  test('Admin confirme une réservation en_attente → 200 + statut confirmee', async () => {
    if (!reservationId) return;
    const res = await request(app)
      .put(`/api/reservations/${reservationId}/confirmer`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(200);
    expect(res.body.data?.statut).toBe('confirmee');
  });

  test('Vehicule passe a reserve apres confirmation future', async () => {
    if (!vehiculeId) return;
    const v = await Vehicule.findById(vehiculeId);
    expect(v.statut).toBe('reserve');
  });

  test('Double confirmation → 400', async () => {
    if (!reservationId) return;
    const res = await request(app)
      .put(`/api/reservations/${reservationId}/confirmer`)
      .set('Authorization', `Bearer ${tokenAdmin}`);
    expect(res.statusCode).toBe(400);
  });

  test('Client effectue un paiement via /:id/paiement → 201', async () => {
    // Créer une nouvelle réservation fraîche pour ce test
    const immat3 = `PAY-TEST-${Date.now()}`;
    const v3 = await Vehicule.create({
      immatriculation: immat3, marque: 'Kia', modele: 'Picanto',
      annee: 2022, tarifJour: 60,
      statut: 'disponible', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    const resaRes = await request(app)
      .post('/api/reservations')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        vehicule: v3._id.toString(), agenceDepart: agenceId, agenceRetour: agenceId,
        dateDeb: '2026-12-10', dateFin: '2026-12-15',
      });
    const newResaId = resaRes.body.data?._id;
    expect(newResaId).toBeDefined();

    const payRes = await request(app)
      .post(`/api/reservations/${newResaId}/paiement`)
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({ methode: 'carte', transactionID: `TXN-${Date.now()}` });
    expect(payRes.statusCode).toBe(201);
    expect(payRes.body.success).toBe(true);

    // Reservation future: le vehicule est bloque mais pas encore loue.
    const vUpdated = await Vehicule.findById(v3._id);
    expect(vUpdated.statut).toBe('reserve');
  });
});

// ─── Annulation et remboursement ─────────────────────────────────────────────
describe('Réservations - Annulation', () => {
  let resAnnulId = '';
  let resTermineeId = '';

  beforeAll(async () => {
    // Créer une réservation cancellable (en_attente)
    const immat4 = `ANNUL-${Date.now()}`;
    const v4 = await Vehicule.create({
      immatriculation: immat4, marque: 'Fiat', modele: '500',
      annee: 2020, tarifJour: 55,
      statut: 'disponible', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 4, agence: agenceId,
    });
    const resa = await Reservation.create({
      client: clientId, vehicule: v4._id,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-01-10'), dateFin: new Date('2027-01-15'),
      prixBase: 275, prixTotal: 275, statut: 'en_attente',
    });
    resAnnulId = resa._id.toString();

    // Créer une réservation terminée (ne peut pas être annulée)
    const immat5 = `TERMINEE-${Date.now()}`;
    const v5 = await Vehicule.create({
      immatriculation: immat5, marque: 'VW', modele: 'Polo',
      annee: 2019, tarifJour: 65,
      statut: 'disponible', categorie: 'economique',
      carburant: 'diesel', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    const resaT = await Reservation.create({
      client: clientId, vehicule: v5._id,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2025-01-01'), dateFin: new Date('2025-01-05'),
      prixBase: 260, prixTotal: 260, statut: 'terminee',
    });
    resTermineeId = resaT._id.toString();
  });

  test('Client annule sa réservation en_attente → 200', async () => {
    const res = await request(app)
      .put(`/api/reservations/${resAnnulId}/annuler`)
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(200);
  });

  test('Annuler une réservation terminée → 400', async () => {
    const res = await request(app)
      .put(`/api/reservations/${resTermineeId}/annuler`)
      .set('Authorization', `Bearer ${tokenClient}`);
    expect(res.statusCode).toBe(400);
  });

  test('Client 2 ne peut PAS annuler la réservation de client 1 → 403', async () => {
    // Créer une autre réservation pour client1
    const immat6 = `ANNUL2-${Date.now()}`;
    const v6 = await Vehicule.create({
      immatriculation: immat6, marque: 'Seat', modele: 'Ibiza',
      annee: 2021, tarifJour: 70,
      statut: 'disponible', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    const resa2 = await Reservation.create({
      client: clientId, vehicule: v6._id,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-02-01'), dateFin: new Date('2027-02-05'),
      prixBase: 280, prixTotal: 280, statut: 'en_attente',
    });
    const res = await request(app)
      .put(`/api/reservations/${resa2._id}/annuler`)
      .set('Authorization', `Bearer ${tokenClient2}`);
    expect(res.statusCode).toBe(403);
  });
});

// ─── Taux de remboursement ───────────────────────────────────────────────────
describe('Réservation - Calcul remboursement (model)', () => {
  test('Plus de 7 jours avant → 100%', () => {
    const resa = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() + 10 * 86400000),
      dateFin: new Date(Date.now() + 15 * 86400000),
      prixBase: 400, prixTotal: 400,
    });
    expect(resa.calculerTauxRemboursement()).toBe(1.0);
  });

  test('Entre 3 et 7 jours → 75%', () => {
    const resa = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() + 5 * 86400000),
      dateFin: new Date(Date.now() + 10 * 86400000),
      prixBase: 400, prixTotal: 400,
    });
    expect(resa.calculerTauxRemboursement()).toBe(0.75);
  });

  test('Entre 1 et 3 jours → 50%', () => {
    const resa = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() + 2 * 86400000),
      dateFin: new Date(Date.now() + 5 * 86400000),
      prixBase: 400, prixTotal: 400,
    });
    expect(resa.calculerTauxRemboursement()).toBe(0.5);
  });

  test('Moins de 1 jour → 25%', () => {
    const resa = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() + 6 * 3600000), // 6h
      dateFin: new Date(Date.now() + 10 * 3600000),
      prixBase: 400, prixTotal: 400,
    });
    expect(resa.calculerTauxRemboursement()).toBe(0.25);
  });

  test('Date déjà passée → 0%', () => {
    const resa = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() - 86400000), // hier
      dateFin: new Date(Date.now() + 86400000),
      prixBase: 400, prixTotal: 400,
    });
    expect(resa.calculerTauxRemboursement()).toBe(0);
  });
});

// ─── Auto-transitions ────────────────────────────────────────────────────────
describe('Réservations - autoTransitionAll', () => {
  test('Réservation confirmee avec dateDeb passée → passe en_cours', async () => {
    const immat7 = `TRANS-START-${Date.now()}`;
    const v7 = await Vehicule.create({
      immatriculation: immat7, marque: 'Nissan', modele: 'Micra',
      annee: 2020, tarifJour: 50,
      statut: 'louee', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    const resa = await Reservation.create({
      client: clientId, vehicule: v7._id,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() - 2 * 86400000), // il y a 2 jours
      dateFin: new Date(Date.now() + 3 * 86400000),
      prixBase: 250, prixTotal: 250, statut: 'confirmee',
    });

    const result = await Reservation.autoTransitionAll();
    expect(result.started).toBeGreaterThanOrEqual(1);

    const updated = await Reservation.findById(resa._id);
    expect(updated.statut).toBe('en_cours');
  });

  test('Réservation en_cours avec dateFin passée → passe terminee + véhicule disponible', async () => {
    const immat8 = `TRANS-END-${Date.now()}`;
    const v8 = await Vehicule.create({
      immatriculation: immat8, marque: 'Hyundai', modele: 'i10',
      annee: 2021, tarifJour: 50,
      statut: 'louee', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    await Reservation.create({
      client: clientId, vehicule: v8._id,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date(Date.now() - 5 * 86400000),
      dateFin: new Date(Date.now() - 1 * 86400000), // finie hier
      prixBase: 250, prixTotal: 250, statut: 'en_cours',
    });

    const result = await Reservation.autoTransitionAll();
    expect(result.ended).toBeGreaterThanOrEqual(1);

    const v8Updated = await Vehicule.findById(v8._id);
    expect(v8Updated.statut).toBe('disponible');
  });
});
