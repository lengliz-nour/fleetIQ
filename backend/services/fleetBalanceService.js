/**
 * ==============================================================================
 * FICHIER : services/fleetBalanceService.js
 * RÔLE    : Service implémentant l'algorithme prédictif de rééquilibrage de flotte entre agences
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Agence = require('../models/Agence');
const Vehicule = require('../models/Vehicule');
const Reservation = require('../models/Reservation');
const Utilisateur = require('../models/Utilisateur');
const Incident = require('../models/Incident');
const Paiement = require('../models/Paiement');
const fleetConfig = require('../config/fleetConfig');

const IMBALANCE_W = Number(process.env.FLEET_IMBALANCE_WEIGHT || 3);

function niveauFromSurplus(surplus) {
  const { SURPLUS_MIN, MANQUE_MAX } = fleetConfig.thresholds;
  if (surplus >= SURPLUS_MIN) return 'surplus';
  if (surplus <= MANQUE_MAX) return 'manque';
  return 'equilibre';
}

/**
 * FleetBalanceService – Service principal de gestion de l’équilibre de la flotte.
 *
 * Ce service implémente l'algorithme prédictif pour calculer la demande estimée,
 * analyser l’équilibre du parc automobile par agence (stock vs demande), 
 * et évaluer les scores d'optimisation pour la relocalisation des véhicules.
 *
 * NOTE: "besoin" = demandeEstimee - vehiculesDisponibles.
 * "surplus" = vehiculesDisponibles - demandeEstimee.
 */
class FleetBalanceService {
  /**
   * Calcule la fenêtre de demande estimée pour une agence sur les 7 prochains jours.
   * L'estimation prend le maximum entre les réservations futures confirmées/en attente
   * et la moyenne historique glissante sur les 30 derniers jours.
   *
   * @param {string} agenceId - L'identifiant de l’agence ciblée.
   * @returns {Promise<{demandeEstimee: number}>} - La demande projetée pour l'agence.
   */
  static async reservationDemandWindow(agenceId) {
    const reservationsFutures = await Reservation.countDocuments({
      agenceDepart: agenceId,
      statut: { $in: ['en_attente', 'confirmee'] },
      dateDeb: { $gte: new Date(), $lte: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
    });

    const debut30j = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const historique30j = await Reservation.countDocuments({
      agenceDepart: agenceId,
      statut: { $in: ['confirmee', 'en_cours', 'terminee'] },
      createdAt: { $gte: debut30j }
    });
    const demandeHistorique = Math.round((historique30j / 30) * 7);
    const demandeEstimee = Math.max(reservationsFutures, demandeHistorique);

    return { demandeEstimee };
  }

  /**
   * Analyse l’équilibre de la flotte à l'échelle globale pour toutes les agences.
   * Compare le stock disponible actuel à la demande estimée pour évaluer
   * le besoin ou le surplus de chaque agence.
   *
   * @returns {Promise<Array>} - Tableau contenant les statistiques d'équilibre détaillées par agence.
   */
  static async analyseParAgences() {
    const now = new Date();
    const horizon7j = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const debut30j = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    const [agences, vehicleStats, futureDemand, historyDemand] = await Promise.all([
      Agence.find().select('_id nom ville').lean(),
      Vehicule.aggregate([
        {
          $group: {
            _id: '$agence',
            nombreVoitures: { $sum: 1 },
            vehiculesDisponibles: {
              $sum: { $cond: [{ $eq: ['$statut', 'disponible'] }, 1, 0] }
            }
          }
        }
      ]),
      Reservation.aggregate([
        {
          $match: {
            statut: { $in: ['en_attente', 'confirmee'] },
            dateDeb: { $gte: now, $lte: horizon7j }
          }
        },
        { $group: { _id: '$agenceDepart', count: { $sum: 1 } } }
      ]),
      Reservation.aggregate([
        {
          $match: {
            statut: { $in: ['confirmee', 'en_cours', 'terminee'] },
            createdAt: { $gte: debut30j }
          }
        },
        { $group: { _id: '$agenceDepart', count: { $sum: 1 } } }
      ])
    ]);

    const vehicleMap = new Map(vehicleStats.map((row) => [String(row._id), row]));
    const futureMap = new Map(futureDemand.map((row) => [String(row._id), row.count]));
    const historyMap = new Map(historyDemand.map((row) => [String(row._id), row.count]));

    const rows = agences.map((agence) => {
      const id = String(agence._id);
      const vehicleRow = vehicleMap.get(id) || {};
      const nombreVoitures = vehicleRow.nombreVoitures || 0;
      const vehiculesDisponiblesCount = vehicleRow.vehiculesDisponibles || 0;
      const demandeHistorique = Math.round(((historyMap.get(id) || 0) / 30) * 7);
      const demandeEstimee = Math.max(futureMap.get(id) || 0, demandeHistorique);
      const besoin = demandeEstimee - vehiculesDisponiblesCount;
      const surplus = vehiculesDisponiblesCount - demandeEstimee;

      return {
        agence: agence._id,
        ville: agence.ville,
        nomAgence: agence.nom,
        nombreVoitures,
        vehiculesDisponibles: vehiculesDisponiblesCount,
        demandeEstimee,
        besoin,
        surplus,
        niveau: niveauFromSurplus(surplus)
      };
    });

    if (rows.length) {
      await Agence.bulkWrite(rows.map((row) => ({
        updateOne: {
          filter: { _id: row.agence },
          update: { $set: { niveauFlux: row.niveau } },
        },
      })), { ordered: false });
    }

    return rows;
  }

  /**
   * Calcule la pénalité de déséquilibre (imbalance penalty) après un transfert hypothétique
   * de `n` véhicules de l'agence source vers l'agence destination.
   *
   * @param {number} besoinSrc - Besoin actuel de l’agence source.
   * @param {number} besoinDst - Besoin actuel de l’agence destination.
   * @param {number} n         - Nombre de véhicules à transférer.
   * @returns {number}         - Score de pénalité (plus la valeur est haute, moins le transfert est pertinent).
   */
  static imbalancePenaltyAfterTransfer(besoinSrc, besoinDst, n) {
    const afterS = besoinSrc + n;
    const afterD = besoinDst - n;
    return Math.round(IMBALANCE_W * (Math.abs(afterS) + Math.abs(afterD)));
  }

  /**
   * Calcule la pénalité d’imbalancement pour une paire d’agences sans transfert.
   *
   * @param {number} besoinSrc - Besoin de l’agence source.
   * @param {number} besoinDst - Besoin de l’agence destination.
   * @returns {number} - Pénalité d’imbalancement.
   */
  static imbalancePenalty(besoinSrc, besoinDst) {
    return Math.round(IMBALANCE_W * (Math.abs(besoinSrc) + Math.abs(besoinDst)));
  }

  /**
   * Calcule le score composite d'optimisation pour la relocalisation d'une flotte.
   * Ce score fusionne le coût financier du transport (DT) et la pénalité de déséquilibre de flotte.
   *
   * @param {Function} estimerCoutFn - Fonction utilitaire d'estimation des coûts de transport.
   * @param {string} villeSrc        - Ville d’origine.
   * @param {string} villeDst        - Ville de destination.
   * @param {number} nb              - Nombre de véhicules à déplacer.
   * @param {number} besoinSrc       - Besoin (demande - stock) de l’agence source.
   * @param {number} besoinDst       - Besoin (demande - stock) de l’agence destination.
   * @returns {Object}               - Détails des scores (coutTotal, imbalancePenalty, scoreComposite, etc.).
   */
  static scoreRelocationComposite(estimerCoutFn, villeSrc, villeDst, nb, besoinSrc, besoinDst) {
    const safeNb = Math.max(0, Math.floor(Number(nb) || 0));
    const { coutTotal, distanceKm, coutParVehicule } = estimerCoutFn(villeSrc, villeDst, safeNb);
    const imbalancePenaltyBefore = this.imbalancePenalty(besoinSrc, besoinDst);
    const imbalancePenaltyAfter = this.imbalancePenaltyAfterTransfer(besoinSrc, besoinDst, safeNb);
    const imbalancePenalty = imbalancePenaltyAfter;
    const scoreComposite = Math.round(coutTotal + imbalancePenalty);
    return {
      distanceKm,
      coutParVehicule,
      transportCostDT: coutTotal,
      imbalancePenaltyBefore,
      imbalancePenaltyAfter,
      imbalancePenalty,
      scoreComposite,
      scoreOptimisation: -scoreComposite,
      improvesBalance: imbalancePenaltyAfter < imbalancePenaltyBefore
    };
  }

  /**
   * Simule et projette l’impact d’une réservation « One-Way » (aller simple)
   * sur l'équilibre global de la flotte, en ajustant le stock des agences de départ et d'arrivée.
   *
   * @param {Array} fluxSlice        - L'état actuel d'équilibre de toutes les agences.
   * @param {string} agenceDepartId  - Identifiant de l’agence de départ.
   * @param {string} agenceRetourId  - Identifiant de l’agence d’arrivée.
   * @param {boolean} isOneWay       - Indique s'il s'agit d'un aller simple.
   * @returns {Object}               - Les nouvelles projections d'équilibre, incluant les listes de surplus/manque.
   */
  static impactReservationOneWay(fluxSlice, agenceDepartId, agenceRetourId, isOneWay) {
    const idD = String(agenceDepartId);
    const copy = fluxSlice.map(s => ({
      agence: s.agence,
      ville: s.ville,
      nomAgence: s.nomAgence,
      vehiculesDisponibles: s.vehiculesDisponibles,
      demandeEstimee: s.demandeEstimee,
      besoin: s.besoin,
      surplus: s.surplus,
      niveau: s.niveau,
      nombreVoitures: s.nombreVoitures
    }));

    if (!isOneWay || String(agenceRetourId) === idD) {
      return {
        message:
          "Aller-retour à la même agence : pas d'impact sur le rééquilibrage entre agences.",
        lignesProjetes: copy,
        deltaParAgence: []
      };
    }

    const idR = String(agenceRetourId);
    const deltaParAgence = [];

    copy.forEach(row => {
      const id = row.agence.toString();
      if (id === idD) {
        row.vehiculesDisponibles = Math.max(0, row.vehiculesDisponibles - 1);
      }
      if (id === idR) {
        row.vehiculesDisponibles = row.vehiculesDisponibles + 1;
      }
      row.besoin = row.demandeEstimee - row.vehiculesDisponibles;
      row.surplus = row.vehiculesDisponibles - row.demandeEstimee;
      row.niveau = niveauFromSurplus(row.surplus);
    });

    if (idR !== idD) {
      const dDepart = fluxSlice.find(a => String(a.agence) === idD);
      const dRetour = fluxSlice.find(a => String(a.agence) === idR);
      if (dDepart) {
        deltaParAgence.push({
          role: 'depart',
          agenceId: idD,
          besoinAvant: dDepart.besoin,
          besoinApres: copy.find(a => String(a.agence) === idD).besoin,
          variation: copy.find(a => String(a.agence) === idD).besoin - dDepart.besoin
        });
      }
      if (dRetour) {
        deltaParAgence.push({
          role: 'retour',
          agenceId: idR,
          besoinAvant: dRetour.besoin,
          besoinApres: copy.find(a => String(a.agence) === idR).besoin,
          variation: copy.find(a => String(a.agence) === idR).besoin - dRetour.besoin
        });
      }
    }

    const listeShortage = copy.filter(r => r.besoin > 0).sort((a, b) => b.besoin - a.besoin);
    const listeSurplus = copy.filter(r => r.besoin < 0).sort((a, b) => a.besoin - b.besoin);

    return { lignesProjetes: copy, deltaParAgence, listeShortage, listeSurplus };
  }

  /**
   * Exécute une simulation de Monte-Carlo légère pour projeter des scénarios 
   * aléatoires de demande (stress test) et identifier les agences critiques.
   *
   * @param {number} nbTuples     - Le nombre de scénarios aléatoires générés (défaut: 2000).
   * @param {boolean} seedShuffle - True pour utiliser un générateur déterministe reproductible.
   * @returns {Promise<Object>}   - Statistiques complètes de la simulation, occurrences et moyennes.
   */
  static async runBulkScenarioSimulation(nbTuples = 2000, seedShuffle = true) {
    const flux = await this.analyseParAgences();
    const agences = flux.map(f => ({ 
      agenceId: String(f.agence), 
      nomAgence: f.nomAgence,
      ville: f.ville, 
      base: f.demandeEstimee 
    }));

    let seed = 42;
    const rnd = seedShuffle ? () => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return seed / 0x7fffffff;
    } : () => Math.random();

    const samples = [];
    for (let i = 0; i < nbTuples; i++) {
      const a = agences[Math.floor(rnd() * agences.length)];
      if (!a) continue;
      const shock = rnd() > 0.5 ? Math.ceil(rnd() * 5) : -Math.ceil(rnd() * 3);
      const demandSim = Math.max(0, a.base + shock);
      samples.push({ index: i, agenceId: a.agenceId, nomAgence: a.nomAgence, ville: a.ville, demandeSimulee: demandSim });
    }

    const byAgenceCount = {};
    const sumParAgence = {};
    for (const s of samples) {
      byAgenceCount[s.agenceId] = (byAgenceCount[s.agenceId] || 0) + 1;
      sumParAgence[s.agenceId] = (sumParAgence[s.agenceId] || 0) + s.demandeSimulee;
    }
    
    const demandeMoyenneSimuleeParAgence = {};
    Object.keys(sumParAgence).forEach(id => {
      demandeMoyenneSimuleeParAgence[id] =
        Math.round(sumParAgence[id] / byAgenceCount[id]);
    });

    const equilibresApresSimulation = flux.map(row => {
      const id = String(row.agence);
      return {
        ville: row.ville,
        nomAgence: row.nomAgence,
        stockCourant: row.vehiculesDisponibles,
        demandeSimuleeMoyenne: demandeMoyenneSimuleeParAgence[id],
        besoinProjete:
          typeof demandeMoyenneSimuleeParAgence[id] === 'number'
            ? demandeMoyenneSimuleeParAgence[id] - row.vehiculesDisponibles
            : null,
        niveauObserve:
          typeof demandeMoyenneSimuleeParAgence[id] === 'number' &&
          demandeMoyenneSimuleeParAgence[id] > row.vehiculesDisponibles + 2
            ? 'manque_simule'
            : typeof demandeMoyenneSimuleeParAgence[id] === 'number' &&
                demandeMoyenneSimuleeParAgence[id] < row.vehiculesDisponibles - 3
              ? 'surplus_simule'
              : 'equilibre_simule'
      };
    });

    return {
      nbTuples: samples.length,
      occurrencesEvenementsParAgence: byAgenceCount,
      demandeMoyenneSimuleeParAgence,
      equilibresApresSimulation,
      agencesCritiquesSimulees: equilibresApresSimulation.filter(
        e => e.niveauObserve === 'manque_simule'
      ),
      echantillon: samples.slice(0, Math.min(samples.length, 80)),
      totalEchantillonRetourne: Math.min(samples.length, 80),
      generatedAt: new Date()
    };
  }

  /**
   * Calcule et agrège les indicateurs clés de performance (KPI) relatifs à la flotte 
   * pour affichage sur le Dashboard d'administration.
   *
   * @param {string} [agenceId] - Identifiant de l'agence ciblée (optionnel, global si omis).
   * @returns {Promise<Object>} - Objet contenant les totaux (réservations, véhicules, CA, etc.).
   */
  static async getDashboardKPIs(agenceId) {
    const vehiculeFilter = agenceId ? { agence: agenceId } : {};
    const reservationFilter = agenceId
      ? { $or: [{ agenceDepart: agenceId }, { agenceRetour: agenceId }] }
      : {};

    const [
      totalVehicules,
      vehiculesDispos,
      totalReservations,
      reservationsActives,
      totalClients,
      totalAgences,
      incidentsOuverts,
      revenus
    ] = await Promise.all([
      Vehicule.countDocuments(vehiculeFilter),
      Vehicule.countDocuments({ ...vehiculeFilter, statut: 'disponible' }),
      Reservation.countDocuments(reservationFilter),
      Reservation.countDocuments({ ...reservationFilter, statut: { $in: ['confirmee', 'en_cours'] } }),
      Utilisateur.countDocuments({ role: 'client' }),
      agenceId ? Promise.resolve(1) : Agence.countDocuments(),
      Incident.countDocuments({ statut: { $in: ['declare', 'en_cours'] } }),
      Paiement.aggregate([
        { $match: { statut: 'paye' } },
        { $group: { _id: null, total: { $sum: '$montant' } } }
      ])
    ]);

    return {
      totalVehicules,
      vehiculesDispos,
      totalReservations,
      reservationsActives,
      totalClients,
      totalAgences,
      incidentsOuverts,
      revenuTotal: revenus[0]?.total || 0
    };
  }
}

module.exports = FleetBalanceService;
module.exports.niveauFromSurplus = niveauFromSurplus;
