/**
 * ==============================================================================
 * FICHIER : services/relocationScheduler.js
 * RÔLE    : Planificateur automatique des tâches d'évaluation de l'état de la flotte
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const schedule = require('node-schedule');
const RelocationService = require('./relocationService');
const FleetNotificationService = require('./fleetNotificationService');
const FleetAuditService = require('./fleetAuditService');
const { SmartRelocation, RelocationMission } = require('../models/SmartRelocation');
const Vehicule = require('../models/Vehicule');
const fleetConfig = require('../config/fleetConfig');
const logger = require('../config/logger');

const CRITICAL_SHORTAGE = Number(fleetConfig.thresholds?.CRITICAL_MANQUE || -5);
const EXPIRATION_HOURS = Number(fleetConfig.scheduling?.EXPIRATION_SUGGESTION_HOURS || 48);
const AUTO_MISSION = process.env.RELOCATION_AUTO_MISSION === 'true';
const AUTO_SCORE_MAX = Number(process.env.RELOCATION_AUTO_MISSION_SCORE_COMPOSITE_MAX || 420);

class RelocationScheduler {
  static startScheduler() {
    logger.info('Relocation scheduler initialized');

    schedule.scheduleJob('0 */6 * * *', () => RelocationScheduler.runAnalyseEtSuggestions());
    schedule.scheduleJob('0 * * * *', () => RelocationScheduler.detecterCasCritiques());
    schedule.scheduleJob('0 3 * * *', () => RelocationScheduler.nettoyerSuggestionsExpirees());
    schedule.scheduleJob('0 */2 * * *', () => RelocationScheduler.verifierMissionsExpirees());

    RelocationScheduler.runAnalyseEtSuggestions();
  }

  static async runAnalyseEtSuggestions() {
    try {
      const { suggestions, stats } = await RelocationService.proposerRetourOptimise();
      const surplusCount = stats.filter((item) => item.niveau === 'surplus').length;
      const shortageCount = stats.filter((item) => item.niveau === 'manque').length;

      logger.info(
        `Fleet analysis completed: ${surplusCount} surplus, ${shortageCount} shortage, ${suggestions.length} suggestions`
      );

      if (!AUTO_MISSION || !suggestions.length) return;

      for (const suggestion of suggestions) {
        const composite = suggestion.scoreComposite;
        if (composite == null || composite > AUTO_SCORE_MAX) continue;

        try {
          await RelocationService.creerMission(suggestion.relocation._id);
          logger.info(
            `Auto relocation mission created: ${suggestion.de} -> ${suggestion.vers}, scoreComposite=${composite}`
          );
        } catch (err) {
          logger.error(`Auto relocation mission error: ${err.message}`);
        }
      }
    } catch (err) {
      logger.error(`Relocation analysis job error: ${err.message}`);
    }
  }

  static async detecterCasCritiques() {
    try {
      const stats = await RelocationService.analyserFlux();
      const criticalCases = stats.filter((item) =>
        (typeof item.surplus === 'number' && item.surplus <= CRITICAL_SHORTAGE) ||
        (typeof item.besoin === 'number' && item.besoin >= Math.abs(CRITICAL_SHORTAGE))
      );

      if (!criticalCases.length) return;

      logger.warn(`Critical shortage detected in ${criticalCases.length} agency/agencies`);

      for (const item of criticalCases) {
        await FleetNotificationService.notifyFleetAdmins({
          type: 'shortage',
          titre: `Shortage critique - ${item.nomAgence}`,
          corps: `${item.ville}: besoin environ ${item.besoin ?? -item.surplus}`,
          niveau: 'critique',
          agenceIds: [item.agence],
          meta: { fluxPiece: item },
        });

        try {
          await FleetAuditService.log({
            type: 'shortage_critique',
            titre: item.ville,
            agenceIds: [item.agence],
            payload: {
              surplus: item.surplus,
              besoin: item.besoin,
              niveau: item.niveau,
            },
          });
        } catch (err) {
          logger.warn(`Critical shortage audit skipped: ${err.message}`);
        }

        const existing = await SmartRelocation.findOne({
          agenceManque: item.agence,
          statut: { $in: ['suggere', 'approuve', 'en_cours'] },
        });

        if (!existing) {
          await RelocationScheduler.runAnalyseEtSuggestions();
          break;
        }
      }
    } catch (err) {
      logger.error(`Critical shortage detection error: ${err.message}`);
    }
  }

  static async nettoyerSuggestionsExpirees() {
    try {
      const expirationDate = new Date(Date.now() - EXPIRATION_HOURS * 60 * 60 * 1000);
      const result = await SmartRelocation.deleteMany({
        statut: 'suggere',
        createdAt: { $lt: expirationDate },
      });

      if (result.deletedCount > 0) {
        logger.info(`Expired relocation suggestions removed: ${result.deletedCount}`);
      }
    } catch (err) {
      logger.error(`Relocation suggestion cleanup error: ${err.message}`);
    }
  }

  static async verifierMissionsExpirees() {
    try {
      const expiredMissions = await RelocationMission.find({
        etatMission: { $in: ['en_attente', 'en_cours'] },
        dateLimite: { $lt: new Date() },
      }).populate('vehicules');

      for (const mission of expiredMissions) {
        mission.etatMission = 'annulee';
        await mission.save();

        if (mission.vehicules?.length > 0) {
          await Vehicule.updateMany(
            { _id: { $in: mission.vehicules.map((vehicle) => vehicle._id || vehicle) } },
            { statut: 'disponible' }
          );
        }

        if (mission.smartRelocation) {
          await SmartRelocation.findByIdAndUpdate(mission.smartRelocation, { statut: 'annule' });
        }

        logger.info(`Expired relocation mission cancelled: ${mission.villeDepart} -> ${mission.villeArrivee}`);
      }
    } catch (err) {
      logger.error(`Expired mission verification error: ${err.message}`);
    }
  }
}

module.exports = RelocationScheduler;
