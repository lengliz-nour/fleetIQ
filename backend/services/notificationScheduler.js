/**
 * ==============================================================================
 * FICHIER : services/notificationScheduler.js
 * RÔLE    : Planificateur (Cron) déclenchant la vérification et l'envoi périodique des notifications
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const schedule = require('node-schedule');
const Reservation = require('../models/Reservation');
const NotificationService = require('./notificationService');
const logger = require('../config/logger');

class NotificationScheduler {
  static startScheduler() {
    logger.info('Notification scheduler initialized');

    schedule.scheduleJob('0 10 * * *', async () => {
      try {
        await this.sendPickupReminders();
      } catch (err) {
        logger.error(`Notification reminder job error: ${err.message}`);
      }
    });
  }

  static async sendPickupReminders() {
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const windowStart = new Date(tomorrow.getTime() - 60 * 60 * 1000);
    const windowEnd = new Date(tomorrow.getTime() + 60 * 60 * 1000);

    const reservations = await Reservation.find({
      statut: 'confirmee',
      dateDeb: { $gte: windowStart, $lte: windowEnd },
      reminderSent: { $ne: true },
    }).populate('client vehicule agenceDepart');

    let sent = 0;
    for (const reservation of reservations) {
      try {
        await NotificationService.sendReminderEmail(reservation, reservation.client);
        reservation.reminderSent = true;
        await reservation.save();
        sent += 1;
      } catch (err) {
        logger.error(`Reminder email error for reservation ${reservation._id}: ${err.message}`);
      }
    }

    logger.info(`Pickup reminders sent: ${sent}/${reservations.length}`);
    return sent;
  }
}

module.exports = NotificationScheduler;
