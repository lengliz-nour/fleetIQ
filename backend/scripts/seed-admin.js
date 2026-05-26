/**
 * Seed script — creates superadmin user
 * Run: node scripts/seed-admin.js
 */
require('dotenv').config();
const mongoose = require('mongoose');
const Utilisateur = require('../models/Utilisateur');
 
async function seed() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(' Connected to MongoDB');
 
  const email = process.env.ADMIN_EMAIL || 'superadmin@fleetiq.com';
  const motDePasse = process.env.ADMIN_PASSWORD || 'admin123';
 
  const exists = await Utilisateur.findOne({ email });
  if (exists) {
    await Utilisateur.updateOne({ email }, { role: 'superadmin', status: 'approved' });
    console.log(` Updated ${email} → role=superadmin, status=approved`);
  } else {
    await Utilisateur.create({
      nom: 'Super',
      prenom: 'Admin',
      email,
      motDePasse,
      role: 'superadmin',
      status: 'approved',
    });
    console.log(` Created: ${email} / ${motDePasse}`);
  }
 
  await mongoose.disconnect();
  console.log('\n Done!');
  console.log(`  Email: ${email}`);
  console.log(`  Password: ${motDePasse}`);
}
 
seed().catch(console.error);