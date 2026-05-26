import { useState, useEffect } from 'react';
import { AlertTriangle, CheckCircle, Clock, XCircle, Plus, X, Check } from 'lucide-react';
import { incidentService } from '../services/incidentService';
import { reservationService } from '../services/reservationService';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/common/UI';

const TYPES = ['collision', 'panne', 'retard', 'accident', 'autre'];
const STATUT_MAP = {
  declare:  { label: 'Déclaré',  color: '#D97706', bg: '#FEF3C7', icon: <AlertTriangle size={12}/> },
  en_cours: { label: 'En cours', color: '#2563EB', bg: '#EFF6FF', icon: <Clock size={12}/> },
  resolu:   { label: 'Résolu',   color: '#059669', bg: '#D1FAE5', icon: <CheckCircle size={12}/> },
  refuse:   { label: 'Rejeté',   color: '#DC2626', bg: '#FEE2E2', icon: <XCircle size={12}/> },
};

// ── Styles partagés ───────────────────────────────────────────────────────────
const S = {
  overlay: {
    position: 'fixed', inset: 0, zIndex: 1000,
    background: 'rgba(0,0,0,0.45)',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    padding: '16px',
  },
  modal: {
    background: '#fff', borderRadius: 16,
    width: '100%', maxWidth: 500,
    boxShadow: '0 20px 60px rgba(0,0,0,0.18)',
    overflow: 'hidden',
  },
  modalHeader: {
    display: 'flex', alignItems: 'center', justifyContent: 'space-between',
    padding: '20px 24px 16px',
    borderBottom: '1px solid #F3F4F6',
  },
  modalTitle: { fontSize: 18, fontWeight: 600, color: '#111827', margin: 0 },
  closeBtn: {
    width: 32, height: 32, borderRadius: 8, border: '1px solid #E5E7EB',
    background: '#fff', cursor: 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#6B7280',
  },
  modalBody: { padding: '20px 24px' },
  modalFooter: {
    display: 'flex', justifyContent: 'flex-end', gap: 10,
    padding: '16px 24px',
    borderTop: '1px solid #F3F4F6',
    background: '#FAFAFA',
  },
  label: { display: 'block', fontSize: 13, fontWeight: 500, color: '#374151', marginBottom: 6 },
  input: {
    width: '100%', padding: '9px 12px', fontSize: 14,
    border: '1px solid #D1D5DB', borderRadius: 8,
    background: '#fff', color: '#111827',
    outline: 'none', boxSizing: 'border-box',
  },
  errorBanner: {
    fontSize: 13, padding: '10px 12px',
    background: '#FEE2E2', color: '#DC2626',
    borderRadius: 8,
  },
  btnOutline: {
    padding: '9px 18px', borderRadius: 8, fontSize: 14, fontWeight: 500,
    border: '1px solid #D1D5DB', background: '#fff', color: '#374151',
    cursor: 'pointer',
  },
  btnPrimary: {
    padding: '9px 18px', borderRadius: 8, fontSize: 14, fontWeight: 500,
    border: 'none', background: '#2563EB', color: '#fff',
    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6,
  },
};

// ── Modal déclaration ─────────────────────────────────────────────────────────
function DeclareModal({ reservations, onClose, onDeclare }) {
  const [form, setForm]     = useState({ reservationId: '', type: 'panne', description: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError]   = useState(null);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const valid = form.reservationId && form.description.trim();

  const handleSubmit = async () => {
    if (!valid) return;
    setSaving(true); setError(null);
    try {
      const result = await incidentService.declarer(form);
      onDeclare(result?.data ?? result);
    } catch {
      setError('Erreur lors de la déclaration. Veuillez réessayer.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={S.overlay} onClick={onClose}>
      <div style={S.modal} onClick={e => e.stopPropagation()}>

        <div style={S.modalHeader}>
          <h2 style={S.modalTitle}>Déclarer un incident</h2>
          <button style={S.closeBtn} onClick={onClose}><X size={16}/></button>
        </div>

        <div style={S.modalBody}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            {error && <div style={S.errorBanner}>{error}</div>}

            <div>
              <label style={S.label}>Réservation</label>
              <select
                style={S.input}
                value={form.reservationId}
                onChange={e => set('reservationId', e.target.value)}
              >
                <option value="">Sélectionnez une réservation</option>
                {reservations
                  .filter(r => ['confirmee', 'en_cours'].includes(r.statut))
                  .map(r => (
                    <option key={r._id || r.id} value={r._id || r.id}>
                      #{String(r._id || r.id).slice(-6)} — {r.vehicule?.marque ?? r.vehicle?.marque} {r.vehicule?.modele ?? r.vehicle?.modele} ({r.dateDebut ?? r.dateDeb})
                    </option>
                  ))
                }
              </select>
            </div>

            <div>
              <label style={S.label}>Type d'incident</label>
              <select style={S.input} value={form.type} onChange={e => set('type', e.target.value)}>
                {TYPES.map(t => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={S.label}>Description</label>
              <textarea
                style={{ ...S.input, resize: 'vertical', minHeight: 100 }}
                rows={4}
                placeholder="Décrivez l'incident en détail..."
                value={form.description}
                onChange={e => set('description', e.target.value)}
              />
            </div>
          </div>
        </div>

        <div style={S.modalFooter}>
          <button style={S.btnOutline} onClick={onClose}>Annuler</button>
          <button
            style={{ ...S.btnPrimary, ...(!valid || saving ? { opacity: 0.5, cursor: 'not-allowed' } : {}) }}
            onClick={handleSubmit}
            disabled={!valid || saving}
          >
            <Check size={14}/>
            {saving ? 'Envoi en cours…' : "Déclarer l'incident"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Page principale ───────────────────────────────────────────────────────────
export default function Incidents() {
  const { isAdmin } = useAuth();
  const [incidents,    setIncidents]    = useState([]);
  const [reservations, setReservations] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [showModal,    setShowModal]    = useState(false);
  const [filter,       setFilter]       = useState('all');
  const [error,        setError]        = useState(null);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setError(null);
    try {
      const [incRes, resRes] = await Promise.all([
        incidentService.getAll(),
        reservationService.getMyReservations(),
      ]);
      setIncidents(incRes?.data   ?? incRes   ?? []);
      setReservations(resRes?.data ?? resRes ?? []);
    } catch {
      setError('Impossible de charger les données. Veuillez réessayer.');
    } finally {
      setLoading(false);
    }
  };

  const handleDeclare = (newInc) => {
    setIncidents(prev => [newInc, ...prev]);
    setShowModal(false);
  };

  const handleTraiter = async (inc, statut) => {
    try {
      await incidentService.traiter(inc._id || inc.id, { statut });
      setIncidents(prev =>
        prev.map(x => (x._id || x.id) === (inc._id || inc.id) ? { ...x, statut } : x)
      );
    } catch {
      setError('Erreur lors de la mise à jour.');
    }
  };

  const filtered = filter === 'all' ? incidents : incidents.filter(i => i.statut === filter);

  if (loading) return <LoadingSpinner text="Chargement des incidents..."/>;

  return (
    <div className="page-wrapper">
      <div className="container">

        {/* ── Header ───────────────────────────────────────────────── */}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', padding: '36px 0 24px', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <div className="section-eyebrow">Module 6</div>
            <h1 className="section-title">Incidents</h1>
            <p style={{ color: 'var(--text-muted)', marginTop: 6, fontSize: 14 }}>
              Déclarer et gérer les incidents liés aux véhicules
            </p>
          </div>
          {!isAdmin && incidents.length > 0 && (
            <button style={S.btnPrimary} onClick={() => setShowModal(true)}>
              <Plus size={15}/> Déclarer un incident
            </button>
          )}
        </div>

        {/* ── Erreur globale ───────────────────────────────────────── */}
        {error && <div style={{ ...S.errorBanner, marginBottom: 16 }}>{error}</div>}

        {/* ── Filtres ──────────────────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
          {[['all','Tous'],['declare','Déclarés'],['en_cours','En cours'],['resolu','Résolus']].map(([val, label]) => (
            <button
              key={val}
              onClick={() => setFilter(val)}
              style={{
                padding: '7px 16px', borderRadius: 20, fontSize: 13, fontWeight: 500,
                cursor: 'pointer', border: '1px solid',
                borderColor: filter === val ? '#2563EB' : '#E5E7EB',
                background:  filter === val ? '#EFF6FF' : '#fff',
                color:       filter === val ? '#2563EB' : '#6B7280',
              }}
            >
              {label}
            </button>
          ))}
        </div>

        {/* ── Liste vide ───────────────────────────────────────────── */}
        {incidents.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '80px 20px', background: '#F9FAFB', borderRadius: 16, border: '2px dashed #D1D5DB' }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>📋</div>
            <h3 style={{ fontSize: 20, fontWeight: 600, color: '#374151', margin: '0 0 8px' }}>
              Aucun incident déclaré
            </h3>
            <p style={{ color: '#6B7280', fontSize: 14, maxWidth: 380, margin: '0 auto' }}>
              Vous n'avez encore déclaré aucun incident.
            </p>
            {!isAdmin && (
              <button style={{ ...S.btnPrimary, marginTop: 24 }} onClick={() => setShowModal(true)}>
                <Plus size={14}/> Déclarer mon premier incident
              </button>
            )}
          </div>
        ) : (

        /* ── Cards incidents ─────────────────────────────────────── */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingBottom: 48 }}>
            {filtered.map(inc => {
              const s   = STATUT_MAP[inc.statut] || STATUT_MAP.declare;
              const uid = inc._id || inc.id;

              return (
                <div
                  key={uid}
                  style={{ background: '#fff', border: '1px solid #E5E7EB', borderRadius: 12, padding: '18px 22px' }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 0 }}>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: 4,
                          padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
                          background: s.bg, color: s.color,
                        }}>
                          {s.icon} {s.label}
                        </span>
                        <span style={{ fontSize: 12, color: '#6B7280', fontWeight: 500, textTransform: 'capitalize' }}>
                          {inc.type}
                        </span>
                        <span style={{ fontSize: 11, color: '#9CA3AF' }}>#{String(uid).slice(-6)}</span>
                      </div>

                      <div style={{ fontWeight: 600, color: '#111827', marginBottom: 4, fontSize: 15 }}>
                        {inc.vehicule?.marque || '—'} {inc.vehicule?.modele}
                        {inc.vehicule?.immatriculation ? ` · ${inc.vehicule.immatriculation}` : ''}
                      </div>

                      <div style={{ fontSize: 13, color: '#4B5563', lineHeight: 1.5 }}>
                        {inc.description}
                      </div>

                      {inc.client && (
                        <div style={{ fontSize: 12, color: '#9CA3AF', marginTop: 6 }}>
                          Client : {inc.client.prenom} {inc.client.nom}
                        </div>
                      )}
                      {inc.coutReparation > 0 && (
                        <div style={{ fontSize: 13, color: '#2563EB', fontWeight: 600, marginTop: 4 }}>
                          Coût de réparation : {inc.coutReparation} TND
                        </div>
                      )}
                    </div>

                    <div style={{ fontSize: 12, color: '#9CA3AF', flexShrink: 0, whiteSpace: 'nowrap' }}>
                      {inc.dateIncident ? new Date(inc.dateIncident).toLocaleDateString('fr-FR') : '—'}
                    </div>
                  </div>

                  {isAdmin && inc.statut === 'declare' && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 14, paddingTop: 14, borderTop: '1px solid #F3F4F6', flexWrap: 'wrap' }}>
                      <ActionBtn color="#2563EB" bg="#EFF6FF" onClick={() => handleTraiter(inc, 'en_cours')}>
                        <Clock size={13}/> Mettre en cours
                      </ActionBtn>
                      <ActionBtn color="#059669" bg="#D1FAE5" onClick={() => handleTraiter(inc, 'resolu')}>
                        <Check size={13}/> Résoudre
                      </ActionBtn>
                      <ActionBtn color="#DC2626" bg="#FEE2E2" onClick={() => handleTraiter(inc, 'refuse')}>
                        <XCircle size={13}/> Rejeter
                      </ActionBtn>
                    </div>
                  )}

                  {isAdmin && inc.statut === 'en_cours' && (
                    <div style={{ display: 'flex', gap: 8, marginTop: 14, paddingTop: 14, borderTop: '1px solid #F3F4F6' }}>
                      <ActionBtn color="#059669" bg="#D1FAE5" onClick={() => handleTraiter(inc, 'resolu')}>
                        <Check size={13}/> Marquer comme résolu
                      </ActionBtn>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {showModal && (
        <DeclareModal
          reservations={reservations}
          onClose={() => setShowModal(false)}
          onDeclare={handleDeclare}
        />
      )}
    </div>
  );
}

// ── Bouton action réutilisable ────────────────────────────────────────────────
function ActionBtn({ color, bg, onClick, children }) {
  return (
    <button
      onClick={e => { e.stopPropagation(); onClick(); }}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5,
        padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 500,
        cursor: 'pointer', border: `1px solid ${color}33`,
        background: bg, color,
      }}
    >
      {children}
    </button>
  );
}
