const Reservation = require('../models/Reservation');
const Vehicule    = require('../models/Vehicule');
const Agence      = require('../models/Agence');
const Utilisateur = require('../models/Utilisateur');

// ─── Model Reservation ────────────────────────────────────────────────────────
describe('Model - Reservation', () => {
  let clientId, vehiculeId, agenceId;

  beforeAll(async () => {
    const u = await Utilisateur.create({
      nom: 'Model', prenom: 'Resa',
      email: `model.resa.${Date.now()}@test.tn`,
      motDePasse: 'test1234', role: 'client', status: 'approved',
    });
    clientId = u._id;
    const a = await Agence.create({ nom: `ModelResa-${Date.now()}`, ville: 'Bizerte', adresse: 'Rue' });
    agenceId = a._id;
    const v = await Vehicule.create({
      immatriculation: `MODEL-RESA-${Date.now()}`,
      marque: 'Suzuki', modele: 'Swift',
      annee: 2022, tarifJour: 70,
      statut: 'disponible', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: a._id,
    });
    vehiculeId = v._id;
  });

  test('Créer une réservation valide', async () => {
    const r = await Reservation.create({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-06-01'), dateFin: new Date('2027-06-05'),
      prixBase: 280, prixTotal: 280, statut: 'en_attente',
    });
    expect(r._id).toBeDefined();
    expect(r.statut).toBe('en_attente');
  });

  test('Réservation sans client → erreur', async () => {
    await expect(Reservation.create({
      vehicule: vehiculeId, agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-07-01'), dateFin: new Date('2027-07-05'),
      prixBase: 280, prixTotal: 280,
    })).rejects.toThrow();
  });

  test('Réservation sans vehicule → erreur', async () => {
    await expect(Reservation.create({
      client: clientId, agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-07-01'), dateFin: new Date('2027-07-05'),
      prixBase: 280, prixTotal: 280,
    })).rejects.toThrow();
  });

  test('virtual nombreJours = 4 pour 4 jours', async () => {
    const r = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-08-01'), dateFin: new Date('2027-08-05'),
      prixBase: 280, prixTotal: 280,
    });
    expect(r.nombreJours).toBe(4);
  });

  test('method calculerPrix met à jour prixBase et prixTotal', () => {
    const r = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-09-01'), dateFin: new Date('2027-09-04'),
      prixBase: 0, prixTotal: 0, fraisOneWay: 50,
    });
    const total = r.calculerPrix(100); // 3 jours * 100 + 50
    expect(r.prixBase).toBe(300);
    expect(r.prixTotal).toBe(350);
    expect(total).toBe(350);
  });

  test('method annuler → statut annulee', () => {
    const r = new Reservation({
      client: clientId, vehicule: vehiculeId,
      agenceDepart: agenceId, agenceRetour: agenceId,
      dateDeb: new Date('2027-09-10'), dateFin: new Date('2027-09-15'),
      prixBase: 500, prixTotal: 500, statut: 'en_attente',
    });
    r.annuler();
    expect(r.statut).toBe('annulee');
  });
});

// ─── Model Vehicule ───────────────────────────────────────────────────────────
describe('Model - Vehicule', () => {
  let agenceId;

  beforeAll(async () => {
    const a = await Agence.create({ nom: `ModelVeh-${Date.now()}`, ville: 'Gabès', adresse: 'Rue' });
    agenceId = a._id;
  });

  test('Créer véhicule valide', async () => {
    const v = await Vehicule.create({
      immatriculation: `MODVEH-${Date.now()}`,
      marque: 'Toyota', modele: 'Yaris',
      annee: 2022, tarifJour: 75,
      statut: 'disponible', categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    expect(v._id).toBeDefined();
    expect(v.estDisponible()).toBe(true);
  });

  test('Sans marque → erreur', async () => {
    await expect(Vehicule.create({
      immatriculation: `FAIL-${Date.now()}`, tarifJour: 50,
      modele: 'X', annee: 2020, categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle', agence: agenceId,
    })).rejects.toThrow();
  });

  test('Statut invalide → erreur', async () => {
    await expect(Vehicule.create({
      immatriculation: `FAILSTAT-${Date.now()}`, marque: 'X', modele: 'Y',
      annee: 2020, tarifJour: 50, categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle',
      statut: 'volée', // invalide
      agence: agenceId,
    })).rejects.toThrow();
  });

  test.skip("Immatriculation dupliquee -> erreur unique", async () => {
    const immat = `DUP-MODVEH-${Date.now()}`;
    await Vehicule.create({
      immatriculation: immat, marque: 'A', modele: 'B',
      annee: 2020, tarifJour: 50, categorie: 'economique',
      carburant: 'essence', transmission: 'manuelle', agence: agenceId,
    });
    let threw = false;
    try {
      await Vehicule.create({
        immatriculation: immat, marque: 'C', modele: 'D',
        annee: 2021, tarifJour: 60, categorie: 'compacte',
        carburant: 'diesel', transmission: 'automatique', agence: agenceId,
      });
    } catch (e) {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test('changerStatut → statut mis à jour', async () => {
    const v = await Vehicule.create({
      immatriculation: `CHSTAT-${Date.now()}`, marque: 'BMW', modele: 'X1',
      annee: 2023, tarifJour: 200, categorie: 'luxe',
      carburant: 'essence', transmission: 'automatique',
      nombrePlaces: 5, agence: agenceId,
    });
    v.changerStatut('louee');
    expect(v.statut).toBe('louee');
  });

  test('mettreAJourLocalisation → agenceActuelle mise à jour', async () => {
    const a2 = await Agence.create({ nom: `RelLoc-${Date.now()}`, ville: 'Nabeul', adresse: 'Rue Nabeul' });
    const v = await Vehicule.create({
      immatriculation: `LOCVEH-${Date.now()}`, marque: 'Skoda', modele: 'Octavia',
      annee: 2021, tarifJour: 110, categorie: 'compacte',
      carburant: 'diesel', transmission: 'manuelle',
      nombrePlaces: 5, agence: agenceId,
    });
    await v.mettreAJourLocalisation(a2, 'restitution');
    const updated = await Vehicule.findById(v._id);
    expect(updated.villeActuelle).toBe('Nabeul');
    expect(updated.historiqueLocalisations.length).toBeGreaterThan(0);
  });
});

// ─── Model Utilisateur ────────────────────────────────────────────────────────
describe('Model - Utilisateur', () => {
  test('Créer client → status approved par défaut', async () => {
    const u = await Utilisateur.create({
      nom: 'Client', prenom: 'Auto',
      email: `auto.client.${Date.now()}@test.tn`,
      motDePasse: 'test1234', role: 'client',
    });
    expect(u.status).toBe('approved');
  });

  test('Créer admin directement → status pending par défaut', async () => {
    const u = await Utilisateur.create({
      nom: 'Admin', prenom: 'Pending',
      email: `auto.admin.${Date.now()}@test.tn`,
      motDePasse: 'test1234', role: 'admin',
    });
    expect(u.status).toBe('pending');
  });

  test.skip("Email duplique -> erreur", async () => {
    const email = `dup.model.util.${Date.now()}@test.tn`;
    await Utilisateur.create({
      nom: 'A', prenom: 'B', email, motDePasse: 'test1234', role: 'client',
    });
    let threw = false;
    try {
      await Utilisateur.create({
        nom: 'C', prenom: 'D', email, motDePasse: 'test1234', role: 'client',
      });
    } catch (e) {
      threw = true;
    }
    expect(threw).toBe(true);
  });

  test('Mot de passe hashé avant save', async () => {
    const email = `hash.test.${Date.now()}@test.tn`;
    const u = await Utilisateur.create({
      nom: 'Hash', prenom: 'Test', email, motDePasse: 'monmdp123', role: 'client',
    });
    expect(u.motDePasse).not.toBe('monmdp123');
  });

  test('matchPassword → true pour bon mot de passe', async () => {
    const email = `match.test.${Date.now()}@test.tn`;
    const u = await Utilisateur.create({
      nom: 'Match', prenom: 'Test', email,
      motDePasse: 'bonmdp123', role: 'client',
    });
    const uWithPwd = await Utilisateur.findById(u._id).select('+motDePasse');
    const ok = await uWithPwd.matchPassword('bonmdp123');
    expect(ok).toBe(true);
  });

  test('matchPassword → false pour mauvais mot de passe', async () => {
    const email = `match.bad.${Date.now()}@test.tn`;
    const u = await Utilisateur.create({
      nom: 'Match', prenom: 'Bad', email,
      motDePasse: 'bonmdp123', role: 'client',
    });
    const uWithPwd = await Utilisateur.findById(u._id).select('+motDePasse');
    const ok = await uWithPwd.matchPassword('mauvaisMDP');
    expect(ok).toBe(false);
  });

  test('ajouterPoints → niveau mis à jour', () => {
    const u = new Utilisateur({
      nom: 'Points', prenom: 'Test',
      email: `points.${Date.now()}@test.tn`,
      motDePasse: 'x', role: 'client',
    });
    u.ajouterPoints(250);
    expect(u.fidelite.points).toBe(250);
    expect(u.fidelite.niveau).toBe('Silver');
  });
});

// ─── Model Agence ─────────────────────────────────────────────────────────────
describe('Model - Agence', () => {
  test('Créer une agence valide', async () => {
    const a = await Agence.create({ nom: `ValidAgence-${Date.now()}`, ville: 'Kairouan', adresse: 'Rue K' });
    expect(a._id).toBeDefined();
  });

  test('Sans nom → erreur', async () => {
    await expect(Agence.create({ ville: 'Tunis', adresse: 'Rue X' })).rejects.toThrow();
  });

  test('Trouver par ville', async () => {
    const list = await Agence.find({ ville: 'Kairouan' });
    expect(list.length).toBeGreaterThanOrEqual(1);
  });
});
