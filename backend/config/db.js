/**
 * ==============================================================================
 * FICHIER : config/db.js
 * RÔLE    : Configure la connexion à la base de données MongoDB avec Mongoose
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const mongoose = require('mongoose');
const logger = require('./logger');

const connectDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/fleetiq';
    const conn = await mongoose.connect(uri);
    logger.info(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error(`MongoDB connection error: ${error.message}`);

    if (process.env.NODE_ENV === 'test') {
      throw error;
    }

    process.exit(1);
  }
};

module.exports = connectDB;
