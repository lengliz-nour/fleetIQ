// services/paymentService.js
import api from './api';

/** @param {unknown} body */
function unwrapPaiementsList(body) {
  const raw = body?.data ?? body;
  return Array.isArray(raw) ? raw : [];
}

/** @param {Record<string, unknown>} p */
function normalizePaiement(p) {
  if (!p) return p;
  const resObj =
    typeof p.reservation === 'object' && p.reservation !== null ? p.reservation : null;
  return {
    ...p,
    reservationId: resObj?._id ?? p.reservation,
    date: p.datePaiement ?? p.date ?? p.createdAt,
    client: p.client ?? resObj?.client,
  };
}

/**
 * Service aligné sur `GET /api/paiements`, `POST /paiements`,
 * `PUT /api/paiements/:id/statut`, `PUT /api/paiements/:id/rembourser`.
 */
export const paymentService = {
  async processPayment(data) {
    const reservationId = data.reservationId || data.id;
    const res = await api.post(`/reservations/${reservationId}/paiement`, {
      methode: data.methode,
      ...(data.transactionID ? { transactionID: data.transactionID } : {}),
    });
    return res.data?.data ?? res.data;
  },

  /** Historique du client connecté */
  async getHistory() {
    const res = await api.get('/paiements/mes-paiements');
    const list = unwrapPaiementsList(res.data).map(normalizePaiement);
    return list;
  },

  async getAll(extraParams = {}) {
    try {
      const res = await api.get('/paiements', {
        params: { page: 1, limit: 500, ...extraParams },
      });
      return unwrapPaiementsList(res.data).map(normalizePaiement);
    } catch {
      return [];
    }
  },

  async getById(id) {
    try {
      const res = await api.get(`/paiements/${id}`);
      const row = res.data?.data ?? res.data;
      return row ? normalizePaiement(row) : null;
    } catch {
      return null;
    }
  },

  /** Valider un paiement en attente (virement / espèce) → statut serveur « paye » */
  async confirmer(id) {
    const res = await api.put(`/paiements/${id}/statut`, { statut: 'paye' });
    const row = res.data?.data ?? res.data;
    return normalizePaiement(row);
  },

  /** Refuser ou marquer un paiement comme échoué */
  async annuler(id) {
    const res = await api.put(`/paiements/${id}/statut`, { statut: 'echoue' });
    const row = res.data?.data ?? res.data;
    return normalizePaiement(row);
  },

  async rembourser(id) {
    const res = await api.put(`/paiements/${id}/rembourser`);
    const row = res.data?.data ?? res.data;
    return normalizePaiement(row);
  },

  async getStats() {
    try {
      const res = await api.get('/paiements/stats');
      return res.data?.data ?? res.data;
    } catch {
      return {
        parStatut: [],
        parMethode: [],
        revenuTotal: 0,
      };
    }
  },

  /** Filtre côté liste (pas de route dédiée sur le backend) */
  async getByClient(clientId) {
    const cid = String(clientId);
    const all = await this.getAll();
    return all.filter((p) => {
      const c = p.client;
      const id = c && typeof c === 'object' ? c._id || c.id : null;
      return id != null && String(id) === cid;
    });
  },

  async getByReservation(reservationId) {
    const rid = String(reservationId);
    const all = await this.getAll();
    return all.filter((p) => String(p.reservationId) === rid);
  },

  async create(data) {
    const res = await api.post('/paiements', data);
    return res.data?.data ?? res.data;
  },

  async getTotalRevenus() {
    const s = await this.getStats();
    return { total: s?.revenuTotal ?? 0 };
  },

  async getByPeriode(debut, fin) {
    const list = await this.getAll({ limit: 500 });
    const d0 = debut ? new Date(debut).getTime() : null;
    const d1 = fin ? new Date(fin).getTime() : null;
    return list.filter((p) => {
      const t = new Date(p.date || p.datePaiement || 0).getTime();
      if (Number.isNaN(t)) return false;
      if (d0 !== null && t < d0) return false;
      if (d1 !== null && t > d1) return false;
      return true;
    });
  },

  async getStatus(id) {
    const p = await this.getById(id);
    return p ? { statut: p.statut } : { statut: 'inconnu' };
  },

  async updateMethode() {
    throw new Error("Mise à jour de la méthode non exposée par l'API serveur.");
  },

  async getByStatut(statut) {
    return this.getAll({ statut, limit: 500 });
  },

  async getCurrentMonth() {
    const now = new Date();
    const debut = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`;
    const list = await this.getByPeriode(debut, now.toISOString());
    const total = list.reduce((s, p) => s + (Number(p.montant) || 0), 0);
    return { total, paiements: list };
  },

  async exportToCSV() {
    throw new Error("Export CSV non implémenté côté serveur (/paiements/export).");
  },

  async getEnAttente() {
    return this.getByStatut('en_attente');
  },

  async getConfirmes() {
    return this.getByStatut('paye');
  },

  async getRembourses() {
    return this.getByStatut('rembourse');
  },
};

export default paymentService;