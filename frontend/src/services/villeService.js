import api from './api';

/**
 * Service pour la gestion des villes et frais associés (One-Way).
 */
export const villeService = {
  /**
   * Récupère la liste des villes desservies.
   * @returns {Promise<Array>} Liste des villes
   */
  async getAll() {
    try {
      const res  = await api.get('/villes');
      const data = res.data?.data || res.data;
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  /**
   * Calcule les frais One-Way entre deux villes.
   * @param {string} depart - Ville de départ
   * @param {string} arrivee - Ville d'arrivée
   * @returns {Promise<Object>} Détails des frais { fraisOneWay, distance }
   */
  async getFraisOneWay(depart, arrivee) {
    if (!depart || !arrivee || depart === arrivee)
      return { fraisOneWay: 0, distance: 0 };
    try {
      const res = await api.get('/villes/frais-one-way', {
        params: { depart, arrivee }
      });
      return res.data?.data || res.data || { fraisOneWay: 0, distance: null };
    } catch {
      return { fraisOneWay: 50, distance: null }; // fallback
    }
  },

  /**
   * Récupère les statistiques par ville.
   * @returns {Promise<Array>} Statistiques
   */
  async getStats() {
    try {
      const res  = await api.get('/villes/stats');
      return res.data?.data || [];
    } catch {
      return [];
    }
  },

  /**
   * Récupère les véhicules disponibles dans une ville donnée.
   * @param {string} villeNom - Nom de la ville
   * @returns {Promise<Array>} Véhicules
   */
  async getVehiculesByVille(villeNom) {
    try {
      const res  = await api.get(`/villes/${encodeURIComponent(villeNom)}/vehicules`);
      return res.data?.data || [];
    } catch {
      return [];
    }
  },
};
