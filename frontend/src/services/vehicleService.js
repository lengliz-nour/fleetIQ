import api from './api';

/**
 * Service pour la gestion des véhicules (flotte).
 */
export const vehicleService = {
  /**
   * Récupère la liste de tous les véhicules (avec filtres optionnels).
   * @param {Object} filters - Filtres de recherche
   * @returns {Promise<Array>} Liste des véhicules
   */
  async getAll(filters = {}) {
    const res = await api.get('/vehicules', { params: filters });
    return res.data?.data || res.data || [];
  },

  /**
   * Récupère la liste des véhicules avec support de la pagination côté serveur.
   * @param {Object} filters - Filtres de recherche incluant page et limit
   * @returns {Promise<Object>} Objet contenant les données et les informations de pagination
   */
  async getPaginated(filters = {}) {
    const res = await api.get('/vehicules', { params: filters });
    return {
      data: res.data?.data || [],
      pagination: {
        currentPage: res.data?.currentPage || 1,
        totalPages: res.data?.totalPages || 1,
        totalCount: res.data?.count || 0,
        totalPhysical: res.data?.totalPhysicalCars || res.data?.count || 0
      }
    };
  },
  /**
   * Récupère les détails d'un véhicule spécifique.
   * @param {string} id - ID du véhicule
   * @returns {Promise<Object>} Détails du véhicule
   */
  async getById(id) {
    const res = await api.get(`/vehicules/${id}`);
    return res.data?.data || res.data;
  },

  /**
   * Crée un nouveau véhicule (Admin).
   * @param {Object} data - Données du véhicule
   * @returns {Promise<Object>} Véhicule créé
   */
  async create(data) {
    const res = await api.post('/vehicules', data);
    return res.data?.data || res.data;
  },

  /**
   * Met à jour un véhicule existant (Admin).
   * @param {string} id - ID du véhicule
   * @param {Object} data - Nouvelles données
   * @returns {Promise<Object>} Véhicule mis à jour
   */
  async update(id, data) {
    const res = await api.put(`/vehicules/${id}`, data);
    return res.data?.data || res.data;
  },

  /**
   * Supprime un véhicule (Admin).
   * @param {string} id - ID du véhicule
   * @returns {Promise<Object>} Confirmation de suppression
   */
  async delete(id) {
    const res = await api.delete(`/vehicules/${id}`);
    return res.data;
  },

  /**
   * Récupère l'historique complet d'un véhicule (réservations, incidents).
   * @param {string} id - ID du véhicule
   * @returns {Promise<Object>} Historique détaillé
   */
  async getHistorique(id) {
    const res = await api.get(`/vehicules/${id}/historique`);
    return res.data?.data || null;
  },

  async getCategories() {
    return ['economique', 'compacte', 'SUV', 'luxe', 'utilitaire'];
  },

  async getFleetStats() {
    try {
      const res = await api.get('/vehicules/stats/flotte');
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async getDisponibles(ville, dateDebut, dateFin) {
    try {
      const res = await api.get('/vehicules/disponibles', {
        params: { ville, debut: dateDebut, fin: dateFin },
      });
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },

  async getByCategorie(categorie) {
    try {
      const res = await api.get(`/vehicules/categorie/${categorie}`);
      return res.data?.data || res.data || [];
    } catch {
      return [];
    }
  },
};
