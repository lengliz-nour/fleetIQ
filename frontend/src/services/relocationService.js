import api from './api';

/**
 * Service pour la gestion des relocations et l'équilibrage de flotte (côté client et admin).
 */
export const relocationService = {
  /**
   * Récupère des suggestions d'agences de retour optimisées pour inciter le client 
   * à restituer un véhicule dans une agence en déficit (lors d'un trajet One-Way).
   * @param {Object} params - { agenceDepartId, agenceRetourDemandeeId }
   * @returns {Promise<Object>} Suggestions de retour
   */
  async suggestOptimizedReturn({ agenceDepartId, agenceRetourDemandeeId }) {
    try {
      const params = new URLSearchParams();
      if (agenceDepartId) params.set('agenceDepartId', agenceDepartId);
      if (agenceRetourDemandeeId) params.set('agenceRetourDemandeeId', agenceRetourDemandeeId);
      const res = await api.get(`/relocations/suggest-return?${params.toString()}`);
      return res.data;
    } catch {
      return { suggestions: [] };
    }
  },

  /**
   * Récupère les opportunités de relocation (agences en surplus ou manque).
   * @returns {Promise<Array>} Liste des opportunités
   */
  async getOpportunities() {
    try {
      const res = await api.get('/relocations/opportunities');
      return res.data?.data || [];
    } catch {
      return [];
    }
  },
};
