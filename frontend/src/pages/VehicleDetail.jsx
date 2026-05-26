import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { Fuel, Settings, Users, MapPin, Calendar, ArrowLeft, CheckCircle, Building2, Star, Shield, Clock, ChevronLeft, ChevronRight } from 'lucide-react';
import { vehicleService } from '../services/vehicleService';
import { LoadingSpinner } from '../components/common/UI';
import './VehicleDetail.css';

export default function VehicleDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mainImg, setMainImg] = useState(0);

  const defaultImages = [
    'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800&q=85',
    'https://images.unsplash.com/photo-1449965408869-eaa3f722e40d?w=800&q=85',
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=800&q=85',
    'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=800&q=85',
  ];

  useEffect(() => {
    if (!id) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    vehicleService.getById(id)
      .then(data => setVehicle(data))
      .catch(() => setVehicle(null))
      .finally(() => setLoading(false));
  }, [id]);

  const getImages = () => {
    if (!vehicle) return defaultImages;
    const vehicleImages = vehicle.images?.length > 0 ? vehicle.images : [];
    return [...vehicleImages, ...defaultImages].slice(0, 6);
  };

  const getFeatures = () => {
    if (vehicle?.equipements?.length > 0) return vehicle.equipements;
    return [
      'Climatisation', 'GPS Intégré', 'Bluetooth', 'Chargeur USB',
      'Caméra de recul', 'Régulateur de vitesse', 'Sièges chauffants',
      'Toit ouvrant', 'Vitres électriques', 'Verrouillage centralisé'
    ];
  };

  if (loading) return (
    <div className="vd-loading">
      <LoadingSpinner text="Chargement du véhicule..." />
    </div>
  );

  if (!vehicle) return (
    <div className="vd-notfound">
      <div className="vd-notfound-inner">
        <div className="vd-notfound-icon">🚗</div>
        <h2>Véhicule introuvable</h2>
        <p>Ce véhicule n'existe pas ou a été retiré de notre flotte.</p>
        <Link to="/vehicles" className="btn btn-primary">Voir tous les véhicules</Link>
      </div>
    </div>
  );

  const images = getImages();
  const isAvailable = vehicle.statut === 'disponible';
  const features = getFeatures();

  const agence = vehicle.agence;
  const agenceNom = agence?.nom || vehicle.villeActuelle || 'Agence FleetIQ';
  const agenceVille = agence?.ville || vehicle.villeActuelle || '';
  const agenceAdresse = agence?.adresse || '';
  const agenceTelephone = agence?.telephone || '';

  const prevImg = () => setMainImg(i => (i - 1 + images.length) % images.length);
  const nextImg = () => setMainImg(i => (i + 1) % images.length);

  return (
    <div className="vd-page">
      <div className="vd-container">

        {/* ── BREADCRUMB ── */}
        <div className="vd-breadcrumb">
          <button className="vd-back" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} />
            <span>Retour aux véhicules</span>
          </button>
          <div className="vd-crumb-trail">
            <Link to="/">Accueil</Link>
            <span>/</span>
            <Link to="/vehicles">Véhicules</Link>
            <span>/</span>
            <span>{vehicle.marque} {vehicle.modele}</span>
          </div>
        </div>

        {/* ── MAIN GRID ── */}
        <div className="vd-grid">

          {/* ── LEFT: GALLERY ── */}
          <div className="vd-gallery">
            <div className="vd-main-img-wrap">
              <img
                src={images[mainImg]}
                alt={`${vehicle.marque} ${vehicle.modele}`}
                className="vd-main-img"
                onError={(e) => {
                  e.target.onerror = null; 
                  e.target.src = defaultImages[0];
                }}
              />

              {/* Status badge */}
              <div className={`vd-status-badge ${isAvailable ? 'vd-status-available' : 'vd-status-unavailable'}`}>
                <span className="vd-status-dot" />
                {isAvailable ? 'Disponible' : 'Indisponible'}
              </div>

              {/* Nav arrows */}
              {images.length > 1 && (
                <>
                  <button className="vd-nav-btn vd-nav-prev" onClick={prevImg}>
                    <ChevronLeft size={20} />
                  </button>
                  <button className="vd-nav-btn vd-nav-next" onClick={nextImg}>
                    <ChevronRight size={20} />
                  </button>
                </>
              )}

              {/* Image counter */}
              <div className="vd-img-counter">{mainImg + 1} / {images.length}</div>
            </div>

            {/* Thumbnails */}
            <div className="vd-thumbs">
              {images.map((img, i) => (
                <button
                  key={i}
                  className={`vd-thumb ${mainImg === i ? 'vd-thumb-active' : ''}`}
                  onClick={() => setMainImg(i)}
                >
                  <img src={img} alt={`Vue ${i + 1}`} onError={(e) => { e.target.onerror = null; e.target.src = defaultImages[0]; }} />
                </button>
              ))}
            </div>

            {/* Agency card below gallery */}
            <div className="vd-agency-card">
              <div className="vd-agency-header">
                <div className="vd-agency-icon">
                  <Building2 size={18} />
                </div>
                <div>
                  <div className="vd-agency-label">Agence propriétaire</div>
                  <div className="vd-agency-name">{agenceNom}</div>
                </div>
              </div>
              {(agenceVille || agenceAdresse) && (
                <div className="vd-agency-details">
                  {agenceVille && (
                    <div className="vd-agency-row">
                      <MapPin size={13} />
                      <span>{agenceVille}{agenceAdresse ? ` · ${agenceAdresse}` : ''}</span>
                    </div>
                  )}
                  {agenceTelephone && (
                    <div className="vd-agency-row">
                      <span>📞</span>
                      <span>{agenceTelephone}</span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* ── RIGHT: INFO ── */}
          <div className="vd-info">

            {/* Tags */}
            <div className="vd-tags">
              {vehicle.categorie && <span className="vd-tag">{vehicle.categorie}</span>}
              {vehicle.annee && <span className="vd-tag">{vehicle.annee}</span>}
              {vehicle.transmission && <span className="vd-tag">{vehicle.transmission}</span>}
              {vehicle.carburant && <span className="vd-tag vd-tag-fuel">{vehicle.carburant}</span>}
            </div>

            {/* Title */}
            <h1 className="vd-title">
              {vehicle.marque} <span>{vehicle.modele}</span>
            </h1>

            {/* Rating placeholder */}
            <div className="vd-rating">
              {[1,2,3,4,5].map(i => (
                <Star key={i} size={14} fill={i <= 4 ? 'currentColor' : 'none'} />
              ))}
              <span>4.8 · 124 avis</span>
            </div>

            {/* Price */}
            <div className="vd-price-block">
              <div className="vd-price">
                <span className="vd-price-amount">{vehicle.tarifJour || 0}</span>
                <span className="vd-price-currency">DT</span>
                <span className="vd-price-period">/ jour</span>
              </div>
              {vehicle.kilometrage > 0 && (
                <div className="vd-km">{vehicle.kilometrage?.toLocaleString()} km</div>
              )}
            </div>

            {/* Description */}
            <p className="vd-desc">
              {vehicle.description ||
                `Découvrez cette ${vehicle.marque} ${vehicle.modele} ${vehicle.annee || ''} parfaitement entretenue 
                et prête pour toutes vos aventures en Tunisie. Confort, fiabilité et performance au rendez-vous.`}
            </p>

            {/* Specs grid */}
            <div className="vd-specs">
              {[
                { icon: <Fuel size={16}/>, label: 'Carburant', val: vehicle.carburant || 'Essence' },
                { icon: <Settings size={16}/>, label: 'Transmission', val: vehicle.transmission === 'automatique' ? 'Automatique' : 'Manuelle' },
                { icon: <Users size={16}/>, label: 'Passagers', val: `${vehicle.nombrePlaces || 5} places` },
                { icon: <MapPin size={16}/>, label: 'Ville', val: agenceVille || 'Tunisie' },
              ].map(spec => (
                <div key={spec.label} className="vd-spec">
                  <div className="vd-spec-icon">{spec.icon}</div>
                  <div className="vd-spec-text">
                    <div className="vd-spec-label">{spec.label}</div>
                    <div className="vd-spec-val">{spec.val}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Divider */}
            <div className="vd-divider" />

            {/* Features */}
            <div className="vd-features-section">
              <h3 className="vd-section-title">Équipements & Options</h3>
              <div className="vd-features">
                {features.map(f => (
                  <div key={f} className="vd-feature">
                    <CheckCircle size={13} className="vd-feature-check" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Divider */}
            <div className="vd-divider" />

            {/* Trust badges */}
            <div className="vd-trust">
              <div className="vd-trust-item">
                <Shield size={15} />
                <span>Assurance incluse</span>
              </div>
              <div className="vd-trust-item">
                <Clock size={15} />
                <span>Annulation gratuite 24h</span>
              </div>
              <div className="vd-trust-item">
                <CheckCircle size={15} />
                <span>Zéro frais cachés</span>
              </div>
            </div>

            {/* CTA */}
            <div className="vd-cta">
              {isAvailable ? (
                <>
                  <Link
                    to={`/reserve/${vehicle._id || vehicle.id}`}
                    className="vd-btn-reserve"
                  >
                    <Calendar size={17} />
                    Réserver maintenant
                  </Link>
                  <div className="vd-cta-note">
                    Réservation confirmée instantanément · Paiement sécurisé
                  </div>
                </>
              ) : (
                <div className="vd-unavailable">
                  <div className="vd-unavailable-title">Véhicule indisponible</div>
                  <div className="vd-unavailable-sub">Ce véhicule est actuellement réservé ou en maintenance.</div>
                  <Link to="/vehicles" className="vd-btn-alt">
                    Voir d'autres véhicules
                  </Link>
                </div>
              )}
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
