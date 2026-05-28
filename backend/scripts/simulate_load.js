require('dotenv').config();

const axios = require('axios');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { io } = require('socket.io-client');

const Agence = require('../models/Agence');
const Reservation = require('../models/Reservation');
const Utilisateur = require('../models/Utilisateur');
const Vehicule = require('../models/Vehicule');

const API_URL = process.env.API_URL || 'http://localhost:5000/api';
const SOCKET_URL = process.env.SOCKET_URL || 'http://localhost:5000';
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;
const JWT_SECRET = process.env.JWT_SECRET || 'secret';

const SIM_EMAIL_PREFIX = 'sim_';
const SIM_AGENCE_PREFIX = 'SIMULATION_';
const SIM_VEHICLE_PREFIX = 'SIM_';

const LOAD_TEST_RESERVATIONS = 50;
const SOCKET_TIMEOUT_MS = 5000;
const SOCKET_EVENT_GRACE_MS = 1500;
const ONE_DAY_MS = 24 * 60 * 60 * 1000;

function logSection(title) {
  console.log('====================================================');
  console.log(title);
  console.log('====================================================');
}

function createToken(user, role) {
  return jwt.sign({ id: user._id, role }, JWT_SECRET, { expiresIn: '1h' });
}

function buildVehicles(agences) {
  const templates = [
    { count: 1500, prefix: 'A', agence: agences.surplus._id, marque: 'Renault', modele: 'Clio', annee: 2024, tarifJour: 80 },
    { count: 100, prefix: 'B', agence: agences.manque._id, marque: 'Peugeot', modele: '208', annee: 2023, tarifJour: 90 },
    { count: 400, prefix: 'C', agence: agences.equilibre._id, marque: 'VW', modele: 'Polo', annee: 2023, tarifJour: 85 }
  ];

  return templates.flatMap(({ count, prefix, ...vehicle }) =>
    Array.from({ length: count }, (_, index) => ({
      ...vehicle,
      immatriculation: `${SIM_VEHICLE_PREFIX}${prefix}_${index}`,
      statut: 'disponible',
      categorie: 'economique'
    }))
  );
}

async function cleanupSimulationData() {
  // Chercher les IDs AVANT de supprimer les utilisateurs
  const simUsers = await Utilisateur.find({ email: new RegExp(`^${SIM_EMAIL_PREFIX}`) }).select('_id');
  const simUserIds = simUsers.map(u => u._id);

  if (simUserIds.length > 0) {
    await Reservation.deleteMany({ client: { $in: simUserIds } });
  }

  await Promise.all([
    Agence.deleteMany({ nom: new RegExp(`^${SIM_AGENCE_PREFIX}`) }),
    Vehicule.deleteMany({ immatriculation: new RegExp(`^${SIM_VEHICLE_PREFIX}`) }),
    Utilisateur.deleteMany({ email: new RegExp(`^${SIM_EMAIL_PREFIX}`) })
  ]);
}

async function createSimulationUsers() {
  const [superadmin, client] = await Utilisateur.create([
    { nom: 'SA', prenom: 'Sim', email: 'sim_sa@test.com', motDePasse: '123456', role: 'superadmin' },
    { nom: 'Client', prenom: 'Sim', email: 'sim_client@test.com', motDePasse: '123456', role: 'client' }
  ]);

  return {
    superadmin,
    client,
    tokenSA: createToken(superadmin, 'superadmin'),
    tokenClient: createToken(client, 'client')
  };
}

async function createSimulationAgences() {
  const [surplus, manque, equilibre] = await Agence.create([
    { nom: 'SIMULATION_SURPLUS', ville: 'Tunis', adresse: 'Rue A', niveauFlux: 'surplus' },
    { nom: 'SIMULATION_MANQUE', ville: 'Sousse', adresse: 'Rue B', niveauFlux: 'manque' },
    { nom: 'SIMULATION_EQUILIBRE', ville: 'Sfax', adresse: 'Rue C', niveauFlux: 'equilibre' }
  ]);

  return { surplus, manque, equilibre };
}

async function connectSocket(token) {
  const socket = io(SOCKET_URL, { auth: { token } });

  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Socket.IO connection timeout')), SOCKET_TIMEOUT_MS);

    socket.once('connect', () => {
      clearTimeout(timeout);
      console.log(`Socket.IO connected: ${socket.id}`);
      resolve();
    });

    socket.once('connect_error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });

  return socket;
}

function extractRecommendations(responseData) {
  return responseData?.vehicles
    || responseData?.data
    || responseData?.recommendations
    || responseData;
}

async function testRecommendationEngine(tokenClient, dateDebut, dateFin) {
  const start = Date.now();

  const response = await axios.post(`${API_URL}/recommendations`, {
    ville: 'Tunis',
    budget: 150,
    dateDebut: dateDebut.toISOString(),
    dateFin: dateFin.toISOString(),
    categorie: 'economique'
  }, {
    headers: { Authorization: `Bearer ${tokenClient}` }
  }).catch((error) => error.response);

  const recommendations = extractRecommendations(response?.data);
  const aiTime = Date.now() - start;

  if (!Array.isArray(recommendations)) {
    console.log('Unexpected recommendation response format:', typeof recommendations);
    return { aiTime, rebalancingWorking: false };
  }

  const hasSurplusBonus = recommendations.some((recommendation) =>
    recommendation.xai?.facteurs?.some((factor) => factor.toLowerCase().includes('surplus'))
  );

  if (hasSurplusBonus) {
    console.log('AI dynamic scoring detected the fleet surplus bonus.');
  } else {
    console.log('No fleet surplus bonus detected by the AI engine.');
    if (recommendations[0]?.xai) {
      console.log('First result factors:', recommendations[0].xai.facteurs);
    }
  }

  return { aiTime, rebalancingWorking: hasSurplusBonus };
}

async function simulateConcurrentReservations({ agence, tokenClient, dateDebut, dateFin }) {
  const vehicles = await Vehicule.find({ agence: agence._id, statut: 'disponible' })
    .limit(LOAD_TEST_RESERVATIONS)
    .select('_id');

  const start = Date.now();

  await Promise.all(vehicles.map((vehicule) =>
    axios.post(`${API_URL}/reservations`, {
      vehicule: vehicule._id,
      agenceDepart: agence._id,
      agenceRetour: agence._id,
      dateDeb: dateDebut.toISOString(),
      dateFin: dateFin.toISOString()
    }, {
      headers: { Authorization: `Bearer ${tokenClient}` }
    }).catch(() => null)
  ));

  return Date.now() - start;
}

function printReport({ aiTime, reservationTime, socketCount, rebalancingWorking }) {
  const usedMemory = process.memoryUsage();
  const heapUsedMb = Math.round((usedMemory.heapUsed / 1024 / 1024) * 100) / 100;

  logSection('                 TEST RESULTS                  ');
  console.log(`AI response time: ${aiTime} ms`);
  console.log(`Concurrent reservations time (${LOAD_TEST_RESERVATIONS} requests): ${reservationTime} ms`);
  console.log(`Socket.IO reservation events: ${socketCount} / ${LOAD_TEST_RESERVATIONS}`);
  console.log(`Fleet rebalancing score active: ${rebalancingWorking ? 'YES' : 'NO'}`);
  console.log(`Script heap usage: ${heapUsedMb} MB`);
  console.log('====================================================');
}

async function run() {
  if (!MONGO_URI) {
    throw new Error('Missing MONGO_URI or MONGODB_URI environment variable.');
  }

  logSection('   STARTING FLEETIQ LOAD SIMULATION (2000+ VEHICLES)   ');

  let socket;

  try {
    await mongoose.connect(MONGO_URI);
    console.log('MongoDB connected.');

    console.log('Cleaning previous simulation data...');
    await cleanupSimulationData();

    console.log('Creating simulation users...');
    const { client, tokenSA, tokenClient } = await createSimulationUsers();

    console.log('Creating simulation agencies...');
    const agences = await createSimulationAgences();

    console.log('Generating 2000 vehicles: 1500 surplus, 100 shortage, 400 balanced...');
    await Vehicule.insertMany(buildVehicles(agences));
    console.log('Inserted 2000 vehicles.');

    console.log('Connecting Socket.IO as superadmin...');
    socket = await connectSocket(tokenSA);

    let socketCount = 0;
    socket.on('reservation:created', () => {
      socketCount += 1;
    });

    const dateDebut = new Date();
    const dateFin = new Date(Date.now() + ONE_DAY_MS);

    console.log('Testing AI recommendation and fleet rebalancing...');
    const { aiTime, rebalancingWorking } = await testRecommendationEngine(tokenClient, dateDebut, dateFin);

    console.log(`Simulating ${LOAD_TEST_RESERVATIONS} concurrent reservations...`);
    const reservationTime = await simulateConcurrentReservations({
      agence: agences.surplus,
      tokenClient,
      dateDebut,
      dateFin
    });

    await new Promise((resolve) => setTimeout(resolve, SOCKET_EVENT_GRACE_MS));

    printReport({ aiTime, reservationTime, socketCount, rebalancingWorking });

    console.log('Cleaning final simulation data...');
    await cleanupSimulationData();
  } finally {
    if (socket) socket.disconnect();
    await mongoose.disconnect();
  }
}

run()
  .then(() => {
    console.log('Simulation completed successfully.');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Critical simulation error:', error);
    process.exit(1);
  });
