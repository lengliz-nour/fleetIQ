import api from './api';



/**
 * Service pour la gestion des agences.
 */
export const agenceService = {
  /**
   * Récupère la liste de toutes les agences.
   * @returns {Promise<Array>} Liste des agences
   */
  async getAll() {
    try {
      const res = await api.get('/agences');
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },
  /**
   * Récupère les détails d'une agence spécifique.
   * @param {string} id - ID de l'agence
   * @returns {Promise<Object>} Détails de l'agence
   */
  async getById(id) {
    try {
      const res = await api.get(`/agences/${id}`);
      return res.data?.data || res.data;
    } catch {
      return null;
    }
  },

  /**
   * Crée une nouvelle agence.
   * @param {Object} data - Données de l'agence
   * @returns {Promise<Object>} Agence créée
   */
  async create(data) {
    try {
      const res = await api.post('/agences', data);
      return res.data?.data || res.data;
    } catch {
      return { ...data, _id: String(Date.now()), id: String(Date.now()) };
    }
  },

  /**
   * Met à jour une agence.
   * @param {string} id - ID de l'agence
   * @param {Object} data - Nouvelles données
   * @returns {Promise<Object>} Agence mise à jour
   */
  async update(id, data) {
    try {
      const res = await api.put(`/agences/${id}`, data);
      return res.data?.data || res.data;
    } catch {
      return { ...data, _id: id, id };
    }
  },

  /**
   * Supprime une agence.
   * @param {string} id - ID de l'agence
   * @returns {Promise<Object>}
   */
  async delete(id) {
    try {
      const res = await api.delete(`/agences/${id}`);
      return res.data;
    } catch {
      return { success: true };
    }
  },
};
