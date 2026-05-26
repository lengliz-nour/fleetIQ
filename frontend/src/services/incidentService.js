import api from './api';
import { AUTH_TOKEN_KEY } from '../constants/storageKeys';

const normalize = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  return [];
};

/**
 * Service pour la gestion des incidents.
 */
export const incidentService = {
  /**
   * Récupère la liste des incidents (selon le rôle du demandeur).
   * @returns {Promise<Array>} Liste des incidents
   */
  async getAll() {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return [];
      const res = await api.get('/incidents');
      // Retourner données backend (même vides) — fallback seulement si erreur réseau
      return normalize(res.data);
    } catch {
      return [];
    }
  },

  /**
   * Permet à un client de déclarer un incident.
   * @param {Object} data - { reservationId, type, description, images }
   * @returns {Promise<Object>} Incident créé
   */
  async declare(data) {
    try {
      const res = await api.post('/incidents', {
        reservationId: data.reservationId,
        type: data.type,
        description: data.description,
        images: data.images || [],
      });
      return res.data?.data || res.data;
    } catch {
      return {
        ...data,
        _id: String(Date.now()),
        id: String(Date.now()),
        statut: 'declare',
        dateIncident: new Date().toISOString()
      };
    }
  },

  /**
   * Permet à un administrateur de traiter un incident.
   * @param {string} id - ID de l'incident
   * @param {Object} data - { statut, coutReparation, notes }
   * @returns {Promise<Object>} Incident mis à jour
   */
  async traiter(id, data) {
    try {
      const res = await api.put(`/incidents/${id}/traiter`, data);
      return res.data?.data || res.data;
    } catch {
      return { id, ...data };
    }
  },
};
