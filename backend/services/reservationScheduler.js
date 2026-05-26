/**
 * ==============================================================================
 * FICHIER : services/reservationScheduler.js
 * RÔLE    : Planificateur automatique vérifiant les expirations ou retards de réservations
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const schedule = require('node-schedule');
const Reservation = require('../models/Reservation');
const FleetBalanceService = require('./fleetBalanceService');
const fleetConfig = require('../config/fleetConfig');
const logger = require('../config/logger');

class ReservationScheduler {
  static startScheduler() {
    logger.info('Reservation scheduler initialized');

    schedule.scheduleJob('*/30 * * * *', async () => {
      try {
        const result = await Reservation.autoTransitionAll();
        if (result.started > 0 || result.ended > 0) {
          logger.info(`Reservation transitions: ${result.started} started, ${result.ended} ended`);
        }
      } catch (err) {
        logger.error(`Reservation scheduler error: ${err.message}`);
      }
    });

    const intervalHours = Math.max(1, Number(fleetConfig.scheduling.ANALYSE_INTERVAL_HOURS) || 6);
    schedule.scheduleJob(`0 */${intervalHours} * * *`, async () => {
      try {
        const rows = await FleetBalanceService.analyseParAgences();
        const surplus = rows.filter((row) => row.niveau === 'surplus').length;
        const manque = rows.filter((row) => row.niveau === 'manque').length;
        logger.info(`Fleet balance analysis persisted: ${surplus} surplus, ${manque} manque`);
      } catch (err) {
        logger.error(`Fleet balance analysis scheduler error: ${err.message}`);
      }
    });
  }
}

module.exports = ReservationScheduler;
