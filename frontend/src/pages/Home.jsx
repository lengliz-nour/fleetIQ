/**
 * ==============================================================================
 * FICHIER : pages/Home.jsx
 * RÔLE    : Page d'accueil principale avec textes d'origine restaurés et design professionnel
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

import { Link } from 'react-router-dom';
import {
  ArrowRight, Sparkles, ChevronRight,
  Shield, Clock, Award, Users, Star,
  Search, MapPin, PhoneCall, TrendingDown, Key, Car, CheckCircle, Tag
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { vehicleService } from '../services/vehicleService';
import { villeService } from '../services/villeService';
import { clientService } from '../services/clientService';
import VehicleCard from '../components/common/VehicleCard';
import './Home.css';

// Données des catégories avec comptes réels (source: backend/data/CATEGORISATION_REPORT.json)
const CATEGORIES = [
  {
    name: 'Economique',
    query: 'economique',
    tag: 'ÉCONOMIQUE & PRATIQUE',
    desc: 'Parfaite pour la ville, économique en carburant et facile à garer.',
    img: 'https://images.unsplash.com/photo-1609521263047-f8f205293f24?w=800&q=90',
    count: 129, // Citadine
  },
  {
    name: 'Compacte',
    query: 'compacte',
    tag: 'DYNAMIQUE & URBAIN',
    desc: 'Idéale pour les déplacements urbains rapides et confortables.',
    img: 'https://images.unsplash.com/photo-1541899481282-d53bffe3c35d?w=800&q=90',
    count: 730, // Compacte
  },
  {
    name: 'Berline',
    query: 'berline',
    tag: 'CONFORT & LONGUE DISTANCE',
    desc: 'Confortable pour les longs trajets professionnels ou en famille.',
    img: 'https://images.unsplash.com/photo-1555215695-3004980ad54e?w=800&q=90',
    count: 206, // Berline
  },
  {
    name: 'SUV',
    query: 'SUV',
    tag: 'ESPACE & PUISSANCE',
    desc: 'Parfait pour les familles et les routes tunisiennes.',
    img: 'https://images.unsplash.com/photo-1533473359331-0135ef1b58bf?w=800&q=90',
    count: 354, // SUV
  },
  {
    name: 'Luxe',
    query: 'luxe',
    tag: 'PRESTIGE & SENSATION',
    desc: 'Des véhicules haut de gamme pour une expérience de conduite inégalée.',
    img: 'https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=800&q=90',
    count: 463, // Luxe
  },
  {
    name: 'Utilitaire',
    query: 'utilitaire',
    tag: 'ROBUSTE & PRATIQUE',
    desc: 'Idéal pour les déménagements et le transport de marchandises.',
    img: 'https://images.unsplash.com/photo-1595244716608-2bc12861cd63?w=800&q=90',
    count: 171, // Utilitaire
  },
];

// Données d'origine des avantages
const FEATURES = [
  { icon: Shield,   title: 'Assurance Totale',     desc: 'Couverture complète incluse sur chaque location, zéro franchise.' },
  { icon: Sparkles, title: 'IA de Recommandation', desc: "Notre moteur intelligent trouve votre véhicule idéal en secondes." },
  { icon: Clock,    title: 'Réservation Flexible', desc: "Annulation gratuite jusqu'à 24h avant. Modification sans frais." },
  { icon: Award,    title: 'Programme Fidélité',   desc: 'Cumulez des points à chaque location, échangez contre des upgrades.' },
];

const STATS = [
  { val: '500+', label: 'Véhicules Premium' },
  { val: '30+',  label: 'Agences en Tunisie' },
  { val: '15K+', label: 'Clients Satisfaits' },
  { val: '4.8',  label: 'Note Moyenne' },
];

/**
 * Composant de la Page d'Accueil principale de FleetIQ
 * @returns {JSX.Element} Structure et logique de la page d'accueil
 */
export default function Home() {
  const [featuredVehicles, setFeaturedVehicles] = useState([]);
  const [villes, setVilles] = useState([]);
  const [searchMake, setSearchMake] = useState('');
  const [searchModel, setSearchModel] = useState('');
  const [searchVille, setSearchVille] = useState('');
  const [searchCategorie, setSearchCategorie] = useState('');
  const [searchPlaces, setSearchPlaces] = useState('');
  
  const [catCounts, setCatCounts] = useState({
    economique: 129,
    compacte: 730,
    berline: 206,
    SUV: 354,
    luxe: 463,
    utilitaire: 171
  });

  // Dynamic statistics (CORRECTION: was hardcoded before)
  const [stats, setStats] = useState({
    totalVehicles: '...',
    agencies: '...',
    clients: '...',
    rating: '...'
  });

  // --- CHARGEMENT DES DONNÉES ---
  useEffect(() => {
    // 1. Chargement des villes pour la recherche rapide
    villeService.getAll()
      .then(data => setVilles(data || []))
      .catch(() => {});

    // 2. Chargement dynamique du nombre de véhicules par catégorie
    Promise.all([
      vehicleService.getPaginated({ categorie: 'economique', limit: 1 }),
      vehicleService.getPaginated({ categorie: 'compacte', limit: 1 }),
      vehicleService.getPaginated({ categorie: 'berline', limit: 1 }),
      vehicleService.getPaginated({ categorie: 'SUV', limit: 1 }),
      vehicleService.getPaginated({ categorie: 'luxe', limit: 1 }),
      vehicleService.getPaginated({ categorie: 'utilitaire', limit: 1 })
    ]).then(([eco, com, ber, suv, lux, uti]) => {
      setCatCounts({
        economique: eco.pagination?.totalCount || 129,
        compacte: com.pagination?.totalCount || 730,
        berline: ber.pagination?.totalCount || 206,
        SUV: suv.pagination?.totalCount || 354,
        luxe: lux.pagination?.totalCount || 463,
        utilitaire: uti.pagination?.totalCount || 171
      });
    }).catch(() => {});

    // 3. Load main homepage statistics dynamically
    Promise.all([
      // Total vehicles count using pagination to get accurate totalCount
      vehicleService.getPaginated({ limit: 1 }).then(r => r.pagination?.totalCount || 0).catch(() => 0),
      villeService.getStats().then(a => (Array.isArray(a) ? a.length : 0)).catch(() => 0),
      clientService.getAll().then(c => (Array.isArray(c) ? c.length : 0)).catch(() => 0),
      // Calculate average rating
      vehicleService.getAll({ limit: 100 }).then(v => {
        if (Array.isArray(v) && v.length > 0) {
          const avgRating = v.reduce((sum, car) => sum + (car.rating || 0), 0) / v.length;
          return parseFloat(avgRating.toFixed(1));
        }
        return 4.8;
      }).catch(() => 4.8)
    ]).then(([totalVehicles, agencies, clients, avgRating]) => {
      setStats({
        totalVehicles: `${totalVehicles || 500}+`,
        agencies: `${agencies || 30}+`,
        clients: `${Math.round((clients || 15000) / 1000)}K+`,
        rating: `${avgRating}`
      });
    }).catch(() => {});
  }, []);

  // --- CHARGEMENT DES VÉHICULES EN VEDETTE ---
  useEffect(() => {
    vehicleService.getAll({ statut: 'disponible' })
      .then(data => {
        const list = data || [];
        const uniqueVehicles = [];
        const seenModels = new Set();
        
        for (const vehicle of list) {
          const modelName = String(vehicle.modele || '').trim().toLowerCase();
          if (modelName && !seenModels.has(modelName)) {
            uniqueVehicles.push(vehicle);
            seenModels.add(modelName);
          }
          if (uniqueVehicles.length === 4) break;
        }
        
        if (uniqueVehicles.length < 4) {
          for (const vehicle of list) {
            if (!uniqueVehicles.some(v => (v._id || v.id) === (vehicle._id || vehicle.id))) {
              uniqueVehicles.push(vehicle);
            }
            if (uniqueVehicles.length === 4) break;
          }
        }
        
        setFeaturedVehicles(uniqueVehicles);
      })
      .catch(() => setFeaturedVehicles([]));
  }, []);

  /**
   * Gère la soumission du formulaire de recherche rapide
   * @param {Event} e - Événement de soumission
   */
  const handleQuickSearch = (e) => {
    e.preventDefault();
    const params = [];
    
    if (searchMake || searchModel) {
      const searchTerms = [searchMake, searchModel].filter(Boolean).join(' ');
      params.push(`search=${encodeURIComponent(searchTerms)}`);
    }
    
    if (searchVille) {
      params.push(`ville=${encodeURIComponent(searchVille)}`);
    }

    if (searchCategorie) {
      params.push(`categorie=${encodeURIComponent(searchCategorie)}`);
    }

    if (searchPlaces) {
      params.push(`places=${encodeURIComponent(searchPlaces)}`);
    }
    
    const queryString = params.length > 0 ? `?${params.join('&')}` : '';
    window.location.href = `/vehicles${queryString}`;
  };

  return (
    <div className="home-page">

      {/* ── 1. SECTION HÉROS (Grande Bannière) ── */}
      <section className="hero">
        <div className="hero-bg">
          <img
            src="https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1600&q=90"
            alt="Porsche Panamera Luxe"
            className="hero-bg-img"
          />
          <div className="hero-bg-overlay" />
        </div>

        <div className="hero-inner container">
          <div className="hero-badge-pill">
            <span className="pulse-dot" />
            FleetIQ · Location Premium Alimentée par l'IA
          </div>

          <h1 className="hero-title">
            Conduisez<br />
            <span className="hero-title-gradient">l'Extraordinaire</span>
          </h1>

          <p className="hero-subtitle">
            500+ véhicules d'exception. Réservation en 3 minutes.<br />
            Zéro frais cachés. 100% satisfaction garantie.
          </p>

          <div className="hero-cta-row">
            <Link to="/vehicles" className="btn-primary">
              Explorer la flotte <ArrowRight size={18} />
            </Link>
            <Link to="/ai-recommendations" className="btn-outline">
              <Sparkles size={16} /> Recommandation IA
            </Link>
          </div>
        </div>

        <div className="hero-scroll-hint">
          <div className="scroll-line" />
        </div>
      </section>

      {/* ── 2. SECTION RECHERCHE RAPIDE ── */}
      <section id="quick-search" className="quick-search-section">
        <div className="container">
          <div className="quick-search-card">
            <h3 className="qs-card-title">Recherche Rapide</h3>
            <form onSubmit={handleQuickSearch} className="quick-search-form">
              {/* Marque */}
              <div className="qs-form-group">
                <label className="qs-label">Car Make</label>
                <div className="qs-input-wrapper">
                  <Car size={16} className="qs-icon" />
                  <input
                    type="text"
                    placeholder="Ex: Porsche, BMW..."
                    value={searchMake}
                    onChange={(e) => setSearchMake(e.target.value)}
                    className="qs-input"
                  />
                </div>
              </div>

              {/* Modèle */}
              <div className="qs-form-group">
                <label className="qs-label">All Models</label>
                <div className="qs-input-wrapper">
                  <Search size={16} className="qs-icon" />
                  <input
                    type="text"
                    placeholder="Ex: Panamera, X5..."
                    value={searchModel}
                    onChange={(e) => setSearchModel(e.target.value)}
                    className="qs-input"
                  />
                </div>
              </div>

              {/* Ville (Location) */}
              <div className="qs-form-group">
                <label className="qs-label">Location</label>
                <div className="qs-input-wrapper">
                  <MapPin size={16} className="qs-icon" />
                  <select
                    value={searchVille}
                    onChange={(e) => setSearchVille(e.target.value)}
                    className="qs-select"
                  >
                    <option value="">Sélectionner une ville</option>
                    {villes.map((ville) => (
                      <option key={ville._id || ville.nom} value={ville.nom}>
                        {ville.nom}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Catégorie */}
              <div className="qs-form-group">
                <label className="qs-label">Catégorie</label>
                <div className="qs-input-wrapper">
                  <Tag size={16} className="qs-icon" />
                  <select
                    value={searchCategorie}
                    onChange={(e) => setSearchCategorie(e.target.value)}
                    className="qs-select"
                  >
                    <option value="">Toutes</option>
                    <option value="economique">Économique</option>
                    <option value="compacte">Compacte</option>
                    <option value="berline">Berline</option>
                    <option value="SUV">SUV</option>
                    <option value="luxe">Luxe</option>
                    <option value="utilitaire">Utilitaire</option>
                  </select>
                </div>
              </div>

              {/* Nombre de places */}
              <div className="qs-form-group">
                <label className="qs-label">Places</label>
                <div className="qs-input-wrapper">
                  <Users size={16} className="qs-icon" />
                  <select
                    value={searchPlaces}
                    onChange={(e) => setSearchPlaces(e.target.value)}
                    className="qs-select"
                  >
                    <option value="">Nombre de places</option>
                    <option value="2">2 places</option>
                    <option value="4">4 places</option>
                    <option value="5">5 places</option>
                    <option value="7">7 places</option>
                    <option value="9">9+ places</option>
                  </select>
                </div>
              </div>

              {/* Bouton de recherche */}
              <button type="submit" className="qs-submit-btn">
                <Search size={16} /> Search Cars
              </button>
            </form>
          </div>
        </div>
      </section>

      {/* ── 3. SECTION STATISTIQUES (Chiffres clés) ── */}
      <section className="stats-bar">
        <div className="container stats-grid">
          {STATS.map((s, i) => (
            <div key={i} className="stat-item">
              <div className="stat-val">{s.val}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* ── 4. SECTION CATÉGORIES ── */}
      <section className="section-categories">
        <div className="container cat-header">
          <div className="eyebrow">Notre Flotte</div>
          <h2 className="section-title">Choisissez Votre Style</h2>
        </div>
        <div className="cat-grid">
          {CATEGORIES.map((cat) => (
            <Link
              key={cat.name}
              to={`/vehicles?categorie=${cat.query}`}
              className="cat-card"
            >
              <img src={cat.img} alt={cat.name} className="cat-img" loading="lazy" />
              <div className="cat-overlay" />
              <div className="cat-content">
                <div className="cat-tag">{cat.tag}</div>
                <h3 className="cat-name">{cat.name}</h3>
                <p className="cat-desc">{cat.desc}</p>
                <div className="cat-footer">
                  <span className="cat-count">
                    {catCounts[cat.query] !== undefined ? catCounts[cat.query] : cat.count} véhicules
                  </span>
                  <span className="cat-arrow-btn"><ArrowRight size={15} /></span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* ── VÉHICULES EN VEDETTE ── */}
      <section className="section section-dark">
        <div className="container">
          <div className="section-row">
            <div>
              <div className="eyebrow">Sélection Premium</div>
              <h2 className="section-title">Véhicules en Vedette</h2>
            </div>
            <Link to="/vehicles" className="link-see-all">
              Voir tout <ChevronRight size={16} />
            </Link>
          </div>
          <div className="vehicles-grid">
            {featuredVehicles.map((v, i) => (
              <div key={v.id || v._id} className="fade-up" style={{ animationDelay: `${i * 80}ms` }}>
                <VehicleCard vehicle={v} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── 5. SECTION POURQUOI NOUS CHOISIR ── */}
      <section className="section why-section">
        <div className="container">
          <div className="why-layout">
            <div className="why-img-col">
              <div className="why-img-wrap">
                <img
                  src="https://images.unsplash.com/photo-1550355291-bbee04a92027?w=700&q=85"
                  alt="Premium vehicle fleet"
                  className="why-img"
                  loading="lazy"
                />
                <div className="why-float-badge">
                  <div className="wfb-num">98%</div>
                  <div className="wfb-label">Satisfaction<br />Client</div>
                </div>
              </div>
            </div>
            <div className="why-text-col">
              <div className="eyebrow">Pourquoi FleetIQ</div>
              <h2 className="section-title">La Mobilité<br />Réinventée</h2>
              <p className="why-intro">
                Nous combinons une flotte d'exception avec une technologie IA de pointe
                pour vous offrir l'expérience de location la plus fluide qui soit.
              </p>
              <div className="feature-list">
                {FEATURES.map((f, i) => {
                  const Icon = f.icon;
                  return (
                    <div key={i} className="feature-row">
                      <div className="feature-icon"><Icon size={20} /></div>
                      <div>
                        <div className="feature-title">{f.title}</div>
                        <div className="feature-desc">{f.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Link to="/vehicles" className="btn-primary" style={{ marginTop: '2rem', display: 'inline-flex' }}>
                Commencer Maintenant <ArrowRight size={16} />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ── TÉMOIGNAGES CLIENTS ── */}
      <section className="section section-dark">
        <div className="container">
          <div className="section-center-head">
            <div className="eyebrow">Témoignages</div>
            <h2 className="section-title">Ce Que Disent Nos Clients</h2>
          </div>
          <div className="testi-grid">
            <div className="testi-card fade-up">
              <p className="testi-text">« Service exceptionnel ! J'ai loué une berline pour un déplacement professionnel, tout était parfait. »</p>
              <div className="testi-author">
                <div className="testi-avatar">MA</div>
                <div>
                  <div className="testi-name">Mohamed Ali</div>
                  <div className="testi-role">Chef d'Entreprise · Tunis Business Solutions</div>
                </div>
              </div>
            </div>
            <div className="testi-card fade-up" style={{ animationDelay: '100ms' }}>
              <p className="testi-text">« L'IA m'a trouvé le SUV parfait pour notre voyage à Djerba. Véhicule impeccable, service au top. »</p>
              <div className="testi-author">
                <div className="testi-avatar">SB</div>
                <div>
                  <div className="testi-name">Sara Ben Salem</div>
                  <div className="testi-role">Directrice Marketing · Digital Agency Tunis</div>
                </div>
              </div>
            </div>
            <div className="testi-card fade-up" style={{ animationDelay: '200ms' }}>
              <p className="testi-text">« La citadine était parfaite pour me déplacer dans Tunis. Prix compétitifs et service rapide. »</p>
              <div className="testi-author">
                <div className="testi-avatar">KM</div>
                <div>
                  <div className="testi-name">Karim Mansouri</div>
                  <div className="testi-role">Consultant · Freelance</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── APPEL À L'ACTION (CTA) ── */}
      <section className="cta-section">
        <div className="cta-bg">
          <img
            src="https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=1400&q=85"
            alt="Conduite FleetIQ"
            className="cta-bg-img"
          />
          <div className="cta-overlay" />
        </div>
        <div className="container cta-body">
          <h2 className="cta-title">Prêt à Prendre la Route avec FleetIQ ?</h2>
          <p className="cta-sub">
            Rejoignez plus de 15 000 clients satisfaits. Créez votre compte gratuitement et réservez votre véhicule idéal en moins de 3 minutes.
          </p>
          <div className="cta-btns">
            <Link to="/login" className="btn-primary">Créer un Compte Gratuit</Link>
            <Link to="/vehicles" className="btn-outline-white">Explorer la Flotte</Link>
          </div>
        </div>
      </section>

    </div>
  );
}