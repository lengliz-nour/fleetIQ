import { useState, useEffect, useCallback } from 'react';
import {
  Crown, Building2, Users, Car, BarChart2, ShieldCheck,
  Plus, Pencil, Trash2, CheckCircle, XCircle, AlertTriangle,
  RefreshCw, ArrowRightLeft, TrendingUp, Globe, UserCog,
  Activity, Eye, MapPin, Bell, Clock, UserCheck, UserX
} from 'lucide-react';
import api from '../services/api';
import { LoadingSpinner } from '../components/common/UI';
import { useRealTimeData } from '../hooks/useRealTimeData';
import LiveIndicator from '../components/common/LiveIndicator';
import './SuperAdminDashboard.css';

// ─── helpers ─────────────────────────────────────────────────────
const fmtDate = d => d ? new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—';
const fmtDateTime = d => d ? new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

const TABS = [
  { id: 'overview',   label: 'Vue Globale',    icon: <BarChart2 size={15}/> },
  { id: 'requests',   label: 'Demandes',        icon: <Bell size={15}/> },
  { id: 'agences',    label: 'Agences',         icon: <Building2 size={15}/> },
  { id: 'admins',     label: 'Admins',           icon: <UserCog size={15}/> },
  { id: 'relocation', label: 'Relocation AI',    icon: <ArrowRightLeft size={15}/> },
  { id: 'clients',    label: 'Clients',          icon: <Users size={15}/> },
];

// ─── StatCard ─────────────────────────────────────────────────────
function StatCard({ icon, label, value, sub, color = 'var(--primary)' }) {
  return (
    <div className="sa-stat-card">
      <div className="sa-stat-icon" style={{ background: color + '18', color }}>{icon}</div>
      <div className="sa-stat-body">
        <div className="sa-stat-value" style={{ color }}>{value ?? '—'}</div>
        <div className="sa-stat-label">{label}</div>
        {sub && <div className="sa-stat-sub">{sub}</div>}
      </div>
    </div>
  );
}

// ─── Badge ────────────────────────────────────────────────────────
function Badge({ children, type = 'gray' }) {
  return <span className={`sa-badge sa-badge-${type}`}>{children}</span>;
}

// ─── ConfirmModal ─────────────────────────────────────────────────
function ConfirmModal({ message, onConfirm, onCancel }) {
  return (
    <div className="sa-modal-overlay">
      <div className="sa-modal">
        <AlertTriangle size={28} color="#f59e0b" />
        <p>{message}</p>
        <div className="sa-modal-actions">
          <button className="btn btn-secondary" onClick={onCancel}>Annuler</button>
          <button className="btn btn-danger" onClick={onConfirm}>Confirmer</button>
        </div>
      </div>
    </div>
  );
}

// ─── CreateAdminModal ─────────────────────────────────────────────
function CreateAdminModal({ agences, onClose, onCreated }) {
  const [form, setForm] = useState({ nom: '', prenom: '', email: '', motDePasse: '', agenceId: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    if (!form.nom || !form.prenom || !form.email || !form.motDePasse || !form.agenceId) {
      setError('Tous les champs sont obligatoires'); return;
    }
    setLoading(true);
    try {
      await api.post('/admin/users', { ...form, role: 'admin' });
      onCreated();
      onClose();
    } catch (e) {
      setError(e.response?.data?.message || 'Erreur création');
    } finally { setLoading(false); }
  };

  return (
    <div className="sa-modal-overlay">
      <div className="sa-modal sa-modal-wide">
        <h3 className="sa-modal-title"><UserCog size={18}/> Créer un Admin Agence</h3>
        {error && <div className="sa-error">{error}</div>}
        <div className="sa-form-grid">
          {[['Nom', 'nom'], ['Prénom', 'prenom'], ['Email', 'email'], ['Mot de passe', 'motDePasse']].map(([label, key]) => (
            <div key={key} className="sa-form-group">
              <label>{label}</label>
              <input
                type={key === 'motDePasse' ? 'password' : 'text'}
                value={form[key]}
                onChange={e => setForm(f => ({ ...f, [key]: e.target.value }))}
                placeholder={label}
              />
            </div>
          ))}
          <div className="sa-form-group sa-full">
            <label>Agence assignée</label>
            <select value={form.agenceId} onChange={e => setForm(f => ({ ...f, agenceId: e.target.value }))}>
              <option value="">-- Choisir une agence --</option>
              {agences.map(a => <option key={a._id} value={a._id}>{a.nom} — {a.ville}</option>)}
            </select>
          </div>
        </div>
        <div className="sa-modal-actions">
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn btn-primary" onClick={submit} disabled={loading}>
            {loading ? 'Création...' : 'Créer l\'admin'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ═══════════════════════════════════════════════════════════════════
export default function SuperAdminDashboard() {
  const [tab, setTab]             = useState('overview');
  const [overview, setOverview]   = useState(null);
  const [agences, setAgences]     = useState([]);
  const [admins, setAdmins]       = useState([]);
  const [clients, setClients]     = useState([]);
  const [relocations, setRelocs]  = useState([]);
  const [relStats, setRelStats]   = useState([]);
  const [loading, setLoading]     = useState(true);
  const [confirm, setConfirm]     = useState(null);
  const [showCreateAdmin, setShowCreateAdmin] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [toast, setToast]         = useState('');
  const [pendingRequests, setPendingRequests] = useState([]);
  const [reqLoading, setReqLoading] = useState(false);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3000); };

  // ── Fetch pending requests ────────────────────────────────────
  const fetchRequests = useCallback(async () => {
    try {
      const r = await api.get('/admin/requests');
      setPendingRequests(r.data?.data || []);
    } catch {
      // noop
    }
  }, []);

  // ── Fetch all data ────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ovRes, agRes, admRes, cliRes, relRes, relStatRes] = await Promise.allSettled([
        api.get('/admin/stats/overview'),
        api.get('/agences'),
        api.get('/admin/users?role=admin'),
        api.get('/admin/users?role=client'),
        api.get('/relocations/suggestions'),
        api.get('/relocations/stats'),
      ]);

      if (ovRes.status === 'fulfilled')     setOverview(ovRes.value.data?.data);
      if (agRes.status === 'fulfilled')     setAgences(agRes.value.data?.data || []);
      if (admRes.status === 'fulfilled')    setAdmins(admRes.value.data?.data || []);
      if (cliRes.status === 'fulfilled')    setClients(cliRes.value.data?.data || []);
      if (relRes.status === 'fulfilled')    setRelocs(relRes.value.data?.data || []);
      if (relStatRes.status === 'fulfilled') setRelStats(relStatRes.value.data?.data || []);
    } finally { setLoading(false); }
  }, []);

  const { isConnected, updateCount } = useRealTimeData({
    'admin:request-updated': () => fetchRequests(),
    'reservation:created': () => fetchAll(),
    'incident:created': () => fetchAll()
  });

  useEffect(() => { fetchAll(); fetchRequests(); }, [fetchAll, fetchRequests]);

  // Auto-refresh pending requests every 30s
  useEffect(() => {
    const interval = setInterval(fetchRequests, 30000);
    return () => clearInterval(interval);
  }, [fetchRequests]);

  // ── Approve / Reject ──────────────────────────────────────────
  const handleApprove = async (id) => {
    setReqLoading(true);
    try {
      await api.put(`/admin/requests/${id}/approve`);
      showToast(' Admin approuvé avec succès !');
      fetchRequests(); fetchAll();
    } catch (e) {
      showToast('Erreur: ' + (e.response?.data?.message || 'Erreur'));
    } finally { setReqLoading(false); }
  };

  const handleReject = async (id) => {
    setConfirm({
      message: 'Rejeter cette demande d\'accès admin ?',
      onConfirm: async () => {
        setReqLoading(true);
        try {
          await api.put(`/admin/requests/${id}/reject`);
          showToast('Demande rejetée.');
          fetchRequests();
        } catch (e) {
          showToast('Erreur: ' + (e.response?.data?.message || 'Erreur'));
        } finally { setReqLoading(false); setConfirm(null); }
      }
    });
  };

  // ── Actions ───────────────────────────────────────────────────
  const deleteUser = (id) => {
    setConfirm({
      message: 'Supprimer cet utilisateur définitivement ?',
      onConfirm: async () => {
        await api.delete(`/admin/users/${id}`);
        setConfirm(null);
        showToast('Utilisateur supprimé');
        fetchAll();
      }
    });
  };

  const validateRelocation = async (id) => {
    try {
      await api.post(`/relocations/${id}/mission`);
      showToast(' Relocation validée — mission créée');
      fetchAll();
    } catch (e) {
      showToast('Erreur: ' + (e.response?.data?.message || 'Erreur'));
    }
  };

  const rejectRelocation = async (id) => {
    setConfirm({
      message: 'Refuser cette proposition de relocation ?',
      onConfirm: async () => {
        await api.put(`/relocations/${id}/statut`, { statut: 'annule' }).catch(() => {});
        setConfirm(null);
        showToast('Relocation refusée');
        fetchAll();
      }
    });
  };

  const generateRelocation = async () => {
    setGenLoading(true);
    try {
      await api.post('/relocations/generer');
      showToast(' AI a généré de nouvelles suggestions');
      fetchAll();
    } catch { showToast('Erreur génération'); }
    finally { setGenLoading(false); }
  };

  // ─── RENDER ───────────────────────────────────────────────────
  if (loading) return <div className="page-wrapper"><LoadingSpinner text="Chargement Super Admin..." /></div>;

  return (
    <div className="sa-page page-wrapper">
      {/* Toast */}
      {toast && <div className="sa-toast">{toast}</div>}
      {/* Modals */}
      {confirm && <ConfirmModal message={confirm.message} onConfirm={confirm.onConfirm} onCancel={() => setConfirm(null)} />}
      {showCreateAdmin && (
        <CreateAdminModal
          agences={agences}
          onClose={() => setShowCreateAdmin(false)}
          onCreated={() => { showToast('Admin créé avec succès'); fetchAll(); }}
        />
      )}

      <div className="container">
        {/* Header */}
        <div className="sa-header">
          <div className="sa-header-left">
            <div className="sa-crown"><Crown size={22}/></div>
            <div>
              <h1 className="sa-title">Super Admin Dashboard</h1>
              <p className="sa-subtitle">Centre de contrôle — FleetIQ Platform</p>
            </div>
          </div>
          <div className="sa-header-badge" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <LiveIndicator isConnected={isConnected} updateCount={updateCount} />
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Globe size={13}/> Vue Globale
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="sa-tabs">
          {TABS.map(t => (
            <button
              key={t.id}
              className={`sa-tab ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
              style={{ position: 'relative' }}
            >
              {t.icon} {t.label}
              {t.id === 'requests' && pendingRequests.length > 0 && (
                <span style={{
                  position: 'absolute', top: 4, right: 4,
                  background: '#ef4444', color: '#fff',
                  borderRadius: '50%', width: 18, height: 18,
                  fontSize: 11, fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>
                  {pendingRequests.length}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ── TAB: DEMANDES ADMIN ─────────────────────────────── */}
        {tab === 'requests' && (
          <div className="sa-section">
            <div className="sa-section-header">
              <h2 className="sa-section-title"><Bell size={16}/> Demandes d'accès Admin</h2>
              <button className="sa-btn-icon" onClick={fetchRequests} title="Actualiser"><RefreshCw size={15}/></button>
            </div>
            {pendingRequests.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '48px 24px', color: 'var(--text-secondary)' }}>
                <CheckCircle size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
                <p>Aucune demande en attente</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                {pendingRequests.map(req => (
                  <div key={req._id} style={{
                    background: 'var(--bg)', border: '1px solid var(--border)',
                    borderLeft: '4px solid #f59e0b', borderRadius: 12, padding: 20,
                    display: 'flex', alignItems: 'flex-start', gap: 16
                  }}>
                    {/* Avatar */}
                    <div style={{
                      width: 48, height: 48, borderRadius: '50%',
                      background: '#dbeafe', display: 'flex', alignItems: 'center',
                      justifyContent: 'center', flexShrink: 0, fontWeight: 700, color: '#1d4ed8', fontSize: 18
                    }}>
                      {req.prenom?.[0]}{req.nom?.[0]}
                    </div>
                    {/* Info */}
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <strong>{req.prenom} {req.nom}</strong>
                        <span style={{ background: '#fef3c7', color: '#92400e', fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20 }}>
                          <Clock size={10} style={{ marginRight: 3 }}/> EN ATTENTE
                        </span>
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                         {req.email} {req.telephone && `· 📞 ${req.telephone}`}
                      </div>
                      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 4 }}>
                        Agence demandée: <strong>{req.adminRequest?.agenceNom || '—'}</strong>
                      </div>
                      {req.adminRequest?.message && (
                        <div style={{ fontSize: 13, background: 'var(--surface)', padding: '8px 12px', borderRadius: 8, marginTop: 8, fontStyle: 'italic', color: 'var(--text-secondary)' }}>
                          "{req.adminRequest.message}"
                        </div>
                      )}
                      <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 8 }}>
                        Reçu le {fmtDateTime(req.adminRequest?.requestedAt || req.createdAt)}
                      </div>
                    </div>
                    {/* Actions */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flexShrink: 0 }}>
                      <button
                        onClick={() => handleApprove(req._id)}
                        disabled={reqLoading}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: '#10b981', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}
                      >
                        <UserCheck size={14}/> Approuver
                      </button>
                      <button
                        onClick={() => handleReject(req._id)}
                        disabled={reqLoading}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 16px', background: '#ef4444', color: '#fff', border: 'none', borderRadius: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}
                      >
                        <UserX size={14}/> Rejeter
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── TAB: OVERVIEW ───────────────────────────────────── */}
        {tab === 'overview' && overview && (
          <div className="sa-section fade-in">
            <div className="sa-stat-grid">
              <StatCard icon={<Building2 size={20}/>} label="Agences totales" value={overview.agences?.total} sub={`${overview.agences?.withAdmin} avec admin`} color="var(--primary)" />
              <StatCard icon={<Car size={20}/>} label="Véhicules" value={overview.vehicules?.total} sub={`${overview.vehicules?.disponibles} disponibles`} color="#10b981" />
              <StatCard icon={<Users size={20}/>} label="Clients" value={overview.users?.clients} sub={`${overview.users?.admins} admins`} color="#8b5cf6" />
              <StatCard icon={<Activity size={20}/>} label="Réservations" value={overview.reservations?.total} sub={`${overview.reservations?.enAttente} en attente`} color="#f59e0b" />
            </div>

            {/* Agences rapides */}
            <div className="sa-card">
              <div className="sa-card-header">
                <h2 className="sa-card-title"><Building2 size={16}/> Statut des Agences</h2>
              </div>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead><tr><th>Agence</th><th>Ville</th><th>Admin</th><th>Statut</th></tr></thead>
                  <tbody>
                    {agences.slice(0, 6).map(a => (
                      <tr key={a._id}>
                        <td><strong>{a.nom}</strong></td>
                        <td><MapPin size={12}/> {a.ville}</td>
                        <td>{a.admin ? <Badge type="green">Admin assigné</Badge> : <Badge type="orange">Sans admin</Badge>}</td>
                        <td><Badge type={a.statut === 'active' ? 'green' : 'gray'}>{a.statut || 'active'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Relocation rapide */}
            {relocations.filter(r => r.statut === 'suggere').length > 0 && (
              <div className="sa-card sa-card-alert">
                <div className="sa-card-header">
                  <h2 className="sa-card-title"><ArrowRightLeft size={16}/> Relocations en attente de validation</h2>
                  <Badge type="orange">{relocations.filter(r => r.statut === 'suggere').length} suggérées</Badge>
                </div>
                {relocations.filter(r => r.statut === 'suggere').slice(0, 3).map(r => (
                  <div key={r._id} className="sa-reloc-row">
                    <span className="sa-reloc-info">
                      <strong>{r.agenceSurplus?.ville || '?'}</strong>
                      <ArrowRightLeft size={13}/>
                      <strong>{r.agenceManque?.ville || '?'}</strong>
                      <Badge type="blue">{r.nombreVehicules} véh.</Badge>
                    </span>
                    <div className="sa-reloc-actions">
                      <button className="btn-icon btn-green" onClick={() => validateRelocation(r._id)} title="Valider"><CheckCircle size={16}/></button>
                      <button className="btn-icon btn-red" onClick={() => rejectRelocation(r._id)} title="Refuser"><XCircle size={16}/></button>
                    </div>
                  </div>
                ))}
                <button className="sa-link" onClick={() => setTab('relocation')}>Voir toutes les relocations →</button>
              </div>
            )}
          </div>
        )}

        {/* ── TAB: AGENCES ─────────────────────────────────────── */}
        {tab === 'agences' && (
          <div className="sa-section fade-in">
            <div className="sa-card">
              <div className="sa-card-header">
                <h2 className="sa-card-title"><Building2 size={16}/> Toutes les Agences</h2>
                <Badge type="blue">{agences.length} agences</Badge>
              </div>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>Nom</th><th>Ville</th><th>Adresse</th><th>Admin</th><th>Statut</th>
                    </tr>
                  </thead>
                  <tbody>
                    {agences.map(a => (
                      <tr key={a._id}>
                        <td><strong>{a.nom}</strong></td>
                        <td><MapPin size={12}/> {a.ville}</td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{a.adresse || '—'}</td>
                        <td>
                          {a.admin
                            ? <Badge type="green">Assigné</Badge>
                            : <Badge type="orange">Vacant</Badge>
                          }
                        </td>
                        <td><Badge type={a.statut === 'suspendue' ? 'red' : 'green'}>{a.statut || 'active'}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: ADMINS ──────────────────────────────────────── */}
        {tab === 'admins' && (
          <div className="sa-section fade-in">
            <div className="sa-card">
              <div className="sa-card-header">
                <h2 className="sa-card-title"><UserCog size={16}/> Administrateurs Agences</h2>
                <button className="btn btn-primary btn-sm" onClick={() => setShowCreateAdmin(true)}>
                  <Plus size={14}/> Créer Admin
                </button>
              </div>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr><th>Nom</th><th>Email</th><th>Agence</th><th>Créé le</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {admins.length === 0 && (
                      <tr><td colSpan={5} className="sa-empty">Aucun admin trouvé</td></tr>
                    )}
                    {admins.map(u => (
                      <tr key={u._id}>
                        <td><strong>{u.prenom} {u.nom}</strong></td>
                        <td style={{ fontSize: 13 }}>{u.email}</td>
                        <td>
                          {u.agence
                            ? <Badge type="blue">{u.agence.nom} — {u.agence.ville}</Badge>
                            : <Badge type="orange">Non assigné</Badge>
                          }
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{fmtDate(u.createdAt)}</td>
                        <td>
                          <button className="btn-icon btn-red" onClick={() => deleteUser(u._id)} title="Supprimer">
                            <Trash2 size={14}/>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: RELOCATION AI ───────────────────────────────── */}
        {tab === 'relocation' && (
          <div className="sa-section fade-in">
            {/* Stats par ville */}
            {relStats.length > 0 && (
              <div className="sa-card sa-mb">
                <div className="sa-card-header">
                  <h2 className="sa-card-title"><TrendingUp size={16}/> Analyse flux par agence</h2>
                </div>
                <div className="sa-flux-grid">
                  {relStats.map((s, i) => (
                    <div key={i} className={`sa-flux-card sa-flux-${s.niveau}`}>
                      <div className="sa-flux-ville">{s.ville}</div>
                      <div className="sa-flux-nom">{s.nomAgence}</div>
                      <div className="sa-flux-vals">
                        <span> Dispo: <strong>{s.vehiculesDisponibles}</strong></span>
                        <span>Demande: <strong>{s.demandeEstimee}</strong></span>
                        <span>
                          {s.surplus > 0 ? 'Surplus' : s.surplus < 0 ? ' Manque' : 'Équilibré'}
                          : <strong>{Math.abs(s.surplus)}</strong>
                        </span>
                      </div>
                      <Badge type={s.niveau === 'surplus' ? 'blue' : s.niveau === 'manque' ? 'red' : 'green'}>
                        {s.niveau}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Suggestions */}
            <div className="sa-card">
              <div className="sa-card-header">
                <h2 className="sa-card-title"><ArrowRightLeft size={16}/> Propositions AI de relocation</h2>
                <button className="btn btn-primary btn-sm" onClick={generateRelocation} disabled={genLoading}>
                  <RefreshCw size={14} className={genLoading ? 'spin' : ''}/>
                  {genLoading ? 'Génération...' : ' Générer'}
                </button>
              </div>

              {relocations.length === 0 && (
                <div className="sa-empty-state">
                  <ArrowRightLeft size={36} opacity={0.2}/>
                  <p>Aucune proposition. Cliquez sur "Générer" pour lancer l'AI.</p>
                </div>
              )}

              <div className="sa-reloc-list">
                {relocations.map(r => (
                  <div key={r._id} className={`sa-reloc-card sa-reloc-${r.statut}`}>
                    <div className="sa-reloc-top">
                      <div className="sa-reloc-route">
                        <span className="sa-city">{r.agenceSurplus?.ville || '?'}</span>
                        <div className="sa-arrow"><ArrowRightLeft size={16}/></div>
                        <span className="sa-city">{r.agenceManque?.ville || '?'}</span>
                      </div>
                      <Badge type={
                        r.statut === 'suggere' ? 'orange' :
                        r.statut === 'approuve' ? 'green' :
                        r.statut === 'annule'   ? 'red' : 'gray'
                      }>{r.statut}</Badge>
                    </div>
                    <div className="sa-reloc-details">
                      <span>{r.nombreVehicules} véhicule(s)</span>
                      <span> Score: <strong>{r.scoreOptimisation}</strong></span>
                      {r.notes && <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.notes}</span>}
                    </div>
                    {r.statut === 'suggere' && (
                      <div className="sa-reloc-btns">
                        <button className="btn btn-sm btn-success" onClick={() => validateRelocation(r._id)}>
                          <CheckCircle size={13}/> Valider
                        </button>
                        <button className="btn btn-sm btn-danger" onClick={() => rejectRelocation(r._id)}>
                          <XCircle size={13}/> Refuser
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* ── TAB: CLIENTS ─────────────────────────────────────── */}
        {tab === 'clients' && (
          <div className="sa-section fade-in">
            <div className="sa-card">
              <div className="sa-card-header">
                <h2 className="sa-card-title"><Users size={16}/> Clients enregistrés</h2>
                <Badge type="blue">{clients.length} clients</Badge>
              </div>
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr><th>Nom</th><th>Email</th><th>Téléphone</th><th>Fidélité</th><th>Inscrit le</th><th>Actions</th></tr>
                  </thead>
                  <tbody>
                    {clients.length === 0 && (
                      <tr><td colSpan={6} className="sa-empty">Aucun client</td></tr>
                    )}
                    {clients.map(u => (
                      <tr key={u._id}>
                        <td><strong>{u.prenom} {u.nom}</strong></td>
                        <td style={{ fontSize: 13 }}>{u.email}</td>
                        <td style={{ fontSize: 13 }}>{u.telephone || '—'}</td>
                        <td>
                          <Badge type={
                            u.fidelite?.niveau === 'Platinum' ? 'purple' :
                            u.fidelite?.niveau === 'Gold'     ? 'yellow' :
                            u.fidelite?.niveau === 'Silver'   ? 'blue'   : 'gray'
                          }>
                            {u.fidelite?.niveau || 'Bronze'} — {u.fidelite?.points || 0} pts
                          </Badge>
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{fmtDate(u.createdAt)}</td>
                        <td>
                          <button className="btn-icon btn-red" onClick={() => deleteUser(u._id)} title="Supprimer">
                            <Trash2 size={14}/>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}