import api from './api';

/**
 * Service pour le programme de fidélité.
 * Communique avec les endpoints /api/fidelite.
 */
export const fideliteService = {
  /**
   * Récupère les données de fidélité de l'utilisateur connecté
   * (points, niveau, palier actuel, palier suivant, catalogue de récompenses).
   */
  async getMyFidelite() {
    const res = await api.get('/fidelite/me');
    return res.data;
  },

  /**
   * Échange une récompense contre des points.
   * @param {number} rewardId — ID de la récompense dans le catalogue
   * @returns {Object} { success, message, data: { pointsRestants, niveau, recompense, pointsDebites } }
   */
  async echangerRecompense(rewardId) {
    const res = await api.post('/fidelite/echanger', { rewardId });
    return res.data;
  },

  /**
   * Liste les programmes/paliers et récompenses disponibles.
   */
  async getProgrammes() {
    const res = await api.get('/fidelite/programmes');
    return res.data;
  },
};

export default fideliteService;
