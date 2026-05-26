import { useState, useEffect, useCallback } from 'react';
import {
  Sparkles, Search, MapPin, Calendar, Users, Briefcase, Car,
  ChevronLeft, ChevronRight, AlertCircle, Zap, Award, TrendingUp,
  DollarSign, Star, Filter
} from 'lucide-react';
import { aiService } from '../services/aiService';
import { villeService } from '../services/villeService';
import VehicleCard from '../components/common/VehicleCard';
import { useAuth } from '../context/AuthContext';
import {
  ALL_CATEGORIES_VALUE,
  CATEGORY_OPTIONS,
  VALID_CATEGORY_VALUES,
  normalizeCategoryForApi,
} from '../utils/recommendationFilters';
import './AIRecommendations.css';

// ── Badge Component ──
function Badge({ label, variant = 'default' }) {
  const colors = {
    'Fleet Optimized': 'badge-green',
    'Best Budget': 'badge-blue',
    'Recommended For You': 'badge-purple',
    'High Demand': 'badge-orange',
    default: 'badge-default',
  };
  return (
    <span className={`ai-rec-badge ${colors[label] || colors.default}`}>
      {label === 'Fleet Optimized' && <Zap size={11} />}
      {label === 'Best Budget' && <DollarSign size={11} />}
      {label === 'Recommended For You' && <Star size={11} />}
      {label === 'High Demand' && <TrendingUp size={11} />}
      {label}
    </span>
  );
}

// ── Score Bar ──
function ScoreBar({ scorePct }) {
  const color =
    scorePct >= 80 ? '#10B981' :
    scorePct >= 60 ? '#3B82F6' :
    scorePct >= 40 ? '#F59E0B' : '#EF4444';
  return (
    <div className="ai-rec-scorebar">
      <div className="ai-rec-scorebar-track">
        <div
          className="ai-rec-scorebar-fill"
          style={{ width: `${scorePct}%`, backgroundColor: color }}
        />
      </div>
      <span className="ai-rec-scorebar-label" style={{ color }}>
        {scorePct}%
      </span>
    </div>
  );
}

// ── Skeleton Card ──
function SkeletonCard() {
  return (
    <div className="ai-rec-skeleton">
      <div className="ai-rec-skeleton-img" />
      <div className="ai-rec-skeleton-lines">
        <div className="ai-rec-skeleton-line w70" />
        <div className="ai-rec-skeleton-line w50" />
        <div className="ai-rec-skeleton-line w30" />
      </div>
    </div>
  );
}

export default function AIRecommendations() {
  const { user } = useAuth();
  const [villes, setVilles] = useState([]);
  const [filters, setFilters] = useState({
    ville: '',
    budget: '',
    dateDebut: '',
    dateFin: '',
    passagers: '1',
    typeVoyage: '',
    categorie: ALL_CATEGORIES_VALUE,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [personalized, setPersonalized] = useState(false);
  const [userCoords, setUserCoords] = useState(null);

  // Demander la localisation de l'utilisateur au montage
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserCoords({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
          });
        },
        (err) => {
        }
      );
    }
  }, []);

  // Charger les villes au montage
  useEffect(() => {
    villeService.getAll()
      .then((data) => {
        const villeList = Array.isArray(data) ? data : data?.data || [];
        setVilles(villeList);
      })
      .catch(() => setVilles([]));
  }, []);

  // Dates par défaut
  useEffect(() => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const endDate = new Date(tomorrow);
    endDate.setDate(endDate.getDate() + 3);
    setFilters((f) => ({
      ...f,
      dateDebut: f.dateDebut || tomorrow.toISOString().split('T')[0],
      dateFin: f.dateFin || endDate.toISOString().split('T')[0],
    }));
  }, []);

  const updateFilter = useCallback((key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }, []);

  const validateFilters = useCallback((isPersonalized = false) => {
    if (filters.categorie && filters.categorie !== ALL_CATEGORIES_VALUE && !VALID_CATEGORY_VALUES.includes(filters.categorie)) {
      return 'Catégorie invalide';
    }

    if (filters.passagers && Number(filters.passagers) < 1) {
      return 'Le nombre de passagers doit être supérieur ou égal à 1';
    }

    if (!isPersonalized && (!filters.ville || !filters.budget || !filters.dateDebut || !filters.dateFin)) {
      const missing = [];
      if (!filters.ville) missing.push('ville');
      if (!filters.budget) missing.push('budget');
      if (!filters.dateDebut) missing.push('date debut');
      if (!filters.dateFin) missing.push('date fin');
      return `Veuillez remplir : ${missing.join(', ')}`;
    }

    if (filters.dateDebut && filters.dateFin && new Date(filters.dateFin) <= new Date(filters.dateDebut)) {
      return 'La date fin doit etre apres la date debut';
    }

    return null;
  }, [filters]);

  // Recherche
  const fetchRecommendations = useCallback(async (currentPage = 1, isPersonalized = false) => {
    const validationError = validateFilters(isPersonalized);
    if (validationError) {
      setError(validationError);
      return;
    }
    const categorieForApi = normalizeCategoryForApi(filters.categorie);

    setLoading(true);
    setError(null);
    try {
      let res;
      let data;
      if (isPersonalized && user) {
        res = await aiService.getPersonalizedRecommendations({
          page: currentPage,
          ville: filters.ville || undefined,
          dateDebut: filters.dateDebut,
          dateFin: filters.dateFin,
          budget: filters.budget || undefined,
          passagers: filters.passagers || undefined,
          categorie: categorieForApi,
          userLat: userCoords?.lat,
          userLng: userCoords?.lng,
        });
      } else {
        res = await aiService.getRecommendations(
          {
            ville: filters.ville,
            budget: Number(filters.budget),
            dateDebut: filters.dateDebut,
            dateFin: filters.dateFin,
            passagers: Number(filters.passagers) || 1,
            typeVoyage: filters.typeVoyage || undefined,
            // "Toutes" reste une option d'interface: undefined signifie aucun filtre categorie.
            categorie: categorieForApi,
            userLat: userCoords?.lat,
            userLng: userCoords?.lng,
          },
          currentPage
        );
      }
      data = res;
      setResult(data);
      setPersonalized(isPersonalized);
    } catch (err) {
      // L'intercepteur axios rejette avec l'objet data directement, pas un Error
      const msg = err?.message
        || err?.errors?.join(', ')
        || (typeof err === 'string' ? err : 'Erreur lors de la recherche');
      setError(msg);
      setResult(null);
    } finally {
      setLoading(false);
    }
  }, [filters, user, validateFilters, userCoords]);

  const handleSearch = (e) => {
    e?.preventDefault();
    setPage(1);
    fetchRecommendations(1, false);
  };

  const handlePersonalized = () => {
    setPage(1);
    fetchRecommendations(1, true);
  };

  const handlePageChange = (newPage) => {
    setPage(newPage);
    fetchRecommendations(newPage, personalized);
    window.scrollTo({ top: 400, behavior: 'smooth' });
  };

  const vehicles = result?.data?.vehicles || [];
  const totalPages = result?.meta?.pagination?.totalPages || 1;
  const total = result?.data?.total || 0;
  const meta = result?.meta || {};

  const paginationButtons = (() => {
    const maxButtons = Math.min(totalPages, 7);
    const halfWindow = Math.floor(maxButtons / 2);
    const startPage = Math.max(1, Math.min(page - halfWindow, totalPages - maxButtons + 1));
    return Array.from({ length: maxButtons }, (_, i) => startPage + i);
  })();

  return (
    <div className="ai-rec-page page-wrapper">
      <style>{`
        .badge-etat { display:inline-block; padding:4px 10px; border-radius:20px;
                     font-size:11px; font-weight:600; margin-right:6px; }
        .badge-success { background:#28a745; color:white; }
        .badge-info    { background:#17a2b8; color:white; }
        .badge-primary { background:#007bff; color:white; }
        .badge-warning { background:#ffc107; color:#333; }
      `}</style>
      <div className="container">

        {/* ── Hero ── */}
        <div className="ai-rec-hero">
          <div className="ai-rec-hero-badge">
            <Sparkles size={14} /> Intelligence Artificielle
          </div>
          <h1>Recommandations IA</h1>
          <p>
            Notre moteur de recommandation analyse la disponibilité, le budget,
            la localisation et l'équilibre de la flotte pour vous proposer
            les véhicules les plus adaptés.
          </p>
        </div>

        {/* ── Formulaire Filtres ── */}
        <form className="ai-rec-filters" onSubmit={handleSearch}>
          <div className="ai-rec-filters-grid">
            <div className="ai-rec-field">
              <label><MapPin size={14} /> Ville</label>
              <select
                value={filters.ville}
                onChange={(e) => updateFilter('ville', e.target.value)}
              >
                <option value="">Sélectionner une ville</option>
                {villes.map((v) => {
                  const nom = typeof v === 'string' ? v : v.nom || v.name || v.ville;
                  return <option key={nom} value={nom}>{nom}</option>;
                })}
              </select>
            </div>

            <div className="ai-rec-field">
              <label><Calendar size={14} /> Date début</label>
              <input
                type="date"
                value={filters.dateDebut}
                onChange={(e) => updateFilter('dateDebut', e.target.value)}
              />
            </div>

            <div className="ai-rec-field">
              <label><Calendar size={14} /> Date fin</label>
              <input
                type="date"
                value={filters.dateFin}
                onChange={(e) => updateFilter('dateFin', e.target.value)}
              />
            </div>

            <div className="ai-rec-field">
              <label><DollarSign size={14} /> Budget (TND/jour)</label>
              <input
                type="number"
                min="1"
                placeholder="Ex: 150"
                value={filters.budget}
                onChange={(e) => updateFilter('budget', e.target.value)}
              />
            </div>

            <div className="ai-rec-field">
              <label><Users size={14} /> Passagers</label>
              <input
                type="number"
                min="1"
                max="12"
                value={filters.passagers}
                onChange={(e) => updateFilter('passagers', e.target.value)}
              />
            </div>

            <div className="ai-rec-field">
              <label><Briefcase size={14} /> Type voyage</label>
              <select
                value={filters.typeVoyage}
                onChange={(e) => updateFilter('typeVoyage', e.target.value)}
              >
                <option value="">Tous</option>
                <option value="tourisme">Tourisme</option>
                <option value="business">Business</option>
                <option value="famille">Famille</option>
                <option value="weekend">Weekend</option>
              </select>
            </div>

            <div className="ai-rec-field">
              <label><Car size={14} /> Catégorie</label>
              <select
                value={filters.categorie}
                onChange={(e) => updateFilter('categorie', e.target.value)}
              >
                {CATEGORY_OPTIONS.map((category) => (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="ai-rec-filters-actions">
            <button type="submit" className="ai-rec-btn-primary" disabled={loading}>
              <Search size={16} /> Rechercher
            </button>
            {user && (
              <button
                type="button"
                className="ai-rec-btn-personalized"
                onClick={handlePersonalized}
                disabled={loading}
              >
                <Sparkles size={16} /> Personnalisé pour moi
              </button>
            )}
          </div>
        </form>

        {/* ── Meta info ── */}
        {meta.note && (
          <div className="ai-rec-meta-note">
            <AlertCircle size={14} /> {meta.note}
          </div>
        )}

        {user && meta.userPrefs && meta.userPrefs.hasHistory && (
          <div className="ai-rec-meta-prefs">
            <Award size={14} />
            Basé sur vos préférences : catégorie <strong>{meta.userPrefs.preferredCategory}</strong>
            {meta.userPrefs.avgBudget && <>, budget moyen <strong>{meta.userPrefs.avgBudget} TND</strong></>}
          </div>
        )}

        {user && meta.userPrefs && !meta.userPrefs.hasHistory && (
          <div className="ai-rec-meta-note">
            <AlertCircle size={14} />
            Nouveau client détecté — recommandations basées sur votre recherche actuelle et le comportement global.
          </div>
        )}

        {/* ── Loading ── */}
        {loading && (
          <div className="ai-rec-loading">
            {[...Array(6)].map((_, i) => <SkeletonCard key={i} />)}
          </div>
        )}

        {/* ── Error ── */}
        {error && (
          <div className="ai-rec-error">
            <AlertCircle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* ── Résultats ── */}
        {!loading && !error && result && (
          <>
            <div className="ai-rec-results-header">
              <h2>
                <Filter size={18} />
                {total} véhicule{total !== 1 ? 's' : ''} recommandé{total !== 1 ? 's' : ''}
              </h2>
              {meta.surplusAgencies > 0 && (
                <span className="ai-rec-surplus-hint">
                  <Zap size={13} /> {meta.surplusAgencies} agence{meta.surplusAgencies > 1 ? 's' : ''} avec bonus fleet
                </span>
              )}
            </div>

            {vehicles.length === 0 ? (
              <div className="ai-rec-empty">
                <Car size={48} />
                <h3>Aucun véhicule trouvé</h3>
                <p>Essayez d'ajuster vos filtres (budget, ville, dates) pour obtenir des résultats.</p>
              </div>
            ) : (
              <>
                <div className="ai-rec-grid">
                  {vehicles.map((v) => (
                    <div key={v._id} className="ai-rec-card-wrapper">
                      {/* Badges */}
                      {v.badges && v.badges.length > 0 && (
                        <div className="ai-rec-badges">
                          {v.badges.map((b) => <Badge key={b} label={b} />)}
                        </div>
                      )}

                      {/* Score */}
                      <ScoreBar scorePct={v.scorePct} />

                      {v.État && (
                        <span className={`badge-etat ${
                          v.État === 'Excellent' ? 'badge-success' :
                          v.État === 'Très bon'  ? 'badge-info'    :
                          v.État === 'Bon'       ? 'badge-primary'  :
                                                         'badge-warning'
                        }`}>
                          {v.État}
                        </span>
                      )}

                      {/* Vehicle Card existant */}
                      <VehicleCard vehicle={v} />

                      {/* Raisons */}
                      {v.reasons && v.reasons.length > 0 && (
                        <div className="ai-rec-reasons">
                          {v.reasons.map((r, i) => (
                            <span key={i} className="ai-rec-reason">✓ {r}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {/* Pagination */}
                {totalPages > 1 && (
                  <div className="ai-rec-pagination">
                    <button
                      onClick={() => handlePageChange(page - 1)}
                      disabled={page <= 1}
                      className="ai-rec-page-btn"
                    >
                      <ChevronLeft size={16} />
                    </button>
                    {paginationButtons.map((p) => (
                      <button
                        key={p}
                        onClick={() => handlePageChange(p)}
                        className={`ai-rec-page-btn ${page === p ? 'active' : ''}`}
                      >
                        {p}
                      </button>
                    ))}
                    <button
                      onClick={() => handlePageChange(page + 1)}
                      disabled={page >= totalPages}
                      className="ai-rec-page-btn"
                    >
                      <ChevronRight size={16} />
                    </button>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* ── État initial ── */}
        {!loading && !error && !result && (
          <div className="ai-rec-empty initial">
            <Sparkles size={48} />
            <h3>Trouvez votre véhicule idéal</h3>
            <p>Remplissez les filtres ci-dessus et cliquez sur "Rechercher" pour obtenir des recommandations personnalisées.</p>
          </div>
        )}
      </div>
    </div>
  );
}