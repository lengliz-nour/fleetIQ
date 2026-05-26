import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { vehicleService } from '../services/vehicleService';
import { villeService } from '../services/villeService';
import VehicleCard from '../components/common/VehicleCard';
import Pagination from '../components/common/Pagination';
import { LoadingSpinner, EmptyState, PageHeader } from '../components/common/UI';
import './Vehicles.css';

// Liste des catégories de véhicules disponibles
const CATEGORIES = [
  { label: 'Économique', value: 'economique' },
  { label: 'Compacte', value: 'compacte' },
  { label: 'Berline', value: 'berline' },
  { label: 'SUV', value: 'SUV' },
  { label: 'Luxe', value: 'luxe' },
  { label: 'Utilitaire', value: 'utilitaire' }
];
const TRANSMISSIONS = ['Automatique', 'Manuelle'];

export default function Vehicles() {
  const [vehicles, setVehicles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const [showFilters, setShowFilters] = useState(false);
  const [villes, setVilles] = useState([]);

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [totalPhysicalCount, setTotalPhysicalCount] = useState(0);
  const ITEMS_PER_PAGE = 24;

  // État des filtres avec valeurs initiales depuis les paramètres d'URL
  const [filters, setFilters] = useState({
    search: searchParams.get('search') || '',
    categorie: searchParams.get('categorie') || '',
    ville: searchParams.get('ville') || '',
    minPrice: '',
    maxPrice: '',
    places: searchParams.get('places') || '',
    transmission: '',
    statut: '',
  });

  // Recharger les véhicules quand les filtres ou la page courante changent
  useEffect(() => {
    chargerVehicules();
  }, [filters, currentPage]);

  // Charger la liste des villes au montage du composant
  useEffect(() => {
    villeService.getAll()
      .then(v => setVilles(v))
      .catch(() => { });
  }, []);

  // Fonction pour charger les véhicules depuis l'API
  const chargerVehicules = async () => {
    setLoading(true);
    try {
      const response = await vehicleService.getPaginated({
        ...filters,
        page: currentPage,
        limit: ITEMS_PER_PAGE
      });
      setVehicles(response.data || []);
      setTotalPages(response.pagination?.totalPages || 1);
      setTotalCount(response.pagination?.totalCount || 0);
      setTotalPhysicalCount(response.pagination?.totalPhysical || 0);
    } catch {
      setVehicles([]);
      setTotalPages(1);
      setTotalCount(0);
      setTotalPhysicalCount(0);
    } finally {
      setLoading(false);
    }
  };

  // Met à jour un filtre spécifique et synchronise les paramètres d'URL
  const definirFiltre = (cle, valeur) => {
    setFilters(f => ({ ...f, [cle]: valeur }));
    setCurrentPage(1); // Reset pagination
    if (cle === 'categorie') {
      setSearchParams(valeur ? { categorie: valeur } : {});
    }
  };

  // Réinitialise tous les filtres
  const reinitialiserFiltres = () => {
    setFilters({
      search: '',
      categorie: '',
      ville: '',
      minPrice: '',
      maxPrice: '',
      places: '',
      transmission: '',
      statut: ''
    });
    setCurrentPage(1);
    setSearchParams({});
  };

  // Compte le nombre de filtres actifs (hors statut par défaut)
  const nombreFiltresActifs = [
    filters.search,
    filters.categorie,
    filters.ville,
    filters.minPrice,
    filters.maxPrice,
    filters.places,
    filters.transmission
  ].filter(Boolean).length;

  // Server-side pagination parameters are handled inside chargerVehicules

  return (
    <div className="vehicles-page page-wrapper">
      <div className="container">
        <div className="page-inner">
          {/* En-tête de la page (Hero Banner) */}
          <div className="vehicles-hero">
            <div className="hero-image">
              <img
                src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1600&q=80"
                alt="Notre flotte de véhicules"
              />
              <div className="hero-overlay">
                <span className="hero-badge">NOTRE FLOTTE</span>
                <h1>Véhicules Disponibles</h1>
                <p>Découvrez notre sélection de véhicules de qualité pour tous vos déplacements</p>
              </div>
            </div>
          </div>

          <div className="vehicles-layout">

            {/* SIDEBAR FILTERS */}
            <aside className="vehicles-sidebar">
              <div className="sidebar-header">
                <h3>Filtres</h3>
                {nombreFiltresActifs > 0 && (
                  <button className="btn-reset" onClick={reinitialiserFiltres}>Effacer</button>
                )}
              </div>

              {/* Filtre par catégorie */}
              <div className="filter-group">
                <label className="filter-label">Catégorie</label>
                <div className="filter-tags">
                  <button className={'tag ' + (!filters.categorie ? 'active' : '')} onClick={() => definirFiltre('categorie', '')}>Toutes</button>
                  {CATEGORIES.map(cat => (
                    <button
                      key={cat.value}
                      className={'tag ' + (filters.categorie === cat.value ? 'active' : '')}
                      onClick={() => definirFiltre('categorie', cat.value)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Filtre par ville */}
              <div className="filter-group">
                <label className="filter-label">Ville</label>
                <select className="form-input" value={filters.ville} onChange={e => definirFiltre('ville', e.target.value)}>
                  <option value="">Toutes</option>
                  {villes.map(v => <option key={v._id || v.nom} value={v.nom}>{v.nom}</option>)}
                </select>
              </div>

              {/* Filtre par prix */}
              <div className="filter-group">
                <label className="filter-label">Prix (DT/jour)</label>
                <div className="price-range">
                  <input className="form-input" placeholder="Min" type="number" value={filters.minPrice} onChange={e => definirFiltre('minPrice', e.target.value)} />
                  <span className="price-range-sep">—</span>
                  <input className="form-input" placeholder="Max" type="number" value={filters.maxPrice} onChange={e => definirFiltre('maxPrice', e.target.value)} />
                </div>
              </div>

              {/* Filtre par nombre de places */}
              <div className="filter-group">
                <label className="filter-label">Nombre de places</label>
                <div className="filter-tags">
                  <button className={'tag ' + (!filters.places ? 'active' : '')} onClick={() => definirFiltre('places', '')}>Toutes</button>
                  {['3', '4', '5', '7'].map(nb => (
                    <button
                      key={nb}
                      className={'tag ' + (filters.places === nb ? 'active' : '')}
                      onClick={() => definirFiltre('places', nb)}
                    >
                      {nb} places
                    </button>
                  ))}
                </div>
              </div>

              {/* Filtre par transmission */}
              <div className="filter-group">
                <label className="filter-label">Transmission</label>
                <div className="filter-checkboxes">
                  <label>
                    <input type="radio" checked={!filters.transmission} onChange={() => definirFiltre('transmission', '')} />
                    Toutes
                  </label>
                  {TRANSMISSIONS.map(trans => (
                    <label key={trans}>
                      <input type="radio" checked={filters.transmission === trans} onChange={() => definirFiltre('transmission', trans)} />
                      {trans}
                    </label>
                  ))}
                </div>
              </div>

              {/* Filtre par disponibilité */}
              <div className="filter-group">
                <label className="filter-label">Disponibilité</label>
                <div className="filter-checkboxes">
                  <label>
                    <input type="checkbox" checked={filters.statut === 'disponible'} onChange={e => definirFiltre('statut', e.target.checked ? 'disponible' : '')} />
                    Uniquement disponibles
                  </label>
                </div>
              </div>
            </aside>

            {/* MAIN CONTENT */}
            <main className="vehicles-main">
              <div className="results-bar">
                <div className="search-input-wrap aw-search">
                  <Search size={15} className="search-icon" />
                  <input
                    className="form-input search-input"
                    placeholder="Rechercher une marque, un modèle..."
                    value={filters.search}
                    onChange={e => definirFiltre('search', e.target.value)}
                  />
                </div>
                <div className="results-count">
                  Found cars: <strong>{totalCount}</strong>
                </div>
              </div>

              {/* Affichage conditionnel du contenu */}
              {loading ? (
                // État de chargement
                <LoadingSpinner text="Chargement des véhicules..." />
              ) : vehicles.length === 0 ? (
                // État vide (aucun résultat)
                <EmptyState
                  title="Aucun véhicule trouvé"
                  description="Essayez d'ajuster vos filtres de recherche"
                  action={
                    <button className="btn btn-primary" onClick={reinitialiserFiltres}>
                      Effacer les filtres
                    </button>
                  }
                />
              ) : (
                <>
                  <div className="vehicles-grid aw-grid">
                    {vehicles.map((vehicule, index) => (
                      <div
                        key={vehicule.id || vehicule._id}
                        className="fade-up"
                        style={{ animationDelay: index * 60 + 'ms' }}
                      >
                        <VehicleCard vehicle={vehicule} />
                      </div>
                    ))}
                  </div>

                  {/* Pagination UI */}
                  {totalPages > 1 && (
                    <Pagination 
                      currentPage={currentPage} 
                      totalPages={totalPages} 
                      onPageChange={(page) => {
                        setCurrentPage(page);
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }} 
                    />
                  )}
                </>
              )}
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}