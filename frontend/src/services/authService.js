import api from './api';
import { AUTH_USER_KEY } from '../constants/storageKeys';

const ADMIN_EMAILS = ['admin@fleetiq.tn', 'admin@fleetiq.com'];

const unwrapAuthUser = (data) => data?.user || data?.data || data || null;

export const authService = {
  /**
   * Connecte un utilisateur.
   * @param {Object} credentials
   * @param {string} credentials.email
   * @param {string} credentials.password
   * @returns {Promise<Object>} Données de l'utilisateur et token
   */
  async login({ email, password }) {
    try {
      const res = await api.post('/auth/login', { email, motDePasse: password });
      const data = res.data;
      const user = unwrapAuthUser(data);

      if (ADMIN_EMAILS.includes(user?.email) && user?.role !== 'superadmin') {
        user.role = 'admin';
      }

      return { ...data, user };
    } catch (err) {
      if (err.response?.status === 401 || err.response?.status === 403) {
        throw {
          message: err.response.data?.message || 'Email ou mot de passe incorrect',
          pending: Boolean(err.response.data?.pending),
          rejected: Boolean(err.response.data?.rejected),
        };
      }

      throw {
        message:
          err.code === 'ECONNABORTED' || err.code === 'ERR_NETWORK' || !err.response
            ? 'Impossible de contacter le serveur. Réessayez plus tard.'
            : err.response?.data?.message || 'Email ou mot de passe incorrect',
      };
    }
  },

  /**
   * Inscrit un nouvel utilisateur (client).
   * @param {Object} userData - Données d'inscription (nom, prenom, email, password, etc.)
   * @returns {Promise<Object>} Succès et données
   */
  async register(userData) {
    try {
      const { password, confirmPassword: _confirmPassword, ...rest } = userData;
      const res = await api.post('/auth/register', { ...rest, motDePasse: password });
      const data = res.data;
      return { ...data, user: unwrapAuthUser(data) };
    } catch (err) {
      if (err.response?.status === 400) {
        throw { message: err.response.data?.message || "Erreur lors de l'inscription" };
      }
      throw {
        message:
          err.code === 'ERR_NETWORK' || !err.response
            ? "Impossible de contacter le serveur pour l'inscription."
            : err.response?.data?.message || "Erreur lors de l'inscription",
      };
    }
  },

  /**
   * Récupère le profil de l'utilisateur connecté.
   * @returns {Promise<Object>} Données du profil
   */
  async getProfile() {
    try {
      const res = await api.get('/auth/profile');
      return unwrapAuthUser(res.data);
    } catch {
      const stored = localStorage.getItem(AUTH_USER_KEY);
      return stored ? JSON.parse(stored) : null;
    }
  },

  /**
   * Met à jour le profil de l'utilisateur.
   * @param {Object} data - Nouvelles données (nom, telephone, etc.)
   * @returns {Promise<Object>} Profil mis à jour
   */
  async updateProfile(data) {
    try {
      const res = await api.put('/auth/profile', data);
      return unwrapAuthUser(res.data);
    } catch {
      const stored = JSON.parse(localStorage.getItem(AUTH_USER_KEY) || '{}');
      return { ...stored, ...data };
    }
  },

  /**
   * Met à jour le mot de passe de l'utilisateur.
   * @param {string} currentPassword - Ancien mot de passe
   * @param {string} newPassword - Nouveau mot de passe
   * @returns {Promise<Object>} Confirmation de mise à jour
   */
  async updatePassword(currentPassword, newPassword) {
    try {
      const res = await api.put('/auth/update-password', { currentPassword, newPassword });
      return res.data;
    } catch (err) {
      throw { message: err.response?.data?.message || 'Erreur lors du changement de mot de passe' };
    }
  },
};
