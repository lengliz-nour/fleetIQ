import api from './api';
import { AUTH_TOKEN_KEY } from '../constants/storageKeys';

// Normalize backend array response
const normalize = (res) => {
  if (Array.isArray(res)) return res;
  if (res && Array.isArray(res.data)) return res.data;
  if (res && Array.isArray(res.reservations)) return res.reservations;
  return [];
};

// Normalize a single reservation from backend to match frontend field names
const normalizeOne = (r) => {
  if (!r) return r;
  return {
    ...r,
    id: r._id || r.id,
    vehicleId: r.vehicule?._id || r.vehicule || r.vehiculeId,
    vehicle: r.vehicule && typeof r.vehicule === 'object' ? {
      marque: r.vehicule.marque,
      modele: r.vehicule.modele,
      image: r.vehicule.image,
    } : r.vehicle,
    clientId: r.client?._id || r.client || r.clientId,
    dateDeb: r.dateDeb || r.dateDebut || r.dateDebut_prevue,
    dateFin: r.dateFin || r.DateFin || r.dateFin_prevue,
    agenceDepart: r.agenceDepart?.nom || r.agenceDepart || '—',
    agenceRetour: r.agenceRetour?.nom || r.agenceRetour || '—',
    notes: r.notes || '',
  };
};

export const reservationService = {
  /**
   * Récupère les réservations du client connecté.
   * @returns {Promise<Array>} Liste des réservations normalisées
   */
  async getMyReservations() {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return [];
      const res = await api.get('/reservations');
      const data = normalize(res.data).map(normalizeOne);
      return data;
    } catch {
      return [];
    }
  },

  /**
   * Récupère toutes les réservations (Admins/SuperAdmins).
   * @returns {Promise<Array>} Liste des réservations
   */
  async getAll() {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      if (!token) return [];
      const res = await api.get('/reservations');
      const data = normalize(res.data).map(normalizeOne);
      return data;
    } catch {
      return [];
    }
  },

  /**
   * Récupère les détails d'une réservation spécifique.
   * @param {string} id - ID de la réservation
   * @returns {Promise<Object>} Réservation
   */
  async getById(id) {
    try {
      const res = await api.get(`/reservations/${id}`);
      return normalizeOne(res.data?.data || res.data);
    } catch {
      return null;
    }
  },

  /**
   * Crée une nouvelle réservation.
   * @param {Object} data - Données (vehiculeId, agenceDepartId, agenceRetourId, dates)
   * @returns {Promise<Object>} Réservation créée
   */
  async create(data) {
  const payload = {
    vehicule: data.vehiculeId || data.vehicleId || data.vehicule || data._id,
    agenceDepart: data.agenceDepart || data.agenceDepartId,
    agenceRetour: data.agenceRetour || data.agenceRetourId,
    dateDeb: data.dateDeb || data.dateDebut,
    dateFin: data.dateFin || data.DateFin,
    notes: data.notes || '',
  };
  
  const res = await api.post('/reservations', payload);
  return normalizeOne(res.data?.data || res.data);
},
  /**
   * Annule une réservation (Client ou Admin).
   * @param {string} id - ID de la réservation
   * @returns {Promise<Object>} Confirmation d'annulation
   */
  async cancel(id) {
    try {
      const res = await api.put(`/reservations/${id}/annuler`);
      return res.data;
    } catch {
      return { id, statut: 'annulee' };
    }
  },

  /**
   * Met à jour une réservation existante.
   * @param {string} id 
   * @param {Object} data 
   * @returns {Promise<Object>}
   */
  async update(id, data) {
    try {
      const res = await api.put(`/reservations/${id}`, data);
      return normalizeOne(res.data?.data || res.data);
    } catch {
      return { ...data, id };
    }
  },

  /**
   * Confirme une réservation (Admin).
   * @param {string} id 
   * @returns {Promise<Object>}
   */
  async confirm(id) {
    try {
      const res = await api.put(`/reservations/${id}/confirmer`);
      return res.data;
    } catch {
      return { id, statut: 'confirmee' };
    }
  },

  /**
   * Valide le retour physique d'un véhicule.
   * @param {string} id 
   * @returns {Promise<Object>}
   */
  async validerRetour(id) {
    try {
      const res = await api.put(`/reservations/${id}/valider-retour`);
      return res.data;
    } catch {
      return { id, statut: 'terminee' };
    }
  },

  /**
   * Utilitaire frontend pour pré-calculer le prix d'une réservation.
   * @param {number} tarifJour 
   * @param {string|Date} startDate 
   * @param {string|Date} endDate 
   * @param {boolean} oneWay 
   * @param {string} agDep 
   * @param {string} agRet 
   * @returns {Object} { days, base, frais, total, isOneWay }
   */
  calculatePrice(tarifJour, startDate, endDate, oneWay = false, agDep = null, agRet = null) {
    const days = Math.max(Math.ceil((new Date(endDate) - new Date(startDate)) / (1000 * 60 * 60 * 24)), 1);
    const base = tarifJour * days;
    const isOneWay = oneWay || (agDep && agRet && agDep !== agRet);
    const frais = isOneWay ? Math.round(base * 0.15) : 0;
    return { days, base, frais, total: base + frais, isOneWay };
  },
};
