import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, MapPin, Car, Eye, Ban, ChevronRight, Info } from 'lucide-react';
import { reservationService } from '../services/reservationService';
import { LoadingSpinner } from '../components/common/UI';
import './MyReservations.css';

const STATUS = {
  'en_attente': { label: 'En attente', cls: 'badge-orange' },
  'confirmee': { label: 'Confirmée', cls: 'badge-green' },
  'en_cours': { label: 'En cours', cls: 'badge-blue' },
  'terminee': { label: 'Terminée', cls: 'badge-gray' },
  'annulee': { label: 'Annulée', cls: 'badge-red' },
};

const fmtDate = (d) => {
  if (!d) return '—';
  try {
    return new Date(d).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    });
  } catch {
    return d;
  }
};

export default function MyReservations() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState('all');

  useEffect(() => {
    setLoading(true);
    setError(null);
    reservationService.getMyReservations()
      .then(d => setReservations(d || []))
      .catch(err => setError(err?.message || 'Erreur de chargement des données'))
      .finally(() => setLoading(false));
  }, []);

  const canCancel = (r) => ['en_attente', 'confirmee'].includes(r.statut);

  const handleCancel = async (id) => {
    if (!confirm('Voulez-vous vraiment annuler cette réservation ?')) return;
    try {
      await reservationService.cancel(id);
      setReservations(prev => prev.map(x => (x.id === id || x._id === id) ? { ...x, statut: 'annulee' } : x));
    } catch (err) {
      alert(err?.message || 'Erreur lors de l\'annulation');
    }
  };

  const handleViewDetails = (r) => {
    alert(`💼 DÉTAILS DE LA RÉSERVATION\n──────────────────────────────\n• Véhicule : ${r.vehicle?.marque} ${r.vehicle?.modele}\n• Réf : #${String(r._id || r.id).slice(-8).toUpperCase()}\n• Période : Du ${fmtDate(r.dateDeb)} au ${fmtDate(r.dateFin)}\n• Prise en charge : ${r.agenceDepart || 'Agence Centrale FleetIQ'}\n• Montant total : ${r.prixTotal?.toLocaleString()} TND\n• Statut : ${STATUS[r.statut]?.label || r.statut}`);
  };



  const filtered = filter === 'all' ? reservations : reservations.filter(r => r.statut === filter);

  return (
    <div className="my-reservations page-wrapper">
      <div className="res-container">
        
        {/* EN-TÊTE AVEC COMPTEUR */}
        <header className="res-header-section">
          <div className="res-header-left">
            <h1 className="res-title">Mes Réservations</h1>
            <p className="res-subtitle">Gérez vos locations de véhicules, suivez vos statuts et accédez à vos factures.</p>
          </div>
          <div className="res-counter-badge">
            <span className="counter-number">{reservations.length}</span>
            <span className="counter-label">réservation{reservations.length > 1 ? 's' : ''} au total</span>
          </div>
        </header>

        {/* TABS DE FILTRES ANIMÉS */}
        <div className="res-tabs-bar">
          <div className="res-tabs-list">
            {[
              ['all', 'Toutes'],
              ['en_attente', 'En attente'],
              ['confirmee', 'Confirmées'],
              ['en_cours', 'En cours'],
              ['terminee', 'Terminées']
            ].map(([val, label]) => (
              <button
                key={val}
                className={`res-tab-btn ${filter === val ? 'active' : ''}`}
                onClick={() => setFilter(val)}
              >
                {label}
                {filter === val && <span className="res-tab-indicator-line" />}
              </button>
            ))}
          </div>
        </div>

        {/* STATUT CHARGEMENT ET RÉSOLUTIONS */}
        {loading ? (
          <div className="res-loader-container">
            <LoadingSpinner text="Chargement de votre historique..." />
          </div>
        ) : error ? (
          <div className="res-error-container">
            <Info size={20} className="res-error-icon" />
            <p>{error}</p>
          </div>
        ) : filtered.length === 0 ? (
          /* ÉTAT VIDE ÉLÉGANT (ORANGE ACCENT) */
          <div className="res-empty-state-card">
            <div className="res-empty-icon-wrap">
              <Car size={38} className="res-empty-icon" />
            </div>
            <h3 className="res-empty-title">Aucune réservation trouvée</h3>
            <p className="res-empty-desc">Il semblerait que vous n'ayez aucune réservation dans cette catégorie pour le moment.</p>
            <Link to="/vehicles" className="res-btn-explore">
              Parcourir le catalogue <ChevronRight size={16} />
            </Link>
          </div>
        ) : (
          /* GRILLE DE CARTES HORIZONTALES */
          <div className="res-cards-list">
            {filtered.map(r => {
              const s = STATUS[r.statut] || { label: r.statut, cls: 'badge-gray' };
              const uid = r._id || r.id;
              return (
                <div key={uid} className="res-horizontal-card">
                  
                  {/* Image à gauche */}
                  <div className="res-card-img-block">
                    {r.vehicle?.image ? (
                      <img src={r.vehicle.image} alt="" className="res-card-img" />
                    ) : (
                      <div className="res-card-img-fallback">
                        <Car size={24} />
                      </div>
                    )}
                  </div>

                  {/* Infos au milieu */}
                  <div className="res-card-info-block">
                    <div className="res-card-brand-row">
                      <h3 className="res-card-vehicle-name">{r.vehicle?.marque} {r.vehicle?.modele}</h3>
                      <span className={`res-badge-status ${s.cls}`}>{s.label}</span>
                    </div>
                    <div className="res-card-ref">Réf: #{String(uid).slice(-8).toUpperCase()}</div>
                    
                    <div className="res-card-meta-grid">
                      <div className="res-meta-item">
                        <Calendar size={14} className="meta-icon" />
                        <span>Du {fmtDate(r.dateDeb)} au {fmtDate(r.dateFin)}</span>
                      </div>
                      <div className="res-meta-item">
                        <MapPin size={14} className="meta-icon" />
                        <span>{r.agenceDepart || 'Agence Centrale FleetIQ'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Prix + Actions à droite */}
                  <div className="res-card-actions-block">
                    <div className="res-price-section">
                      <span className="res-price-label">Prix Total</span>
                      <div className="res-price-value">{r.prixTotal?.toLocaleString()} <span className="res-currency">TND</span></div>
                    </div>

                    <div className="res-actions-buttons-grid">
                      <button className="res-btn-action view" onClick={() => handleViewDetails(r)}>
                        <Eye size={12} />
                        <span>Voir détails</span>
                      </button>



                      {canCancel(r) && (
                        <button className="res-btn-action cancel" onClick={() => handleCancel(uid)}>
                          <Ban size={12} />
                          <span>Annuler</span>
                        </button>
                      )}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </div>
    </div>
  );
}
