import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Fuel, Settings, Users, MapPin, Heart, Star } from 'lucide-react';
import './VehicleCard.css';

/** Statuts Mongo / API en snake_case lowercase */
const statusConfig = {
  disponible: { label: 'Disponible', cls: 'badge-green' },
  en_maintenance: { label: 'En maintenance', cls: 'badge-orange' },
  reserve: { label: 'Réservé', cls: 'badge-red' },
  louee: { label: 'Louée', cls: 'badge-red' },
  en_transfert: { label: 'En transfert', cls: 'badge-orange' },
  hors_service: { label: 'Hors service', cls: 'badge-gray' },
};

function normalizeStatutKey(statut) {
  return String(statut ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '_');
}

/** Agence peuplée (populate) ou chaîne */
function formatAgenceDisplay(v) {
  const a = v?.agence;
  let display = '—';
  if (a == null || a === '') {
    display = v?.villeActuelle || '—';
  } else if (typeof a === 'string') {
    display = a;
  } else if (typeof a === 'object') {
    const line = [a.nom, a.ville].filter(Boolean).join(' — ');
    if (line) {
      display = line;
    } else if (a.adresse) {
      display = a.adresse;
    }
  }
  
  if (typeof v.distanceKm === 'number') {
    return `${display} (${v.distanceKm} km)`;
  }
  return display;
}

export default function VehicleCard({ vehicle }) {
  const navigate = useNavigate();
  const stKey = normalizeStatutKey(vehicle.statut);
  const status = statusConfig[stKey] || statusConfig.disponible;
  const isAvailable = stKey === 'disponible';
  const vehicleId = vehicle?._id || vehicle?.id;
  // Utilise le tableau d'images (vehicle.images) ou fallback
  const defaultImg = 'https://images.unsplash.com/photo-1494976388531-d1058494cdd8?w=800&q=80&auto=format&fit=crop';
  const [imgIndex, setImgIndex] = useState(0);
  const [imgError, setImgError] = useState(false);
  
  const imgSrc = imgError 
    ? defaultImg 
    : ((vehicle.images && vehicle.images.length > 0)
      ? vehicle.images[imgIndex]
      : vehicle.image || defaultImg);

  // Réinitialise l'index lorsqu'une nouvelle voiture est chargée
  useEffect(() => {
    setImgIndex(0);
    setImgError(false);
  }, [vehicle.images, vehicle.image]);
  
  const handleImageError = () => {
    // Si l'image actuelle échoue, passe à la suivante ou utilise l'image défaut
    if (vehicle.images && imgIndex < vehicle.images.length - 1) {
      setImgIndex(prev => prev + 1);
    } else if (!imgError) {
      setImgError(true);
    }
  };
  const transmissionLabel = String(vehicle.transmission || '').toLowerCase() === 'automatique'
    ? 'Automatique'
    : 'Manuelle';

  const handleCardClick = (e) => {
    // Ne pas naviguer si l'utilisateur a cliqué sur un bouton ou un lien existant
    if (e.target.closest('button') || e.target.closest('a')) {
      return;
    }
    if (vehicleId) {
      navigate(`/vehicles/${vehicleId}`);
    }
  };

  return (
    <div 
      className={'vehicle-card card-hover ' + (!isAvailable ? 'unavailable' : '')} 
      onClick={handleCardClick}
      style={{ cursor: vehicleId ? 'pointer' : 'default' }}
    >
      <div className="vehicle-card-img">
        <img
          src={imgSrc}
          onError={handleImageError}
          alt={vehicle.modele || 'Voiture'}
          className="vehicle-image"
        />
        {/* Navigation dots (affiche le nombre d'images) */}
        {vehicle.images && vehicle.images.length > 1 && (
          <div className="image-dots">
            {vehicle.images.map((_, idx) => (
              <span
                key={idx}
                className={'dot' + (idx === imgIndex ? ' active' : '')}
                onClick={(e) => { e.stopPropagation(); setImgIndex(idx); }}
              />
            ))}
          </div>
        )}
        <span className={'badge ' + status.cls + ' vehicle-status-badge'}>{status.label}</span>
        {vehicle.aiScore != null && (
          <div className="ai-score-badge"><Star size={10} fill="currentColor"/> {vehicle.aiScore}%</div>
        )}
        <button className="vehicle-fav"><Heart size={14}/></button>
      </div>

      <div className="vehicle-card-body">
        <div className="vehicle-meta">
          <div>
            <div className="vehicle-year-cat">{vehicle.annee} · {vehicle.categorie}</div>
            <h3 className="vehicle-name">{vehicle.marque} <span>{vehicle.modele}</span></h3>
            {vehicle.immatriculation && (
              <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                Immat: {vehicle.immatriculation}
              </div>
            )}
          </div>
          <div className="vehicle-price-box">
            <div className="price-amount">{vehicle.tarifJour} DT</div>
            <div className="price-unit">/ Jour</div>
          </div>
        </div>

        <div className="vehicle-specs">
          <div className="spec-item"><Fuel size={13}/><span>{vehicle.carburant}</span></div>
          <div className="spec-item"><Settings size={13}/><span>{transmissionLabel}</span></div>
          <div className="spec-item"><Users size={13}/><span>{vehicle.places ?? vehicle.nombrePlaces ?? '—'} places</span></div>
          <div className="spec-item"><MapPin size={13}/><span>{formatAgenceDisplay(vehicle)}</span></div>
        </div>

        <div className="vehicle-card-footer">
          {vehicleId ? (
            <Link to={`/vehicles/${vehicleId}`} className="btn btn-outline btn-sm">Détails</Link>
          ) : (
            <span className="btn btn-outline btn-sm" style={{ opacity: 0.5, pointerEvents: 'none' }}>Détails</span>
          )}
          {isAvailable && vehicleId && (
            <Link to={`/reserve/${vehicleId}`} className="btn btn-primary btn-sm">Réserver</Link>
          )}
        </div>
      </div>
    </div>
  );
}
