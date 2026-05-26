import { useState, useEffect, useRef } from 'react';
import { MapPin, TrendingUp, TrendingDown, Minus, RefreshCw, Zap, Car, Navigation } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import { LoadingSpinner } from '../components/common/UI';
import './AgencesMap.css';

// ── Palette flux ──────────────────────────────────────────────────────────────
const FLUX = {
  surplus:   { label: 'Surplus',   color: '#10B981', bg: '#D1FAE5', icon: <TrendingUp  size={13}/> },
  equilibre: { label: 'Équilibré', color: '#F59E0B', bg: '#FEF3C7', icon: <Minus        size={13}/> },
  manque:    { label: 'Manque',    color: '#EF4444', bg: '#FEE2E2', icon: <TrendingDown size={13}/> },
};

export default function AgencesMap() {
  const [agences, setAgences]         = useState([]);
  const [selected, setSelected]       = useState(null);
  const [loading, setLoading]         = useState(true);
  const [filter, setFilter]           = useState('all');
  const [refreshing, setRefreshing]   = useState(false);
  const [error, setError]             = useState(null);
  const mapRef                        = useRef(null);
  const leafletMapRef                 = useRef(null);
  const markersRef                    = useRef({});

  // ── Charge les données ────────────────────────────────────────────────────
  const loadData = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    setError(null);
    try {
      const res = await api.get('/relocations/map');
      setAgences(res.data?.data ?? []);
    } catch {
      setError('Impossible de charger les données. Veuillez réessayer.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadData(); }, []);

  // ── Initialise Leaflet une seule fois ─────────────────────────────────────
  useEffect(() => {
    if (!mapRef.current || leafletMapRef.current) return;

    const L = window.L;
    if (!L) return;

    const map = L.map(mapRef.current, {
      center: [35.5, 10.0],
      zoom: 7,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    leafletMapRef.current = map;
  }, [mapRef.current]);

  // ── Met à jour les markers quand agences changent ─────────────────────────
  useEffect(() => {
    const L = window.L;
    const map = leafletMapRef.current;
    if (!L || !map || !agences.length) return;

    Object.values(markersRef.current).forEach(m => m.remove());
    markersRef.current = {};

    const FALLBACK_COORDS = {
      'Sousse': { lat: 35.8256, lng: 10.6369 },
      'Tataouine': { lat: 32.9297, lng: 10.4518 },
      'Bizerte': { lat: 37.2744, lng: 9.8739 },
      'Tunis': { lat: 36.8065, lng: 10.1815 },
      'Sfax': { lat: 34.7406, lng: 10.7603 },
      'Gabes': { lat: 33.8815, lng: 10.0982 },
      'Monastir': { lat: 35.7779, lng: 10.8261 },
      'Nabeul': { lat: 36.4561, lng: 10.7376 },
      'Djerba': { lat: 33.8075, lng: 10.8451 },
      'Ariana': { lat: 36.8625, lng: 10.1956 },
      'Ben Arous': { lat: 36.7531, lng: 10.2188 },
      'Kairouan': { lat: 35.6781, lng: 10.0963 },
      'Gafsa': { lat: 34.4250, lng: 8.7842 },
      'Mahdia': { lat: 35.5047, lng: 11.0622 },
    };

    agences.forEach(agence => {
      let { lat, lng } = agence.coordonnees || {};
      
      // Fallback si pas de coordonnées en base
      if (!lat || !lng) {
        const fallback = FALLBACK_COORDS[agence.ville?.trim()];
        if (fallback) {
          lat = fallback.lat;
          lng = fallback.lng;
        } else {
          return;
        }
      }

      // Enregistrement des coordonnées pour que le focus fonctionne correctement
      agence.coordonnees = { lat, lng };

      const flux = FLUX[agence.niveau] || FLUX.equilibre;

      const iconHtml = `
        <div style="
          width:36px;height:36px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);
          background:${flux.color};border:3px solid white;
          box-shadow:0 2px 8px rgba(0,0,0,0.25);display:flex;align-items:center;justify-content:center;
        ">
          <div style="transform:rotate(45deg);color:white;font-size:14px;font-weight:700;">
            ${agence.vehiculesDisponibles}
          </div>
        </div>`;

      const icon = L.divIcon({
        html: iconHtml,
        className: '',
        iconSize: [36, 36],
        iconAnchor: [18, 36],
        popupAnchor: [0, -38],
      });

      const marker = L.marker([lat, lng], { icon }).addTo(map);

      marker.bindPopup(`
        <div style="min-width:180px;font-family:sans-serif;">
          <div style="font-weight:700;font-size:14px;margin-bottom:4px;">${agence.nom}</div>
          <div style="color:#666;font-size:12px;margin-bottom:8px;">${agence.ville} · ${agence.adresse}</div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <span style="background:${flux.bg};color:${flux.color};padding:2px 8px;border-radius:12px;font-size:11px;font-weight:600;">
              ${flux.label}
            </span>
            <span style="background:#F3F4F6;color:#374151;padding:2px 8px;border-radius:12px;font-size:11px;">
              ${agence.vehiculesDisponibles} / ${agence.vehiculesTotal} dispo
            </span>
          </div>
        </div>
      `);

      marker.on('click', () => setSelected(agence));
      markersRef.current[agence._id] = marker;
    });
  }, [agences]);

  // ── Centrer la carte sur une agence ───────────────────────────────────────
  const focusAgence = (agence) => {
    setSelected(agence);
    const map = leafletMapRef.current;
    if (!map || !agence.coordonnees?.lat) return;
    map.flyTo([agence.coordonnees.lat, agence.coordonnees.lng], 13, { duration: 1.2 });
    markersRef.current[agence._id]?.openPopup();
  };

  // ── Filtrage ─────────────────────────────────────────────────────────────
  const agencesFiltrees = filter === 'all'
    ? agences
    : agences.filter(a => a.niveau === filter);

  const stats = {
    surplus:    agences.filter(a => a.niveau === 'surplus').length,
    equilibre:  agences.filter(a => a.niveau === 'equilibre').length,
    manque:     agences.filter(a => a.niveau === 'manque').length,
    totalDispo: agences.reduce((s, a) => s + (a.vehiculesDisponibles || 0), 0),
  };

  return (
    <div className="map-page page-wrapper">
      <div className="map-layout">

        {/* ── Sidebar gauche ─────────────────────────────────────────── */}
        <aside className="map-sidebar">

          {/* Header */}
          <div className="map-sidebar-header">
            <div>
              <h1 className="map-title"><MapPin size={18}/> Carte des agences</h1>
              <p className="map-subtitle">Flux en temps réel · AI Relocation</p>
            </div>
            <div style={{ display: 'flex', gap: '8px' }}>
              <Link to="/agences" className="map-refresh-btn" title="Voir la liste">
                <Car size={15} />
              </Link>
              <button
                className={'map-refresh-btn' + (refreshing ? ' spinning' : '')}
                onClick={() => loadData(true)}
                title="Actualiser"
              >
                <RefreshCw size={15}/>
              </button>
            </div>
          </div>

          {/* Erreur */}
          {error && (
            <div className="map-error">{error}</div>
          )}

          {/* Stats bar */}
          <div className="map-stats-bar">
            {[
              { label: 'Surplus',   val: stats.surplus,    color: '#10B981' },
              { label: 'Équil.',    val: stats.equilibre,  color: '#F59E0B' },
              { label: 'Manque',    val: stats.manque,     color: '#EF4444' },
              { label: 'Véhicules', val: stats.totalDispo, color: 'var(--primary)' },
            ].map(s => (
              <div key={s.label} className="map-stat">
                <div className="map-stat-val" style={{ color: s.color }}>{s.val}</div>
                <div className="map-stat-label">{s.label}</div>
              </div>
            ))}
          </div>

          {/* Filtres */}
          <div className="map-filters">
            {[
              { key: 'all',       label: 'Toutes' },
              { key: 'surplus',   label: 'Surplus' },
              { key: 'manque',    label: 'Manque' },
              { key: 'equilibre', label: 'Équilibrées' },
            ].map(f => (
              <button
                key={f.key}
                className={'map-filter-btn' + (filter === f.key ? ' active' : '')}
                onClick={() => setFilter(f.key)}
              >
                {f.label}
              </button>
            ))}
          </div>

          {/* Liste agences */}
          <div className="map-agences-list">
            {loading ? (
              <LoadingSpinner text="Chargement..." />
            ) : agencesFiltrees.length === 0 ? (
              <div className="map-empty">Aucune agence disponible.</div>
            ) : agencesFiltrees.map(agence => {
              const flux = FLUX[agence.niveau] || FLUX.equilibre;
              const isSelected = selected?._id === agence._id;
              return (
                <div
                  key={agence._id}
                  className={'map-agence-card' + (isSelected ? ' selected' : '')}
                  onClick={() => focusAgence(agence)}
                >
                  <div className="mac-top">
                    <div className="mac-info">
                      <div className="mac-nom">{agence.nom}</div>
                      <div className="mac-ville"><MapPin size={11}/> {agence.ville}</div>
                    </div>
                    <span className="mac-badge" style={{ background: flux.bg, color: flux.color }}>
                      {flux.icon} {flux.label}
                    </span>
                  </div>

                  <div className="mac-stats">
                    <div className="mac-stat-item">
                      <Car size={12}/>
                      <span>{agence.vehiculesDisponibles} / {agence.vehiculesTotal}</span>
                      <span className="mac-stat-sub">dispo</span>
                    </div>
                    <div className="mac-stat-item">
                      <Zap size={12}/>
                      <span>{agence.demandeEstimee}</span>
                      <span className="mac-stat-sub">demande</span>
                    </div>
                    <div className="mac-stat-item">
                      <Navigation size={12}/>
                      <span style={{ color: flux.color, fontWeight: 600 }}>
                        {agence.surplus > 0 ? '+' : ''}{agence.surplus}
                      </span>
                      <span className="mac-stat-sub">surplus</span>
                    </div>
                  </div>

                  <div className="mac-flux-bar">
                    <div
                      className="mac-flux-fill"
                      style={{
                        width: Math.min(100, (agence.vehiculesDisponibles / (agence.vehiculesTotal || 1)) * 100) + '%',
                        background: flux.color,
                      }}
                    />
                  </div>

                  {agence.niveau === 'manque' && (
                    <div className="mac-alert">
                      <Zap size={11}/> Relocation AI recommandée
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Légende */}
          <div className="map-legend">
            <div className="map-legend-title">Légende flux</div>
            {Object.entries(FLUX).map(([key, f]) => (
              <div key={key} className="map-legend-item">
                <span className="map-legend-dot" style={{ background: f.color }}/>
                <span>{f.label}</span>
              </div>
            ))}
            <div className="map-legend-note">
              Le chiffre sur le marqueur = véhicules disponibles
            </div>
          </div>
        </aside>

        {/* ── Carte ─────────────────────────────────────────────────── */}
        <div className="map-container">
          <div ref={mapRef} className="map-leaflet"/>

          {selected && (
            <div className="map-detail-panel">
              <div className="mdp-header">
                <div>
                  <div className="mdp-nom">{selected.nom}</div>
                  <div className="mdp-ville"><MapPin size={12}/> {selected.ville} · {selected.adresse}</div>
                </div>
                <button className="mdp-close" onClick={() => setSelected(null)}>✕</button>
              </div>
              <div className="mdp-body">
                <div className="mdp-flux" style={{
                  background: FLUX[selected.niveau]?.bg,
                  color: FLUX[selected.niveau]?.color,
                }}>
                  {FLUX[selected.niveau]?.icon}
                  {FLUX[selected.niveau]?.label}
                </div>
                <div className="mdp-grid">
                  <div className="mdp-cell">
                    <div className="mdp-cell-val">{selected.vehiculesDisponibles}</div>
                    <div className="mdp-cell-label">Disponibles</div>
                  </div>
                  <div className="mdp-cell">
                    <div className="mdp-cell-val">{selected.vehiculesTotal}</div>
                    <div className="mdp-cell-label">Total</div>
                  </div>
                  <div className="mdp-cell">
                    <div className="mdp-cell-val">{selected.demandeEstimee}</div>
                    <div className="mdp-cell-label">Demande</div>
                  </div>
                  <div className="mdp-cell">
                    <div
                      className="mdp-cell-val"
                      style={{ color: FLUX[selected.niveau]?.color }}
                    >
                      {selected.surplus > 0 ? '+' : ''}{selected.surplus}
                    </div>
                    <div className="mdp-cell-label">Surplus</div>
                  </div>
                </div>
                {selected.niveau === 'manque' && (
                  <div className="mdp-action">
                    <Zap size={14}/>
                    L'AI a détecté un manque — une relocation sera proposée automatiquement.
                  </div>
                )}
                {selected.niveau === 'surplus' && (
                  <div className="mdp-action surplus">
                    <TrendingUp size={14}/>
                    Surplus détecté — ces véhicules peuvent être relocalisés vers les agences en manque.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
