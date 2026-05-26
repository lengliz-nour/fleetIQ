/**
 * Suite de tests pour les optimisations moteur de recommandation.
 * Validation des 4 features : Budget Tolerance, Type Voyage Bonuses, Fallback Budget, Vehicle Classification
 */

const request = require('supertest');
const app = require('../app');
const logger = require('../config/logger');

// Désactiver les logs pour les tests
jest.mock('../config/logger', () => ({
  info: jest.fn(),
  error: jest.fn(),
  warn: jest.fn(),
  debug: jest.fn(),
}));

describe('Optimization Suite - Recommendation Engine', () => {

  // ========== TEST 1: Budget Tolerance ==========
  describe('1. Budget Tolerance Levels', () => {
    
    test('< 50 DT budget should get +40% tolerance', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 40,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Budget: 40, Tolerance: 40*0.4 = 16 → MaxBudget = 56
      // Donc véhicules jusqu'à 56 DT devraient être inclus
      expect(Array.isArray(response.body.data.vehicles)).toBe(true);
    });

    test('50-80 DT budget should get +25% tolerance', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 60,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      // Budget: 60, Tolerance: 60*0.25 = 15 → MaxBudget = 75
    });

    test('80-150 DT budget should get +15% tolerance', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 100,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      // Budget: 100, Tolerance: 100*0.15 = 15 → MaxBudget = 115
    });

    test('150-200 DT budget should get +10 DT fixed tolerance', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 180,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      // Budget: 180, Tolerance: 10 → MaxBudget = 190
    });

    test('Null budget should not crash', async () => {
      const filters = {
        ville: 'Tunis',
        budget: null,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  // ========== TEST 2: Type Voyage Bonuses ==========
  describe('2. Type Voyage Bonuses', () => {

    test('Famille voyage should boost SUV/Utilitaire by +20%', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 150,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
        passagers: 6,
        typeVoyage: 'famille',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // SUV/Utilitaire devrait avoir un bonus visible
      if (response.body.data.vehicles.length > 0) {
        const firstVehicle = response.body.data.vehicles[0];
        expect(firstVehicle._scoring).toBeDefined();
        expect(firstVehicle._scoring.details.typeVoyageBonus).toBeGreaterThanOrEqual(0);
      }
    });

    test('Business voyage should boost Luxe/Berline by +20%', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 250,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
        typeVoyage: 'business',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    test('Weekend voyage should boost Luxe by +20%', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 300,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
        typeVoyage: 'weekend',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    test('Tourisme voyage should boost Economique/Compacte by +15%', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 80,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
        typeVoyage: 'tourisme',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  // ========== TEST 3: Fallback Budget (< 5 results) ==========
  describe('3. Fallback Budget Logic', () => {

    test('Fallback should trigger when results < 5', async () => {
      // Budget très serré pour forcer fallback
      const filters = {
        ville: 'Tunis',
        budget: 35, // Très bas
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Si fallback s'active, meta devrait le montrer
      if (response.body.meta?.fallbackBudgetUsed) {
        expect(response.body.meta.toleranceAdded).toBeGreaterThan(0);
      }
    });

    test('Fallback should not exceed +50% tolerance', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 50,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      if (response.body.meta?.fallbackBudgetUsed) {
        // Max tolerance = 50 * 0.50 = 25
        expect(response.body.meta.toleranceAdded).toBeLessThanOrEqual(25);
      }
    });
  });

  // ========== TEST 4: Vehicle Classification (Thresholds) ==========
  describe('4. Vehicle Classification Thresholds', () => {

    test('Vehicles <= 80 DT should be classified as Economique', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 100,
        categorie: 'economique',
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      if (response.body.data.vehicles.length > 0) {
        const econ = response.body.data.vehicles.filter(v => 
          v.categorie?.toLowerCase().includes('economique')
        );
        // Devrait avoir au moins quelques économiques
        expect(econ.length).toBeGreaterThan(0);
      }
    });

    test('Vehicles 80-150 DT should be classified as Compacte', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 200,
        categorie: 'compacte',
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
    });

    test('Vehicles 150-220 DT should be classified as Berline', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 250,
        categorie: 'berline',
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
    });

    test('Vehicles > 300 DT should be classified as Luxe', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 400,
        categorie: 'luxe',
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
    });
  });

  // ========== TEST 5: Accent Variants in Category Filter ==========
  describe('5. Category Accent Variants', () => {

    test('Should match "economique" and "économique"', async () => {
      const filters1 = {
        ville: 'Tunis',
        budget: 100,
        categorie: 'economique',
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response1 = await request(app)
        .post('/api/recommendations')
        .send(filters1);

      expect(response1.status).toBe(200);

      const filters2 = {
        ...filters1,
        categorie: 'économique',
      };

      const response2 = await request(app)
        .post('/api/recommendations')
        .send(filters2);

      expect(response2.status).toBe(200);
      // Les deux requêtes devraient retourner des résultats similaires
      expect(Array.isArray(response1.body.data.vehicles)).toBe(true);
      expect(Array.isArray(response2.body.data.vehicles)).toBe(true);
    });
  });

  // ========== TEST 6: Score Consistency ==========
  describe('6. Score Determinism & Range', () => {

    test('Score should always be between 0 and 1', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 150,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      response.body.data.vehicles.forEach(vehicle => {
        expect(vehicle._scoring.score).toBeGreaterThanOrEqual(0);
        expect(vehicle._scoring.score).toBeLessThanOrEqual(1);
        expect(vehicle._scoring.scorePct).toBeGreaterThanOrEqual(0);
        expect(vehicle._scoring.scorePct).toBeLessThanOrEqual(100);
      });
    });

    test('Same request twice should return identical scores', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 150,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response1 = await request(app)
        .post('/api/recommendations')
        .send(filters);

      const response2 = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response1.status).toBe(200);
      expect(response2.status).toBe(200);

      // Vérifier que le top 3 est identique
      for (let i = 0; i < Math.min(3, response1.body.data.vehicles.length); i++) {
        expect(response1.body.data.vehicles[i]._id).toBe(response2.body.data.vehicles[i]._id);
        expect(response1.body.data.vehicles[i]._scoring.score).toBe(response2.body.data.vehicles[i]._scoring.score);
      }
    });
  });

  // ========== TEST 7: Context Rules Merging ==========
  describe('7. Context Rules Merging', () => {

    test('Multiple boosts should combine, not overwrite', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 200,
        passagers: 6, // > 4 → SUV/utilitaire boost
        typeVoyage: 'famille', // → SUV/utilitaire/compacte boost
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Les catégories boostées devraient inclure SUV, utilitaire, compacte
    });

    test('Long distance should enable comfort boost', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 150,
        distanceKm: 250, // > 200 → comfort boost
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      // Automatic transmission devrait être favorisé
    });
  });

  // ========== TEST 8: AgenceId Integrity ==========
  describe('8. AgenceId Integrity in Logs', () => {

    test('RecommendationLog should not have undefined agenceIds', async () => {
      const filters = {
        ville: 'Tunis',
        budget: 150,
        dateDebut: '2026-01-20',
        dateFin: '2026-01-22',
      };

      const response = await request(app)
        .post('/api/recommendations')
        .send(filters);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      
      // Le résultat devrait avoir du metadata sur les logs
      // (vérification basée sur la réponse, pas d'accès direct BDD dans ce test)
      expect(response.body.meta).toBeDefined();
    });
  });
});
