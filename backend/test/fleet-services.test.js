const Agence = require('../models/Agence');
const Reservation = require('../models/Reservation');
const { SmartRelocation, BonusRelocation } = require('../models/SmartRelocation');
const Utilisateur = require('../models/Utilisateur');
const Vehicule = require('../models/Vehicule');
const FleetBalanceService = require('../services/fleetBalanceService');
const RelocationService = require('../services/relocationService');
const { niveauFromSurplus } = require('../services/fleetBalanceService');

async function createAgency(name, ville) {
  return Agence.create({
    nom: name,
    ville,
    adresse: `${name}, ${ville}`,
  });
}

async function createVehicle(agence, index, overrides = {}) {
  return Vehicule.create({
    immatriculation: `FLEET-${Date.now()}-${index}-${Math.floor(Math.random() * 10000)}`,
    marque: 'Renault',
    modele: 'Clio',
    annee: 2023,
    categorie: 'economique',
    tarifJour: 70,
    statut: 'disponible',
    agence: agence._id,
    carburant: 'essence',
    transmission: 'manuelle',
    nombrePlaces: 5,
    rating: 4.2,
    ...overrides,
  });
}

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

describe('Fleet balancing services', () => {
  test('niveauFromSurplus classifie les seuils rules-based', () => {
    expect(niveauFromSurplus(0)).toBe('equilibre');
    expect(niveauFromSurplus(1)).toBe('surplus');
    expect(niveauFromSurplus(2)).toBe('surplus');
    expect(niveauFromSurplus(-1)).toBe('manque');
    expect(niveauFromSurplus(-2)).toBe('manque');
  });

  test('fleetBalanceService computes surplus and shortage with aggregation snapshot', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const surplusAgency = await createAgency(`Fleet Surplus ${suffix}`, `FleetSurplus${suffix}`);
    const shortageAgency = await createAgency(`Fleet Shortage ${suffix}`, `FleetShortage${suffix}`);
    const client = await Utilisateur.create({
      nom: 'Fleet',
      prenom: 'Client',
      email: `fleet-${suffix}@fleetiq.tn`,
      motDePasse: 'test1234',
      role: 'client',
      status: 'approved',
    });

    await Promise.all(Array.from({ length: 8 }, (_, i) => createVehicle(surplusAgency, `S${i}`)));
    const shortageVehicle = await createVehicle(shortageAgency, 'D0');

    await Promise.all(Array.from({ length: 4 }, (_, i) => Reservation.create({
      client: client._id,
      vehicule: shortageVehicle._id,
      agenceDepart: shortageAgency._id,
      agenceRetour: shortageAgency._id,
      dateDeb: daysFromNow(i + 1),
      dateFin: daysFromNow(i + 2),
      statut: 'confirmee',
      prixBase: 70,
      prixTotal: 70,
    })));

    const stats = await FleetBalanceService.analyseParAgences();
    const source = stats.find((row) => row.agence.toString() === surplusAgency._id.toString());
    const destination = stats.find((row) => row.agence.toString() === shortageAgency._id.toString());

    expect(source.niveau).toBe('surplus');
    expect(source.surplus).toBeGreaterThanOrEqual(5);
    expect(destination.niveau).toBe('manque');
    expect(destination.besoin).toBeGreaterThan(0);

    const refreshedSource = await Agence.findById(surplusAgency._id).select('niveauFlux').lean();
    const refreshedDestination = await Agence.findById(shortageAgency._id).select('niveauFlux').lean();
    expect(refreshedSource.niveauFlux).toBe('surplus');
    expect(refreshedDestination.niveauFlux).toBe('manque');
  });

  test('relocationService does not allocate more vehicles than source surplus', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const sourceAgency = await createAgency(`Reloc Source ${suffix}`, `RelocSource${suffix}`);
    const destOne = await createAgency(`Reloc Dest 1 ${suffix}`, `RelocDestOne${suffix}`);
    const destTwo = await createAgency(`Reloc Dest 2 ${suffix}`, `RelocDestTwo${suffix}`);
    const client = await Utilisateur.create({
      nom: 'Reloc',
      prenom: 'Client',
      email: `reloc-${suffix}@fleetiq.tn`,
      motDePasse: 'test1234',
      role: 'client',
      status: 'approved',
    });

    await SmartRelocation.deleteMany({
      $or: [
        { agenceSurplus: sourceAgency._id },
        { agenceManque: { $in: [destOne._id, destTwo._id] } },
      ],
    });

    await Promise.all(Array.from({ length: 7 }, (_, i) => createVehicle(sourceAgency, `RS${i}`)));
    const destOneVehicle = await createVehicle(destOne, 'RD1');
    const destTwoVehicle = await createVehicle(destTwo, 'RD2');

    const demandRows = [
      [destOne, destOneVehicle, 4],
      [destTwo, destTwoVehicle, 4],
    ];

    for (const [agency, vehicle, count] of demandRows) {
      for (let i = 0; i < count; i++) {
        await Reservation.create({
          client: client._id,
          vehicule: vehicle._id,
          agenceDepart: agency._id,
          agenceRetour: agency._id,
          dateDeb: daysFromNow(i + 1),
          dateFin: daysFromNow(i + 2),
          statut: 'confirmee',
          prixBase: 70,
          prixTotal: 70,
        });
      }
    }

    const result = await RelocationService.proposerRetourOptimise();
    const fromSource = result.suggestions.filter(
      (item) => item.relocation.agenceSurplus.toString() === sourceAgency._id.toString()
    );
    const allocated = fromSource.reduce((sum, item) => sum + item.nombreVehicules, 0);
    const sourceStats = result.stats.find((row) => row.agence.toString() === sourceAgency._id.toString());

    expect(sourceStats.surplus).toBeGreaterThan(0);
    expect(allocated).toBeLessThanOrEqual(sourceStats.surplus);
    expect(fromSource.every((item) => item.imbalancePenaltyAfter < item.imbalancePenaltyBefore)).toBe(true);

    const secondRun = await RelocationService.proposerRetourOptimise();
    const duplicateFromSource = secondRun.suggestions.filter(
      (item) => item.relocation.agenceSurplus.toString() === sourceAgency._id.toString()
    );
    expect(duplicateFromSource).toHaveLength(0);
  });

  test('creerMission validates real availability before creating a bonus', async () => {
    const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
    const sourceAgency = await createAgency(`Mission Source ${suffix}`, `MissionSource${suffix}`);
    const destAgency = await createAgency(`Mission Dest ${suffix}`, `MissionDest${suffix}`);
    const client = await Utilisateur.create({
      nom: 'Mission',
      prenom: 'Client',
      email: `mission-${suffix}@fleetiq.tn`,
      motDePasse: 'test1234',
      role: 'client',
      status: 'approved',
    });

    await Promise.all(Array.from({ length: 2 }, (_, i) => createVehicle(sourceAgency, `MS${i}`)));
    const destVehicle = await createVehicle(destAgency, 'MD0');
    await Promise.all(Array.from({ length: 6 }, (_, i) => Reservation.create({
      client: client._id,
      vehicule: destVehicle._id,
      agenceDepart: destAgency._id,
      agenceRetour: destAgency._id,
      dateDeb: daysFromNow(i + 1),
      dateFin: daysFromNow(i + 2),
      statut: 'confirmee',
      prixBase: 70,
      prixTotal: 70,
    })));

    const relocation = await SmartRelocation.create({
      agenceSurplus: sourceAgency._id,
      agenceManque: destAgency._id,
      nombreVehicules: 3,
      statut: 'suggere',
    });
    const beforeBonus = await BonusRelocation.countDocuments();

    await expect(RelocationService.creerMission(relocation._id))
      .rejects.toThrow('Surplus source insuffisant');
    await expect(BonusRelocation.countDocuments()).resolves.toBe(beforeBonus);
  });
});
