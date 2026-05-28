require('dotenv').config();
const mongoose = require('mongoose');
const Agence = require('../models/Agence');
const Vehicule = require('../models/Vehicule');
const Utilisateur = require('../models/Utilisateur');
const Reservation = require('../models/Reservation');

async function cleanup() {
  try {
    await mongoose.connect(process.env.MONGO_URI || process.env.MONGODB_URI);
    console.log('MongoDB connecté. Nettoyage des données de simulation...');

    // Supprimer d'abord les réservations liées aux utilisateurs sim (contrainte de référence)
    const simUsers = await Utilisateur.find({ email: /^sim_/ }).select('_id');
    const simUserIds = simUsers.map(u => u._id);
    const resReservations = await Reservation.deleteMany({ client: { $in: simUserIds } });
    console.log(`Réservations sim supprimées: ${resReservations.deletedCount}`);

    const resVehicules = await Vehicule.deleteMany({ immatriculation: /^SIM_/ });
    console.log(`Véhicules supprimés: ${resVehicules.deletedCount}`);

    const resAgences = await Agence.deleteMany({ nom: /^SIMULATION_/ });
    console.log(`Agences supprimées: ${resAgences.deletedCount}`);

    const resUsers = await Utilisateur.deleteMany({ email: /^sim_/ });
    console.log(`Utilisateurs (sim) supprimés: ${resUsers.deletedCount}`);

    console.log('Nettoyage terminé avec succès.');
  } catch (error) {
    console.error('Erreur lors du nettoyage:', error);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
}

cleanup();
