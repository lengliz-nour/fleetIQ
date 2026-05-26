// services/configService.js
import api from './api';

export const configService = {
  // Récupérer la configuration des prix
  get: async () => {
    try {
      const response = await api.get('/config/prix');
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la récupération de la configuration:', error);
      // Retourner une configuration par défaut si erreur
      return {
        tarifBase: 80,
        tarifPremium: 150,
        tarifLuxe: 250,
        tarifSUV: 120,
        remiseLongueDuree: 10,
        remiseFidelite: 5,
        fraisAnnulation: 50,
        caution: 500
      };
    }
  },

  // Sauvegarder la configuration des prix
  save: async (data) => {
    try {
      const response = await api.put('/config/prix', data);
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la sauvegarde de la configuration:', error);
      throw error;
    }
  },

  // Récupérer la configuration des remises
  getRemises: async () => {
    try {
      const response = await api.get('/config/remises');
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la récupération des remises:', error);
      throw error;
    }
  },

  // Récupérer la configuration des frais
  getFrais: async () => {
    try {
      const response = await api.get('/config/frais');
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la récupération des frais:', error);
      throw error;
    }
  },

  // Réinitialiser la configuration par défaut
  reset: async () => {
    try {
      const response = await api.post('/config/reset');
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la réinitialisation:', error);
      throw error;
    }
  },

  // Appliquer un code promo
  applyPromo: async (codePromo, reservationId) => {
    const response = await api.post('/config/promo/apply', { codePromo, reservationId });
    return response.data?.data || response.data;
  },

  // Récupérer les codes promos
  getPromos: async () => {
    try {
      const response = await api.get('/config/promos');
      return response.data?.data || response.data || [];
    } catch {
      return [];
    }
  }
};
