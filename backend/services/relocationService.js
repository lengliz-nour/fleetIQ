/**
 * ==============================================================================
 * FICHIER : services/relocationService.js
 * RÔLE    : Service gérant l'exécution et la logistique opérationnelle des relocalisations de véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const { SmartRelocation, RelocationMission, BonusRelocation } = require('../models/SmartRelocation');
const Vehicule = require('../models/Vehicule');
const FleetBalanceService = require('./fleetBalanceService');
const FleetAuditService = require('./fleetAuditService');
const FleetNotificationService = require('./fleetNotificationService');
const fleetConfig = require('../config/fleetConfig');
const VILLES_GPS = require('../config/villesGps');

function normalise(value) {
  return String(value || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function relocationKey(sourceId, targetId) {
  return `${sourceId?.toString?.() || sourceId}->${targetId?.toString?.() || targetId}`;
}

function makeHttpError(message, status) {
  const err = new Error(message);
  err.status = status;
  return err;
}

class RelocationService {
  static async analyserFlux() {
    return FleetBalanceService.analyseParAgences();
  }

  static async proposerRetourOptimise() {
    const stats = await this.analyserFlux();
    const surplus = stats
      .filter((row) => row.niveau === 'surplus')
      .sort((a, b) => b.surplus - a.surplus);
    const manque = stats
      .filter((row) => row.niveau === 'manque')
      .sort((a, b) => b.besoin - a.besoin);

    const openRelocations = await SmartRelocation.find({
      statut: { $in: ['suggere', 'approuve', 'en_cours'] },
    }).select('agenceSurplus agenceManque nombreVehicules statut').lean();

    const existingPairs = new Set(openRelocations.map((relocation) => (
      relocationKey(relocation.agenceSurplus, relocation.agenceManque)
    )));
    const committedBySource = new Map();
    const committedByDestination = new Map();

    openRelocations.forEach((relocation) => {
      const count = Math.max(0, Math.floor(Number(relocation.nombreVehicules) || 0));
      const sourceId = String(relocation.agenceSurplus);
      const destinationId = String(relocation.agenceManque);
      committedBySource.set(sourceId, (committedBySource.get(sourceId) || 0) + count);
      committedByDestination.set(destinationId, (committedByDestination.get(destinationId) || 0) + count);
    });

    const remainingSurplus = new Map(surplus.map((source) => {
      const sourceId = String(source.agence);
      const committed = committedBySource.get(sourceId) || 0;
      return [sourceId, Math.max(0, Math.floor(source.surplus) - committed)];
    }));

    const suggestions = [];

    for (const destination of manque) {
      const destinationId = String(destination.agence);
      const committedInbound = committedByDestination.get(destinationId) || 0;
      let shortage = typeof destination.besoin === 'number'
        ? Math.floor(destination.besoin)
        : Math.max(0, Math.floor(-destination.surplus));
      shortage = Math.max(0, shortage - committedInbound);
      if (shortage <= 0) continue;

      const candidates = surplus
        .filter((source) => {
          const sourceId = String(source.agence);
          return sourceId !== destinationId && (remainingSurplus.get(sourceId) || 0) > 0;
        })
        .map((source) => {
          const available = remainingSurplus.get(String(source.agence)) || 0;
          const count = Math.min(available, shortage);
          const besoinSrc = typeof source.besoin === 'number' ? source.besoin : -source.surplus;
          const besoinDst = typeof destination.besoin === 'number'
            ? destination.besoin
            : -destination.surplus;
          const composite = FleetBalanceService.scoreRelocationComposite(
            this.estimerCoutRelocation.bind(this),
            source.ville,
            destination.ville,
            count,
            besoinSrc,
            besoinDst
          );

          return { source, count, besoinSrc, besoinDst, composite };
        })
        .sort((a, b) => a.composite.scoreComposite - b.composite.scoreComposite);

      for (const candidate of candidates) {
        if (shortage <= 0) break;

        const { source, besoinSrc, besoinDst } = candidate;
        const sourceId = String(source.agence);
        const pairKey = relocationKey(source.agence, destination.agence);
        if (existingPairs.has(pairKey)) continue;

        const stillAvailable = remainingSurplus.get(sourceId) || 0;
        const count = Math.min(stillAvailable, shortage, candidate.count);
        if (count <= 0) continue;

        const composite = FleetBalanceService.scoreRelocationComposite(
          this.estimerCoutRelocation.bind(this),
          source.ville,
          destination.ville,
          count,
          besoinSrc,
          besoinDst
        );
        if (!composite.improvesBalance) continue;

        const relocation = await SmartRelocation.create({
          agenceSurplus: source.agence,
          agenceManque: destination.agence,
          nombreVehicules: count,
          scoreOptimisation: composite.scoreOptimisation,
          scoreComposite: composite.scoreComposite,
          transportCostDT: composite.transportCostDT,
          imbalancePenaltyBefore: composite.imbalancePenaltyBefore,
          imbalancePenaltyAfter: composite.imbalancePenaltyAfter,
          imbalancePenalty: composite.imbalancePenalty,
          notes:
            `Score=${composite.scoreComposite} (transport ${composite.transportCostDT} DT + ` +
            `penalite ${composite.imbalancePenaltyAfter}) | Distance: ${composite.distanceKm} km | ` +
            `${composite.coutParVehicule} DT/vehicule`,
        });

        existingPairs.add(pairKey);

        await FleetAuditService.log({
          type: 'relocation_suggeree',
          titre: `${source.ville} -> ${destination.ville}`,
          payload: composite,
          agenceIds: [source.agence, destination.agence],
          refModel: 'SmartRelocation',
          refId: relocation._id,
        });

        const priorite =
          composite.scoreComposite <= 200 ? 'haute' :
          composite.scoreComposite <= 420 ? 'moyenne' :
          'faible';

        suggestions.push({
          relocation,
          de: source.ville,
          vers: destination.ville,
          nombreVehicules: count,
          score: composite.scoreOptimisation,
          scoreComposite: composite.scoreComposite,
          transportCostDT: composite.transportCostDT,
          imbalancePenaltyBefore: composite.imbalancePenaltyBefore,
          imbalancePenaltyAfter: composite.imbalancePenaltyAfter,
          imbalancePenalty: composite.imbalancePenalty,
          distanceKm: composite.distanceKm,
          coutEstime: composite.transportCostDT,
          coutParVehicule: composite.coutParVehicule,
          priorite,
        });

        remainingSurplus.set(sourceId, stillAvailable - count);
        shortage -= count;
      }
    }

    if (suggestions.length) {
      await FleetNotificationService.notifyFleetAdmins({
        type: 'transfert_requis',
        titre: `${suggestions.length} suggestion(s) de relocation`,
        corps: suggestions
          .map((item) => `${item.de} -> ${item.vers} (${item.nombreVehicules} veh.) score=${item.scoreComposite}`)
          .slice(0, 5)
          .join(' ; '),
        meta: { count: suggestions.length },
        niveau: 'info',
      });
    }

    return { suggestions, stats };
  }

  static COORDS_VILLES = {
    ...VILLES_GPS,
  };

  static coordsForVille(ville) {
    const wanted = normalise(ville);
    if (!wanted) return null;

    const localKey = Object.keys(this.COORDS_VILLES)
      .find((name) => normalise(name) === wanted);
    return localKey ? this.COORDS_VILLES[localKey] : null;
  }

  static calculerDistance(villeA, villeB) {
    const a = this.coordsForVille(villeA);
    const b = this.coordsForVille(villeB);
    if (!a || !b) return 100;

    const radius = 6371;
    const rad = (deg) => deg * Math.PI / 180;
    const dLat = rad(b.lat - a.lat);
    const dLng = rad(b.lng - a.lng);
    const sin2 = Math.sin(dLat / 2) ** 2
      + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return radius * 2 * Math.atan2(Math.sqrt(sin2), Math.sqrt(1 - sin2));
  }

  static estimerCoutRelocation(villeSource, villeDestination, nbVehicules) {
    const count = Math.max(0, Math.floor(Number(nbVehicules) || 0));
    const distKm = this.calculerDistance(villeSource, villeDestination);
    const coutParVehicule = Math.round(distKm * fleetConfig.costs.RELOCATION_KM_PRICE);
    return {
      distanceKm: Math.round(distKm),
      coutParVehicule,
      coutTotal: coutParVehicule * count,
    };
  }

  static async creerMission(relocationId) {
    let relocation = await SmartRelocation.findOneAndUpdate(
      { _id: relocationId, statut: 'suggere' },
      { $set: { statut: 'en_cours' } },
      { new: true }
    )
      .populate('agenceSurplus agenceManque');

    if (!relocation) {
      const existing = await SmartRelocation.findById(relocationId).select('statut').lean();
      if (!existing) throw makeHttpError('Relocation non trouvee', 404);
      throw makeHttpError('Relocation deja traitee ou non eligible', 409);
    }

    const rollbackRelocation = async () => {
      await SmartRelocation.updateOne(
        { _id: relocationId, statut: 'en_cours' },
        { $set: { statut: 'suggere' } }
      );
    };

    const count = Math.max(0, Math.floor(Number(relocation.nombreVehicules) || 0));
    if (count <= 0) throw makeHttpError('Nombre de vehicules invalide', 400);

    const sourceId = relocation.agenceSurplus?._id;
    const destinationId = relocation.agenceManque?._id;
    if (!sourceId || !destinationId) throw makeHttpError('Agences de relocation invalides', 400);
    if (sourceId.toString() === destinationId.toString()) {
      throw makeHttpError('Relocation impossible vers la meme agence', 400);
    }

    const stats = await this.analyserFlux();
    const sourceStats = stats.find((row) => row.agence.toString() === sourceId.toString());
    const destinationStats = stats.find((row) => row.agence.toString() === destinationId.toString());
    const currentSurplus = Math.max(0, Math.floor(Number(sourceStats?.surplus) || 0));
    const currentShortage = Math.max(0, Math.floor(Number(destinationStats?.besoin) || 0));
    const transferCount = Math.min(count, currentSurplus, currentShortage);

    if (transferCount <= 0) {
      await rollbackRelocation();
      throw makeHttpError(
        `Aucune relocalisation possible : surplus source=${currentSurplus}, besoin destination=${currentShortage}`,
        409
      );
    }

    // If the requested number is greater than the actually available transferCount,
    // reject to avoid partially fulfilling a requested mission — tests expect rejection.
    if (transferCount < count) {
      await rollbackRelocation();
      throw makeHttpError('Surplus source insuffisant', 409);
    }

    const vehicleIds = [];
    for (let i = 0; i < transferCount; i++) {
      const vehicle = await Vehicule.findOneAndUpdate(
        { agence: sourceId, statut: 'disponible' },
        { $set: { statut: 'en_transfert' } },
        { sort: { _id: 1 }, new: true, select: '_id' }
      ).lean();
      if (!vehicle) break;
      vehicleIds.push(vehicle._id);
    }

    if (vehicleIds.length < transferCount) {
      if (vehicleIds.length) {
        await Vehicule.updateMany(
          { _id: { $in: vehicleIds }, statut: 'en_transfert' },
          { $set: { statut: 'disponible' } }
        );
      }
      await rollbackRelocation();
      throw makeHttpError(
        `Stock insuffisant ou conflit concurrent: ${vehicleIds.length}/${transferCount} vehicule(s) verrouilles`,
        409
      );
    }

    const bonus = await BonusRelocation.create({
      typeBon: 'reduction',
      valeur: fleetConfig.costs.CLIENT_REBALANCE_DISCOUNT,
      description: `Bonus relocation: ${relocation.agenceSurplus.ville} -> ${relocation.agenceManque.ville}`,
    });

    const mission = await RelocationMission.create({
      smartRelocation: relocationId,
      villeDepart: relocation.agenceSurplus.ville,
      villeArrivee: relocation.agenceManque.ville,
      vehicules: vehicleIds,
      dateLimite: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      bonus: bonus._id,
    });

    relocation.statut = 'approuve';
    relocation.vehicules = vehicleIds;
    await relocation.save();

    await FleetAuditService.log({
      type: 'mission_cree',
      titre: `Mission ${relocation.agenceSurplus.ville} -> ${relocation.agenceManque.ville}`,
      payload: { missionId: mission._id, vehicules: vehicleIds.length },
      agenceIds: [sourceId, destinationId],
      refModel: 'RelocationMission',
      refId: mission._id,
    });

    return { mission, bonus, relocation };
  }

  static async terminerMission(missionId) {
    const mission = await RelocationMission.findById(missionId)
      .populate({ path: 'smartRelocation', populate: { path: 'agenceManque' } });
    if (!mission) throw makeHttpError('Mission non trouvee', 404);
    if (mission.etatMission === 'terminee') return mission;

    const agenceArrivee = mission.smartRelocation?.agenceManque;
    if (!agenceArrivee?._id) {
      throw makeHttpError('Agence arrivee introuvable pour terminer la mission', 409);
    }

    const vehicleIds = (mission.vehicules || []).filter(Boolean);
    if (vehicleIds.length) {
      await Vehicule.updateMany(
        { _id: { $in: vehicleIds } },
        {
          $set: {
            agence: agenceArrivee._id,
            agenceActuelle: agenceArrivee._id,
            villeActuelle: agenceArrivee.ville,
            statut: 'disponible',
          },
          $push: {
            historiqueLocalisations: {
              agence: agenceArrivee._id,
              ville: agenceArrivee.ville,
              raison: 'relocation',
              date: new Date(),
            },
          },
        }
      );
    }

    mission.etatMission = 'terminee';
    await mission.save();

    if (mission.smartRelocation) {
      mission.smartRelocation.statut = 'termine';
      mission.smartRelocation.dateExecution = new Date();
      await mission.smartRelocation.save();
    }

    await FleetAuditService.log({
      type: 'mission_terminee',
      titre: `${mission.villeDepart} -> ${mission.villeArrivee}`,
      payload: { vehicules: vehicleIds.length },
      refModel: 'RelocationMission',
      refId: mission._id,
    });

    return mission;
  }
}

module.exports = RelocationService;
