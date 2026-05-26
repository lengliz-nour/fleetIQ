const request = require('supertest');
const app = require('../app');
const { createReservationFixture, getAdminToken } = require('./helpers');

let tokenClient = '';
let tokenAdmin = '';
let reservationId = '';
let vehiculeId = '';
let incidentId = '';

beforeAll(async () => {
  tokenAdmin = await getAdminToken();
  const fixture = await createReservationFixture('client.incident.full@fleetiq.tn');
  tokenClient = fixture.token;
  reservationId = fixture.reservation._id.toString();
  vehiculeId = fixture.vehicule._id.toString();
});

describe('Incidents - cycle complet', () => {
  test('Client declare un incident', async () => {
    const res = await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${tokenClient}`)
      .send({
        reservationId,
        vehiculeId,
        type: 'panne',
        description: 'Panne moteur pendant le trajet de test',
      });

    expect(res.statusCode).toBe(201);
    incidentId = res.body.data._id;
  });

  test('Client lit un incident', async () => {
    const res = await request(app)
      .get(`/api/incidents/${incidentId}`)
      .set('Authorization', `Bearer ${tokenClient}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data._id).toBe(incidentId);
  });

  test('Admin resout un incident', async () => {
    const res = await request(app)
      .put(`/api/incidents/${incidentId}/traiter`)
      .set('Authorization', `Bearer ${tokenAdmin}`)
      .send({ statut: 'resolu', coutReparation: 50, notes: 'Repare' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.statut).toBe('resolu');
  });

  test('Incident inexistant -> 404', async () => {
    const res = await request(app)
      .get('/api/incidents/000000000000000000000000')
      .set('Authorization', `Bearer ${tokenAdmin}`);

    expect(res.statusCode).toBe(404);
  });
});
