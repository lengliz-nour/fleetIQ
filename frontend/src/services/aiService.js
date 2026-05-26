import api from './api';
import { AUTH_TOKEN_KEY, AUTH_USER_KEY } from '../constants/storageKeys';

const DEFAULT_INSIGHTS = {
  modeleTendance: 'SUV Électrique',
  categoriePopulaire: 'SUV',
  dureeMoyenneReservation: 4,
  conseilEconomie: "Réservez 7 jours à l'avance pour -15%",
  tauxOccupation: 75,
  revenusMois: 0,
  croissance: 12
};

const getStoredUser = () => {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const hasAdminAccess = (user) => {
  return user?.role === 'admin' || user?.role === 'superadmin';
};

export const aiService = {
  /**
   * Recommandations publiques (avec ou sans auth).
   * @param {Object} filters - { ville, budget, dateDebut, dateFin, passagers, typeVoyage, categorie }
   * @param {number} page - Numéro de page (défaut 1)
   * @returns {Promise<Object>} { success, data: { vehicles, total, page }, meta }
   */
  async getRecommendations(filters = {}, page = 1) {
    const { data } = await api.post('/recommendations', { ...filters, page });
    return data;
  },

  /**
   * Recommandations personnalisées (nécessite auth JWT).
   * @param {Object} params - { page, ville, dateDebut, dateFin, budget, passagers }
   * @returns {Promise<Object>}
   */
  async getPersonalizedRecommendations(params = {}) {
    const { data } = await api.get('/recommendations/personalized', { params });
    return data;
  },

  async getInsights() {
    try {
      const token = localStorage.getItem(AUTH_TOKEN_KEY);
      const user = getStoredUser();

      if (!token || !hasAdminAccess(user)) return DEFAULT_INSIGHTS;

      const res = await api.get('/stats/dashboard');
      const data = res.data?.data;
      if (!data) return DEFAULT_INSIGHTS;

      const topVehicule = data.topVehicules?.[0];
      return {
        modeleTendance: topVehicule
          ? `${topVehicule.vehicule?.marque || ''} ${topVehicule.vehicule?.modele || ''}`.trim()
          : DEFAULT_INSIGHTS.modeleTendance,
        categoriePopulaire: 'SUV',
        dureeMoyenneReservation: 4,
        conseilEconomie: DEFAULT_INSIGHTS.conseilEconomie,
        tauxOccupation: data.tauxOccupation || DEFAULT_INSIGHTS.tauxOccupation,
        revenusMois: data.revenusMois || 0,
        croissance: data.croissance || DEFAULT_INSIGHTS.croissance
      };
    } catch {
      return DEFAULT_INSIGHTS;
    }
  },

  async predictDemand(periode = 'semaine') {
    const insights = await this.getInsights();
    return {
      periode,
      prediction: insights.tauxOccupation || 65,
      tendance: insights.croissance > 0 ? 'hausse' : 'stable',
      recommendations: []
    };
  },

  async optimizePrices(vehiculeId = null) {
    return {
      vehiculeId,
      prixOptimises: [],
      gainEstime: 0,
      tarification: 'catalogue'
    };
  },

  async analyzeSatisfaction() {
    return {
      scoreGlobal: 4.2,
      commentairesPositifs: 0,
      commentairesNegatifs: 0,
      suggestions: []
    };
  },

  async predictMaintenance(vehiculeId) {
    return {
      vehiculeId,
      risque: 'faible',
      prochaineMaintenance: null,
      alertes: []
    };
  },

  async getMarketTrends() {
    const insights = await this.getInsights();
    return {
      tendances: [
        { label: 'Catégorie populaire', value: insights.categoriePopulaire },
        { label: 'Modèle tendance', value: insights.modeleTendance }
      ],
      saisonnalite: {},
      recommandations: []
    };
  },

  async predictOccupation(ville, date) {
    const insights = await this.getInsights();
    const taux = insights.tauxOccupation || 65;
    return {
      ville,
      date,
      taux,
      niveau: taux >= 80 ? 'élevé' : taux >= 50 ? 'moyen' : 'faible'
    };
  }
};

export default aiService;
