const request = require('supertest');
const app = require('../app');
const Utilisateur = require('../models/Utilisateur');

const getData = (body) => body.data ?? body.results ?? body;
const getToken = (body) => body.token ?? body.data?.token;

// Les routes retournent parfois le tableau directement, parfois dans data/results.
const isArray = (body) => {
  if (!body) return false;
  if (Array.isArray(body)) return true;
  if (body.data && Array.isArray(body.data)) return true;
  if (body.results && Array.isArray(body.results)) return true;
  if (body.vehicules && Array.isArray(body.vehicules)) return true;
  if (body.agences && Array.isArray(body.agences)) return true;
  if (body.reservations && Array.isArray(body.reservations)) return true;
  return false;
};

async function registerAndLogin(email, password = 'test1234', role = 'client') {
  if (role === 'client') {
    await request(app).post('/api/auth/register').send({
      nom: 'Test',
      prenom: role,
      email,
      motDePasse: password,
    }).catch(() => {});
  } else {
    const user = await Utilisateur.findOne({ email }).select('+motDePasse');
    if (user) {
      user.nom = 'Test';
      user.prenom = role;
      user.motDePasse = password;
      user.role = role;
      user.status = 'approved';
      await user.save();
    } else {
      await Utilisateur.create({
        nom: 'Test',
        prenom: role,
        email,
        motDePasse: password,
        role,
        status: 'approved',
      });
    }
  }

  const res = await request(app).post('/api/auth/login').send({ email, motDePasse: password });
  return getToken(res.body) || '';
}

async function getAdminToken() {
  return registerAndLogin('superadmin.jest@fleetiq.tn', 'admin1234', 'superadmin');
}

async function getClientToken(email = 'client.jest@fleetiq.tn') {
  return registerAndLogin(email, 'test1234', 'client');
}

async function createReservationFixture(email = 'fixture.client@fleetiq.tn') {
  const Agence = require('../models/Agence');
  const Reservation = require('../models/Reservation');
  const Vehicule = require('../models/Vehicule');

  const token = await registerAndLogin(email, 'test1234', 'client');
  const client = await Utilisateur.findOne({ email });
  const suffix = `${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  const agence = await Agence.create({
    nom: `Agence Fixture ${suffix}`,
    ville: 'Tunis',
    adresse: 'Rue Fixture',
  });

  const vehicule = await Vehicule.create({
    immatriculation: `FIX-${suffix}`,
    marque: 'Toyota',
    modele: 'Yaris',
    annee: 2022,
    tarifJour: 80,
    statut: 'disponible',
    categorie: 'economique',
    carburant: 'essence',
    transmission: 'manuelle',
    nombrePlaces: 5,
    agence: agence._id,
  });

  const reservation = await Reservation.create({
    client: client._id,
    vehicule: vehicule._id,
    agenceDepart: agence._id,
    agenceRetour: agence._id,
    dateDeb: new Date('2026-10-01'),
    dateFin: new Date('2026-10-05'),
    prixBase: 320,
    prixTotal: 320,
    statut: 'en_attente',
  });

  return { token, client, agence, vehicule, reservation };
}

module.exports = {
  getData,
  getToken,
  isArray,
  registerAndLogin,
  getAdminToken,
  getClientToken,
  createReservationFixture,
};
