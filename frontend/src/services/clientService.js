// services/clientService.js
import api from './api'; // تأكد من وجود ملف api الخاص بك

export const clientService = {
  // Récupérer tous les clients
  getAll: async () => {
    try {
      const response = await api.get('/clients');
      return response.data?.data || response.data || [];
    } catch (error) {
      console.error('Erreur lors de la récupération des clients:', error);
      throw error;
    }
  },

  // Récupérer un client par ID
  getById: async (id) => {
    try {
      const response = await api.get(`/clients/${id}`);
      return response.data?.data || response.data;
    } catch (error) {
      console.error(`Erreur lors de la récupération du client ${id}:`, error);
      throw error;
    }
  },

  // Créer un nouveau client
  create: async (data) => {
    try {
      const response = await api.post('/clients', data);
      return response.data?.data || response.data;
    } catch (error) {
      console.error('Erreur lors de la création du client:', error);
      throw error;
    }
  },

  // Mettre à jour un client
  update: async (id, data) => {
    try {
      const response = await api.put(`/clients/${id}`, data);
      return response.data?.data || response.data;
    } catch (error) {
      console.error(`Erreur lors de la mise à jour du client ${id}:`, error);
      throw error;
    }
  },

  // Supprimer un client
  delete: async (id) => {
    try {
      const response = await api.delete(`/clients/${id}`);
      return response.data?.data || response.data;
    } catch (error) {
      console.error(`Erreur lors de la suppression du client ${id}:`, error);
      throw error;
    }
  },

  // Rechercher des clients
  search: async (term) => {
    try {
      const response = await api.get('/clients/search', { params: { q: term } });
      return response.data?.data || response.data || [];
    } catch (error) {
      console.error('Erreur lors de la recherche:', error);
      throw error;
    }
  },

  // Récupérer l'historique des réservations d'un client
  getHistorique: async (id) => {
    try {
      const response = await api.get(`/clients/${id}/historique`);
      return response.data?.data || response.data || [];
    } catch (error) {
      console.error(`Erreur lors de la récupération de l'historique du client ${id}:`, error);
      return [];
    }
  },

  // Récupérer les statistiques des clients
  getStats: async () => {
    try {
      const response = await api.get('/clients/stats');
      return response.data?.data || response.data || { total: 0, actifs: 0, nouveaux: 0 };
    } catch (error) {
      console.error('Erreur lors de la récupération des statistiques clients:', error);
      return { total: 0, actifs: 0, nouveaux: 0 };
    }
  }
};
