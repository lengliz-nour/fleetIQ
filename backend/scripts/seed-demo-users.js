require('dotenv').config();
const mongoose = require('mongoose');

const Agence = require('../models/Agence');
const Utilisateur = require('../models/Utilisateur');

const MONGO_URI = process.env.MONGODB_URI || process.env.MONGO_URI || 'mongodb://localhost:27017/fleetiq';

const demoUsers = [
  {
    nom: 'Test',
    prenom: 'Client',
    email: 'client@test.tn',
    motDePasse: 'test123',
    role: 'client',
    status: 'approved',
  },
  {
    nom: 'Super',
    prenom: 'Admin',
    email: 'superadmin@fleetiq.tn',
    motDePasse: 'admin123',
    role: 'superadmin',
    status: 'approved',
  },
];

async function upsertUser(data) {
  const existing = await Utilisateur.findOne({ email: data.email }).select('+motDePasse');

  if (existing) {
    existing.nom = data.nom;
    existing.prenom = data.prenom;
    existing.role = data.role;
    existing.status = data.status;
    existing.motDePasse = data.motDePasse;
    if (data.agence) existing.agence = data.agence;
    await existing.save();
    return 'updated';
  }

  await Utilisateur.create(data);
  return 'created';
}

async function main() {
  await mongoose.connect(MONGO_URI);
  console.log(`MongoDB connected: ${MONGO_URI}`);

  let tunisAgence = await Agence.findOne({ ville: /tunis/i });
  if (!tunisAgence) {
    tunisAgence = await Agence.create({
      nom: 'Agence FleetIQ Tunis',
      ville: 'Tunis',
      adresse: 'Tunis, Tunisie',
      telephone: '+216 XX XXX XXX',
      coordonnees: { lat: 36.819, lng: 10.1658 },
      populariteVille: 1,
      niveauFlux: 'equilibre',
    });
    console.log('created agence: Agence FleetIQ Tunis');
  }

  for (const user of demoUsers) {
    const result = await upsertUser(user);
    console.log(`${result}: ${user.email}`);
  }

  const adminResult = await upsertUser({
    nom: 'Admin',
    prenom: 'Tunis',
    email: 'admin.tunis@fleetiq.tn',
    motDePasse: 'admin123',
    role: 'admin',
    status: 'approved',
    agence: tunisAgence._id,
  });

  const admin = await Utilisateur.findOne({ email: 'admin.tunis@fleetiq.tn' });
  await Agence.findByIdAndUpdate(tunisAgence._id, { admin: admin._id });
  console.log(`${adminResult}: admin.tunis@fleetiq.tn`);

  await mongoose.disconnect();
  console.log('Demo users ready.');
}

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
