/**
 * FleetIQ - Page des Agences
 * 
 * Fonctionnalités :
 * - Affichage des agences selon le rôle (superadmin, admin, client)
 * - Recherche d'agences par nom/ville/adresse
 * - Visualisation détaillée des véhicules par agence (VERSION AGRANDIE)
 * - Gestion des permissions : superadmin voit tout, admin voit son agence, client voit tout
 */

import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPin, Phone, Building2, Search, X, ChevronRight, Fuel, Settings, Users, Crown, Shield, Eye } from 'lucide-react';
import { agenceService } from '../services/agenceService';
import api from '../services/api';

import { useAuth } from '../context/AuthContext';
import { LoadingSpinner, EmptyState } from '../components/common/UI';
import './Agences.css'; // Import des styles séparés

// ==================== CONFIGURATION & CONSTANTES ====================

/**
 * Mapping des statuts de véhicules avec leurs styles associés
 */
const STATUS = {
  disponible: {
    label: 'Disponible',
    color: '#10b981',
    bg: 'rgba(16,185,129,0.12)'
  },
  en_maintenance: {
    label: 'Maintenance',
    color: '#f59e0b',
    bg: 'rgba(245,158,11,0.12)'
  },
  reserve: {
    label: 'Réservé',
    color: '#0047cc',
    bg: 'rgba(0,71,204,0.12)'
  },
  hors_service: {
    label: 'Hors service',
    color: '#ef4444',
    bg: 'rgba(239,68,68,0.12)'
  },
};

/**
 * Mapping des catégories de véhicules avec leurs couleurs distinctives
 */
const CAT_COLOR = {
  luxe: '#8b5cf6',
  SUV: '#0047cc',
  compacte: '#10b981',
  economique: '#f59e0b',
  utilitaire: '#64748b',
};

// ==================== COMPOSANTS ====================

/**
 * Carte véhicule agrandie
 */
function VehicleCard({ v }) {
  const navigate = useNavigate();
  const st = STATUS[v.statut] || STATUS.disponible;
  const cc = CAT_COLOR[v.categorie] || '#64748b';

  return (
    <div
      className="vehicle-card"
      onClick={() => {
        const vid = v._id || v.id;
        if (vid) navigate(`/vehicles/${vid}`);
      }}
    >
      {/* Image agrandie */}
      <div className="vehicle-card-image-wrap">
        <img
          src={v.image || 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=400&q=70'}
          alt={`${v.marque} ${v.modele}`}
          onError={e => {
            e.target.src = 'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=400&q=70';
          }}
        />
        <span
          className="vehicle-card-category"
          style={{ background: cc + '22', color: cc }}
        >
          {v.categorie}
        </span>
      </div>

      {/* Corps agrandi */}
      <div className="vehicle-card-body">
        <div className="vehicle-card-title">
          {v.marque} <span>{v.modele}</span>
        </div>

        <div className="vehicle-card-subtitle">
          {v.annee} · {v.immatriculation || '—'}
        </div>

        {/* Caractéristiques techniques */}
        <div className="vehicle-card-features">
          {[
            [<Fuel size={12} key="fuel" />, v.carburant],
            [<Settings size={12} key="settings" />, v.transmission],
            [<Users size={12} key="users" />, `${v.nombrePlaces || 5}p`],
          ].map(([icon, val], i) => (
            <span key={i} className="vehicle-card-feature">
              {icon} {val}
            </span>
          ))}
        </div>

        {/* Prix et statut */}
        <div className="vehicle-card-price-wrap">
          <span className="vehicle-card-price">
            {v.tarifJour} <small>DT/j</small>
          </span>
          <span
            className="vehicle-card-status"
            style={{ background: st.bg, color: st.color }}
          >
            {st.label}
          </span>
        </div>
      </div>
    </div>
  );
}

/**
 * Panneau latéral/modal affichant tous les véhicules d'une agence
 * VERSION AGRANDIE - Plus de véhicules visibles par page avec pagination
 */
function AgencyPanel({ agence, onClose }) {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [itemsPerPage, setItemsPerPage] = useState(12);
  const [currentPage, setCurrentPage] = useState(1);

  // Chargement des véhicules de l'agence
  useEffect(() => {
    setLoading(true);
    const id = agence._id || agence.id;

    api.get(`/agences/${id}/vehicules`)
      .then(res => {
        const json = res.data;
        const data = Array.isArray(json) ? json : Array.isArray(json.data) ? json.data : [];
        setVehicles(data);
      })
      .catch(() => {
        setVehicles([]);
      })
      .finally(() => setLoading(false));
  }, [agence]);

  // Onglets de filtrage
  const TABS = ['all', 'disponible', 'reserve', 'en_maintenance', 'hors_service'];

  // Filtrage des véhicules
  const displayed = filter === 'all'
    ? vehicles
    : vehicles.filter(v => v.statut === filter);

  // Compteurs pour les onglets
  const counts = {
    all: vehicles.length,
    disponible: vehicles.filter(v => v.statut === 'disponible').length,
    reserve: vehicles.filter(v => v.statut === 'reserve').length,
    en_maintenance: vehicles.filter(v => v.statut === 'en_maintenance').length,
    hors_service: vehicles.filter(v => v.statut === 'hors_service').length,
  };

  // Pagination
  const totalPages = Math.ceil(displayed.length / itemsPerPage);
  const paginatedVehicles = displayed.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Reset page when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filter]);

  return (
    <div
      className="agency-panel-overlay"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="agency-panel">
        {/* En-tête */}
        <div className="agency-panel-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div className="agency-panel-icon">
              <Building2 size={20} />
            </div>
            <div>
              <h2 className="agency-panel-title">
                {agence.nom}
              </h2>
              <p className="agency-panel-subtitle">
                <MapPin size={11} /> {agence.ville}{agence.adresse ? ` — ${agence.adresse}` : ''}
              </p>
            </div>
          </div>
          <button className="agency-panel-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {/* Onglets de filtrage */}
        <div className="agency-panel-tabs">
          {TABS.map(s => {
            const active = filter === s;
            return (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`agency-panel-tab ${active ? 'active' : ''}`}
              >
                {s === 'all' ? 'Tous' : STATUS[s]?.label || s}
                <span className="agency-panel-tab-count">
                  {counts[s]}
                </span>
              </button>
            );
          })}
        </div>

        {/* Grille des véhicules avec pagination */}
        <div className="agency-panel-content">
          {loading ? (
            <LoadingSpinner text="Chargement des véhicules..." />
          ) : paginatedVehicles.length === 0 ? (
            <EmptyState title="Aucun véhicule" description="Aucun véhicule dans cette catégorie" />
          ) : (
            <>
              {/* Grille agrandie */}
              <div className="agency-panel-grid">
                {paginatedVehicles.map(v => <VehicleCard key={v._id || v.id} v={v} />)}
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="agency-panel-pagination">
                  <button
                    onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                    disabled={currentPage === 1}
                    className="agency-panel-page-btn"
                  >
                    ← Précédent
                  </button>

                  <span className="agency-panel-page-text">
                    Page {currentPage} / {totalPages}
                  </span>

                  <button
                    onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                    disabled={currentPage === totalPages}
                    className="agency-panel-page-btn"
                  >
                    Suivant →
                  </button>

                  {/* Sélecteur d'éléments par page */}
                  <div className="agency-panel-select-wrap">
                    <span>Afficher :</span>
                    <select
                      value={itemsPerPage}
                      onChange={(e) => {
                        setItemsPerPage(Number(e.target.value));
                        setCurrentPage(1);
                      }}
                      className="agency-panel-select"
                    >
                      <option value={12}>12</option>
                      <option value={24}>24</option>
                      <option value={48}>48</option>
                      <option value={96}>96</option>
                    </select>
                  </div>
                </div>
              )}

              {/* Information sur le nombre total de véhicules */}
              <div className="agency-panel-total">
                {displayed.length} véhicule(s) au total
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ==================== COMPOSANT PRINCIPAL ====================

/**
 * Page principale des agences FleetIQ
 */
export default function Agences() {
  const { user } = useAuth();
  const [agences, setAgences] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null);

  // Détermination des rôles utilisateur
  const isSuperAdmin = user?.role === 'superadmin';
  const isAdmin = user?.role === 'admin';

  // Chargement initial des agences
  useEffect(() => {
    agenceService.getAll()
      .then(data => {
        setAgences(data);
        setLoading(false);

        // Pour les admins : ouverture automatique de leur agence
        if (isAdmin && user?.agence) {
          const myId = typeof user.agence === 'object' ? user.agence._id : user.agence;
          const mine = data.find(a => (a._id || a.id) === myId);
          if (mine) setSelected(mine);
        }
      })
      .catch(() => setLoading(false));
  }, [isAdmin, user]);

  // Filtrage des agences selon les permissions
  const visible = agences.filter(a => {
    if (isSuperAdmin) return true;
    if (isAdmin && user?.agence) {
      const myId = typeof user.agence === 'object' ? user.agence._id : user.agence;
      return (a._id || a.id) === myId;
    }
    return true;
  });

  // Filtrage par recherche
  const filtered = visible.filter(a =>
    `${a.nom} ${a.ville} ${a.adresse || ''}`.toLowerCase().includes(search.toLowerCase())
  );

  // Configuration des badges de rôle
  const ROLE_PILL = {
    superadmin: {
      bg: 'rgba(139,92,246,0.1)',
      color: '#7c3aed',
      border: 'rgba(139,92,246,0.25)',
      icon: <Crown size={13} />,
      label: 'Super Admin — vue globale'
    },
    admin: {
      bg: 'rgba(0,71,204,0.08)',
      color: '#0047cc',
      border: 'rgba(0,71,204,0.2)',
      icon: <Shield size={13} />,
      label: 'Admin — votre agence'
    },
    client: {
      bg: 'rgba(16,185,129,0.08)',
      color: '#059669',
      border: 'rgba(16,185,129,0.2)',
      icon: <Eye size={13} />,
      label: 'Vue publique'
    },
  };

  const roleKey = isSuperAdmin ? 'superadmin' : isAdmin ? 'admin' : 'client';
  const pill = ROLE_PILL[roleKey];

  return (
    <div className="page-wrapper">
      <div className="container">

        {/* En-tête de la page */}
        <div className="agences-header">
          <div>
            <div className="section-eyebrow">Réseau</div>
            <h1 className="section-title">
              {isSuperAdmin ? 'Toutes les agences' : isAdmin ? 'Mon agence' : 'Nos agences'}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 14, marginTop: 6 }}>
              Cliquez sur une agence pour voir sa flotte de véhicules
            </p>
          </div>

          {/* Badge de rôle utilisateur et boutons d'action */}
          <div className="agences-header-actions">
            <Link
              to="/agences/map"
              className="btn btn-outline btn-sm"
              style={{ height: 38, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <MapPin size={14} /> Voir sur la carte
            </Link>

            {user && (
              <div
                className="agences-role-pill"
                style={{
                  border: `1px solid ${pill.border}`,
                  background: pill.bg,
                  color: pill.color,
                }}
              >
                {pill.icon} {pill.label}
              </div>
            )}
          </div>
        </div>

        {/* Barre de recherche (cachée pour les admins) */}
        {!isAdmin && (
          <div className="vehicles-toolbar" style={{ marginBottom: 24 }}>
            <div className="search-input-wrap">
              <Search size={15} className="search-icon" />
              <input
                className="form-input search-input"
                placeholder="Rechercher ville, nom..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
        )}

        {/* Grille des cartes d'agences */}
        {loading ? (
          <LoadingSpinner text="Chargement des agences..." />
        ) : filtered.length === 0 ? (
          <EmptyState title="Aucune agence" description="Essayez un autre terme" />
        ) : (
          <div className="agences-grid">
            {filtered.map(a => {
              const id = a._id || a.id;
              const isActive = selected && (selected._id || selected.id) === id;

              return (
                <div
                  key={id}
                  onClick={() => setSelected(isActive ? null : a)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => e.key === 'Enter' && setSelected(isActive ? null : a)}
                  className={`agence-card ${isActive ? 'active' : ''}`}
                >
                  {/* Icône et nom de l'agence */}
                  <div className="agence-card-header">
                    <div className="agence-card-icon">
                      <Building2 size={20} />
                    </div>
                    <div>
                      <div className="agence-card-title">{a.nom}</div>
                      <span className="agence-card-active-badge">
                        Active
                      </span>
                    </div>
                  </div>

                  {/* Détails de l'agence */}
                  <div className="agence-card-details">
                    <div className="agence-card-detail-line">
                      <MapPin size={13} className="agence-card-detail-icon" style={{ marginTop: 1 }} />
                      <span>{a.adresse || a.ville}</span>
                    </div>
                    {a.telephone && (
                      <div className="agence-card-detail-line">
                        <Phone size={13} className="agence-card-detail-icon" /> {a.telephone}
                      </div>
                    )}
                  </div>

                  {/* Appel à l'action */}
                  <div className="agence-card-action">
                    <span style={{ flex: 1 }}>Voir les véhicules</span>
                    <ChevronRight size={15} className="agence-card-action-icon" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Panneau latéral de l'agence sélectionnée */}
      {selected && <AgencyPanel agence={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}