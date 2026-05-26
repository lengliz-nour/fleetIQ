import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  MapPin, Calendar, ArrowRight, Car, User, DollarSign,
  Clock, CheckCircle, XCircle, TrendingUp, ChevronLeft,
  Navigation, RotateCcw
} from 'lucide-react';
import { LoadingSpinner } from '../components/common/UI';
import api from '../services/api';

/* ── helpers ── */
const fmtDate = (d) => {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return d; }
};
const fmtDateTime = (d) => {
  if (!d) return '—';
  try { return new Date(d).toLocaleString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }); }
  catch { return d; }
};
const STATUT_MAP = {
  terminee:  { label: 'Terminée',   color: '#10b981', bg: 'rgba(16,185,129,0.1)' },
  confirmee: { label: 'Confirmée',  color: '#6366f1', bg: 'rgba(99,102,241,0.1)' },
  en_cours:  { label: 'En cours',   color: '#3b82f6', bg: 'rgba(59,130,246,0.1)' },
  en_attente:{ label: 'En attente', color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' },
  annulee:   { label: 'Annulée',    color: '#ef4444', bg: 'rgba(239,68,68,0.1)'  },
};
const RAISON_MAP = {
  initial:      { label: 'Mise en service', color: '#6366f1' },
  livraison:    { label: 'Départ location', color: '#3b82f6' },
  restitution:  { label: 'Retour client',    color: '#10b981' },
  relocation:   { label: 'Relocation Smart',  color: '#f59e0b' },
};

/* ── StatMini ── */
function StatMini({ icon, label, value, color = 'var(--primary)' }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: 'var(--surface)', borderRadius: 10, border: '1px solid var(--border)' }}>
      <div style={{ width: 36, height: 36, borderRadius: 8, background: color + '18', display: 'flex', alignItems: 'center', justifyContent: 'center', color, flexShrink: 0 }}>{icon}</div>
      <div>
        <div style={{ fontWeight: 700, fontSize: 18, lineHeight: 1.1, color }}>{value}</div>
        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{label}</div>
      </div>
    </div>
  );
}

/* ── Timeline dot ── */
function TimelineDot({ raison }) {
  const r = RAISON_MAP[raison] || { color: '#94a3b8' };
  return (
    <div style={{ width: 32, height: 32, borderRadius: '50%', background: r.color + '18', border: `2px solid ${r.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, flexShrink: 0, zIndex: 1, position: 'relative' }}>
      {r.icon}
    </div>
  );
}

export default function VehicleHistorique() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState('timeline');

  useEffect(() => {
    api.get(`/vehicules/${id}/historique`)
      .then(res => setData(res.data?.data || null))
      .catch(err => setError(err.response?.data?.message || 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return (
    <div className="page-wrapper" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <LoadingSpinner text="Chargement de l'historique..." />
    </div>
  );

  if (error || !data) return (
    <div className="page-wrapper" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '60vh', gap: 12 }}>
      <XCircle size={40} style={{ color: '#ef4444' }} />
      <p style={{ color: 'var(--text-muted)' }}>{error || 'Véhicule introuvable'}</p>
      <button className="btn btn-outline" onClick={() => navigate('/admin')}><ChevronLeft size={14} /> Retour</button>
    </div>
  );

  const { vehicule, localisations, reservations, stats } = data;
  const villeActuelle = vehicule.villeActuelle || '—';

  return (
    <div className="page-wrapper">
      <div className="container" style={{ maxWidth: 900, paddingTop: 32, paddingBottom: 64 }}>

        {/* Back */}
        <button className="btn btn-outline btn-sm" onClick={() => navigate('/admin')} style={{ marginBottom: 20 }}>
          <ChevronLeft size={14} /> Retour au dashboard
        </button>

        {/* Header */}
        <div style={{ background: 'var(--surface)', borderRadius: 16, border: '1px solid var(--border)', padding: '24px 28px', marginBottom: 20, display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: 'var(--primary)18', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--primary)', flexShrink: 0 }}>
            <Car size={28} />
          </div>
          <div style={{ flex: 1, minWidth: 200 }}>
            <h1 style={{ fontFamily: 'var(--font-display)', fontSize: 22, fontWeight: 800, margin: 0 }}>
              {vehicule.marque} {vehicule.modele}
            </h1>
            <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>
              {vehicule.immatriculation}
            </div>
          </div>
          {/* Localisation actuelle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: 'var(--primary)0d', border: '1px solid var(--primary)33', borderRadius: 10, padding: '8px 14px' }}>
            <Navigation size={14} style={{ color: 'var(--primary)' }} />
            <div>
              <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Localisation actuelle</div>
              <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--primary)' }}>{villeActuelle}</div>
            </div>
          </div>
        </div>

        {/* Stats */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10, marginBottom: 20 }}>
          <StatMini icon={<Calendar size={16} />} label="Réservations" value={stats.totalReservations} color="#6366f1" />
          <StatMini icon={<ArrowRight size={16} />} label="One Way" value={stats.totalOneWay} color="#f59e0b" />
          <StatMini icon={<DollarSign size={16} />} label="Revenu total" value={stats.revenuTotal.toLocaleString() + ' TND'} color="#10b981" />
          <StatMini icon={<MapPin size={16} />} label="Villes visitées" value={stats.villesVisitees?.length || 0} color="var(--primary)" />
        </div>

        {/* Villes visitées */}
        {stats.villesVisitees?.length > 0 && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: '12px 16px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 12, color: 'var(--text-muted)', fontWeight: 600 }}>Parcours:</span>
            {stats.villesVisitees.map((v, i) => (
              <span key={i} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ background: 'var(--primary)18', color: 'var(--primary)', borderRadius: 6, padding: '2px 10px', fontSize: 12, fontWeight: 600 }}>{v}</span>
                {i < stats.villesVisitees.length - 1 && <ArrowRight size={11} style={{ color: 'var(--text-muted)' }} />}
              </span>
            ))}
          </div>
        )}

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 4, marginBottom: 16, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: 4 }}>
          {[['timeline', ' Timeline localisation'], ['reservations', ' Réservations']].map(([key, label]) => (
            <button key={key} onClick={() => setActiveTab(key)}
              style={{ flex: 1, padding: '8px 12px', border: 'none', borderRadius: 7, cursor: 'pointer', fontWeight: 600, fontSize: 13, transition: 'all .15s',
                background: activeTab === key ? 'var(--primary)' : 'transparent',
                color: activeTab === key ? 'white' : 'var(--text-muted)'
              }}>
              {label}
            </button>
          ))}
        </div>

        {/* ── TIMELINE ── */}
        {activeTab === 'timeline' && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: '24px 28px' }}>
            {localisations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                <MapPin size={32} style={{ opacity: 0.3, marginBottom: 8 }} />
                <p>Aucun historique de localisation</p>
                <p style={{ fontSize: 12, marginTop: 4 }}>Lancez <code>node scripts/migrate-ville-actuelle.js</code></p>
              </div>
            ) : (
              <div style={{ position: 'relative' }}>
                {/* Ligne verticale */}
                <div style={{ position: 'absolute', left: 15, top: 16, bottom: 16, width: 2, background: 'var(--border)', zIndex: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
                  {localisations.map((loc, i) => {
                    const r = RAISON_MAP[loc.raison] || RAISON_MAP.initial;
                    const isLast = i === localisations.length - 1;
                    return (
                      <div key={i} style={{ display: 'flex', gap: 16, alignItems: 'flex-start', paddingBottom: isLast ? 0 : 24 }}>
                        <TimelineDot raison={loc.raison} />
                        <div style={{ flex: 1, background: i === 0 ? r.color + '08' : 'transparent', border: i === 0 ? `1px solid ${r.color}22` : '1px solid transparent', borderRadius: 10, padding: '10px 14px', marginTop: 2 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 4 }}>
                            <div>
                              <div style={{ fontWeight: 700, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6 }}>
                                <MapPin size={13} style={{ color: r.color }} />
                                {loc.ville || '—'}
                                {i === 0 && <span style={{ fontSize: 10, background: r.color, color: 'white', borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}>ACTUELLE</span>}
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>{r.label}</div>
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-muted)', textAlign: 'right' }}>{fmtDateTime(loc.date)}</div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── RÉSERVATIONS ── */}
        {activeTab === 'reservations' && (
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, overflow: 'hidden' }}>
            {reservations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--text-muted)' }}>
                <Calendar size={32} style={{ opacity: 0.3, marginBottom: 8 }} />
                <p>Aucune réservation pour ce véhicule</p>
              </div>
            ) : (
              <div>
                {reservations.map((r, i) => {
                  const s = STATUT_MAP[r.statut] || { label: r.statut, color: '#94a3b8', bg: 'rgba(148,163,184,0.1)' };
                  const clientName = r.client ? `${r.client.prenom || ''} ${r.client.nom || ''}`.trim() : '—';
                  const depVille = r.agenceDepart?.ville || r.agenceDepart?.nom || '—';
                  const retVille = r.agenceRetour?.ville || r.agenceRetour?.nom || '—';
                  return (
                    <div key={r._id || i} style={{ padding: '16px 20px', borderBottom: i < reservations.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', gap: 14, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                      {/* Statut + client */}
                      <div style={{ flex: 1, minWidth: 160 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                          <span style={{ fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 6, background: s.bg, color: s.color }}>{s.label}</span>
                          {r.isOneWay && <span style={{ fontSize: 10, background: 'rgba(245,158,11,0.12)', color: '#92400e', borderRadius: 4, padding: '1px 6px', fontWeight: 600 }}>ONE WAY</span>}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600 }}>
                          <User size={12} style={{ color: 'var(--text-muted)' }} />
                          {clientName}
                        </div>
                      </div>
                      {/* Trajet */}
                      <div style={{ flex: 1, minWidth: 140 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Trajet</div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 13, fontWeight: 600 }}>
                          <MapPin size={11} style={{ color: 'var(--primary)' }} />
                          {depVille}
                          {r.isOneWay && <ArrowRight size={11} style={{ color: 'var(--text-muted)' }} />}
                          {r.isOneWay && <span style={{ color: '#f59e0b' }}>{retVille}</span>}
                        </div>
                      </div>
                      {/* Dates */}
                      <div style={{ flex: 1, minWidth: 130 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Période</div>
                        <div style={{ fontSize: 12 }}>
                          <div>{fmtDate(r.dateDeb)}</div>
                          <div style={{ color: 'var(--text-muted)' }}>→ {fmtDate(r.dateFin)}</div>
                        </div>
                      </div>
                      {/* Prix */}
                      <div style={{ textAlign: 'right', minWidth: 90 }}>
                        <div style={{ fontSize: 11, color: 'var(--text-muted)', marginBottom: 4 }}>Total</div>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{r.prixTotal?.toLocaleString() || '—'} TND</div>
                        {r.fraisOneWay > 0 && <div style={{ fontSize: 11, color: '#f59e0b' }}>dont {r.fraisOneWay} TND One Way</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
