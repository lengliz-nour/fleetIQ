import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Calendar, MapPin, CreditCard, ArrowRight, Info, Tag, AlertTriangle } from 'lucide-react';
import { vehicleService } from '../services/vehicleService';
import { agenceService } from '../services/agenceService';
import { relocationService } from '../services/relocationService';
import { useAuth } from '../context/AuthContext';
import { LoadingSpinner } from '../components/common/UI';
import api from '../services/api';
import './Reservation.css';

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT : PAGE DE RÉSERVATION
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Page de réservation d'un véhicule.
 * Gère le formulaire de réservation (dates, agences), le calcul du prix (avec frais One-Way),
 * l'affichage des suggestions de Smart Relocation, et la création de la réservation.
 * @returns {JSX.Element}
 */
export default function Reservation() {
  // ──────────────────────────────────────────────────────────────────────────
  // HOOKS ET PARAMÈTRES
  // ──────────────────────────────────────────────────────────────────────────
  const { id } = useParams();                    // ID du véhicule depuis l'URL
  const navigate = useNavigate();                // Pour la navigation
  const { user } = useAuth();                    // Utilisateur connecté

  // ──────────────────────────────────────────────────────────────────────────
  // ÉTATS
  // ──────────────────────────────────────────────────────────────────────────
  const [vehicle, setVehicle] = useState(null);          // Véhicule à réserver
  const [agences, setAgences] = useState([]);            // Liste des agences
  const [loading, setLoading] = useState(true);          // Chargement
  const [submitting, setSubmitting] = useState(false);   // Soumission en cours
  const [step, setStep] = useState(1);                   // Étape actuelle (1 ou 2)

  // Date du jour pour le champ min des dates
  const today = new Date().toISOString().split('T')[0];

  // Formulaire de réservation
  const [form, setForm] = useState({
    dateDeb: today,          // Date de début (aujourd'hui par défaut)
    dateFin: '',             // Date de fin
    agenceDepart: '',        // Agence de départ
    agenceRetour: '',        // Agence de retour
    oneWay: false,           // Aller simple ?
    notes: '',               // Notes optionnelles
  });

  // Prix calculé
  const [price, setPrice] = useState(null);
  
  // Suggestions de relocation (optimisation flotte)
  const [relocationSuggestions, setRelocationSuggestions] = useState([]);
  
  // Réduction appliquée (Smart Relocation)
  const [appliedDiscount, setAppliedDiscount] = useState(0);
  
  // ──────────────────────────────────────────────────────────────────────────
  // CHARGEMENT INITIAL : véhicule + agences
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    Promise.all([
      vehicleService.getById(id),      // Récupère les infos du véhicule
      agenceService.getAll()           // Récupère toutes les agences
    ])
      .then(([v, a]) => {
        setVehicle(v);
        setAgences(a);
        // Agence de départ = agence du véhicule par défaut
        setForm(f => ({ 
          ...f, 
          agenceDepart: v?.agence?._id || v?.agence || '' 
        }));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [id]);

  // ──────────────────────────────────────────────────────────────────────────
  // CALCUL DU PRIX (avec frais One Way si agences différentes)
  // ──────────────────────────────────────────────────────────────────────────
  useEffect(() => {
    // Vérifie que toutes les données nécessaires sont présentes
    if (!vehicle || !form.dateDeb || !form.dateFin) return;

    const agDep = form.agenceDepart;
    const agRet = form.agenceRetour || agDep;
    
    // Vérifie si c'est un aller simple (agences différentes)
    const isOneWay = agDep && agRet && String(agDep) !== String(agRet);
    
    // Calcule le nombre de jours
    const jours = Math.max(
      Math.ceil((new Date(form.dateFin) - new Date(form.dateDeb)) / (1000 * 60 * 60 * 24)),
      1
    );
    
    // Prix de base (tarif journalier × nombre de jours)
    const base = (vehicle.tarifJour || 0) * jours;

    // ──────────────────────────────────────────────────────────────────────
    // Cas : même agence (pas de frais supplémentaires)
    // ──────────────────────────────────────────────────────────────────────
    if (!isOneWay) {
      let total = base;
      let reduction = 0;
      
      if (appliedDiscount > 0) {
        reduction = Math.round(base * appliedDiscount);
        total = base - reduction;
      }
      
      setPrice({
        jours,
        base,
        frais: 0,
        total,
        isOneWay: false,
        reduction
      });
      return;
    }

    // ──────────────────────────────────────────────────────────────────────
    // Cas : aller simple (agences différentes) → appel API pour les frais
    // ──────────────────────────────────────────────────────────────────────
    const agenceDepartObj = agences.find(a => String(a._id || a.id) === String(agDep));
    const agenceRetourObj = agences.find(a => String(a._id || a.id) === String(agRet));
    
    if (agenceDepartObj?.ville && agenceRetourObj?.ville) {
      // Appel à l'API pour obtenir les frais One Way basés sur les villes
      api.get(`/villes/frais-one-way?depart=${encodeURIComponent(agenceDepartObj.ville)}&arrivee=${encodeURIComponent(agenceRetourObj.ville)}`)
        .then(res => {
          const frais = res.data?.fraisOneWay ?? Math.round(base * 0.15);
          let total = base + frais;
          let reduction = 0;
          
          if (appliedDiscount > 0) {
            reduction = Math.round(total * appliedDiscount);
            total -= reduction;
          }
          
          setPrice({
            jours,
            base,
            frais,
            total,
            isOneWay: true,
            reduction,
            villeDepart: agenceDepartObj.ville,
            villeArrivee: agenceRetourObj.ville
          });
        })
        .catch(() => {
          // Valeur par défaut si l'API échoue
          const frais = Math.round(base * 0.15);
          setPrice({
            jours,
            base,
            frais,
            total: base + frais,
            isOneWay: true,
            reduction: 0
          });
        });
    } else {
      // Valeur par défaut si les villes ne sont pas trouvées
      const frais = Math.round(base * 0.15);
      setPrice({
        jours,
        base,
        frais,
        total: base + frais,
        isOneWay: true,
        reduction: 0
      });
    }
  }, [form.dateDeb, form.dateFin, form.agenceDepart, form.agenceRetour, vehicle, agences, appliedDiscount]);

  // Met à jour un champ du formulaire
  const set = (champ, valeur) => setForm(f => ({ ...f, [champ]: valeur }));

  // ──────────────────────────────────────────────────────────────────────────
  // GESTION DU CHANGEMENT D'AGENCE DE RETOUR
  // Récupère les suggestions de relocation si l'agence de retour est différente
  // ──────────────────────────────────────────────────────────────────────────
  const handleRetourChange = async (agenceRetourId) => {
    set('agenceRetour', agenceRetourId);
    setAppliedDiscount(0);
    
    if (form.agenceDepart && agenceRetourId) {
      const data = await relocationService.suggestOptimizedReturn({
        agenceDepartId: form.agenceDepart,
        agenceRetourDemandeeId: agenceRetourId
      });
      setRelocationSuggestions(data.suggestions || []);
    } else {
      setRelocationSuggestions([]);
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // APPLIQUE UNE RÉDUCTION SMART RELOCATION
  // ──────────────────────────────────────────────────────────────────────────
  const applyRelocationDiscount = (suggestion) => {
    set('agenceRetour', suggestion.agence);
    setAppliedDiscount(suggestion.reduction);
    setRelocationSuggestions([]);
  };

 // ──────────────────────────────────────────────────────────────────────────
// SOUMISSION DE LA RÉSERVATION — VERSION CORRIGÉE POUR LE BACKEND
// ──────────────────────────────────────────────────────────────────────────
const handleSubmit = async () => {
  if (!user) {
    navigate('/login');
    return;
  }
 
  setSubmitting(true);
 
  try {

    // Vérifier que toutes les données sont présentes
    if (!vehicle || !vehicle._id) {
      throw new Error("Véhicule non chargé");
    }
    
    if (!form.agenceDepart) {
      throw new Error("Agence de départ non sélectionnée");
    }
    
    if (!form.dateDeb || !form.dateFin) {
      throw new Error("Dates non sélectionnées");
    }
    
    // Construction des données CORRECTES pour le backend
    const reservationData = {
      vehicule: vehicle._id,           // ← ID MongoDB valide
      agenceDepart: form.agenceDepart, // ← ID MongoDB valide
      agenceRetour: form.agenceRetour || form.agenceDepart,
      dateDeb: form.dateDeb,
      dateFin: form.dateFin,
      notes: form.notes || ""
    };
    

    // Appel API direct pour voir l'erreur
    const response = await api.post('/reservations', reservationData);
    

    const reservation = response.data.data || response.data;
    
    // Redirection vers paiement
    navigate('/payment', {
      state: { 
        reservation, 
        vehicle, 
        price,
        reservationData 
      }
    });
 
  } catch (err) {
    console.error("Erreur lors de la soumission de la réservation:", err);
    
    // Afficher l'erreur détaillée
    const errorMessage = err.response?.data?.message || 
                        err.response?.data?.errors?.[0]?.msg ||
                        err.message || 
                        "La réservation a échoué";
    
    alert(`Erreur: ${errorMessage}\n\nVoir console pour détails`);
  } finally {
    setSubmitting(false);
  }
};
  // ──────────────────────────────────────────────────────────────────────────
  // AFFICHAGE PENDANT LE CHARGEMENT
  // ──────────────────────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="page-wrapper">
        <LoadingSpinner text="Chargement..." />
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // AFFICHAGE SI VÉHICULE NON TROUVÉ
  // ──────────────────────────────────────────────────────────────────────────
  if (!vehicle) {
    return (
      <div className="page-wrapper container">
        <p>Véhicule non trouvé.</p>
      </div>
    );
  }

  // Vérifie si le trajet est un aller simple
  const isOneWayRoute = form.agenceDepart && form.agenceRetour && form.agenceDepart !== form.agenceRetour;

  // ──────────────────────────────────────────────────────────────────────────
  // AFFICHAGE PRINCIPAL
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="reservation-page page-wrapper">
      <div className="container">
        
        {/* En-tête */}
        <h1 className="page-title">Réserver un véhicule</h1>
        <p className="page-subtitle">Complétez les détails de votre réservation ci-dessous</p>

        {/* Indicateur d'étapes */}
        <div className="steps">
          {[
            { num: 1, label: 'Détails du trajet' },
            { num: 2, label: 'Vérification et confirmation' },
            { num: 3, label: 'Paiement' }
          ].map((etape) => (
            <div 
              key={etape.num}
              className={'step ' + (step === etape.num ? 'active' : step > etape.num ? 'done' : '')}
            >
              <div className="step-num">{etape.num}</div>
              <span>{etape.label}</span>
            </div>
          ))}
        </div>

        {/* Grille principale : formulaire à gauche / résumé à droite */}
        <div className="reservation-grid">
          
          {/* ────────────────────────────────────────────────────────────── */}
          {/* PARTIE GAUCHE : FORMULAIRE */}
          {/* ────────────────────────────────────────────────────────────── */}
          <div className="reservation-form-wrap">
            
            {/* ÉTAPE 1 : DÉTAILS DU TRAJET */}
            {step === 1 && (
              <div className="card fade-in">
                <h2 className="form-section-title">
                  <Calendar size={18}/> Détails du trajet
                </h2>
                
                {/* Ligne : date départ + date retour */}
                <div className="form-row2">
                  <div className="form-group">
                    <label className="form-label">Date de prise en charge</label>
                    <input 
                      className="form-input" 
                      type="date" 
                      value={form.dateDeb} 
                      min={today} 
                      onChange={e => set('dateDeb', e.target.value)} 
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Date de retour</label>
                    <input 
                      className="form-input" 
                      type="date" 
                      value={form.dateFin} 
                      min={form.dateDeb || today} 
                      onChange={e => set('dateFin', e.target.value)} 
                      required
                    />
                  </div>
                </div>
                
                {/* Ligne : agence départ + agence retour */}
                <div className="form-row2">
                  <div className="form-group">
                    <label className="form-label">
                      <MapPin size={13}/> Agence de départ
                    </label>
                    <select 
                      className="form-select" 
                      value={form.agenceDepart} 
                      onChange={e => set('agenceDepart', e.target.value)}
                    >
                      <option value="">Sélectionnez une agence</option>
                      {agences.map(agence => (
                        <option key={agence._id || agence.id} value={agence._id || agence.id}>
                          {agence.nom} — {agence.ville}
                        </option>
                      ))}
                    </select>
                  </div>
                  
                  <div className="form-group">
                    <label className="form-label">
                      <MapPin size={13}/> Agence de retour
                    </label>
                    <select 
                      className="form-select" 
                      value={form.agenceRetour} 
                      onChange={e => handleRetourChange(e.target.value)}
                    >
                      <option value="">Même que départ</option>
                      {agences.map(agence => (
                        <option key={agence._id || agence.id} value={agence._id || agence.id}>
                          {agence.nom} — {agence.ville}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Alerte One Way */}
                {isOneWayRoute && (
                  <div style={{ 
                    background: 'rgba(245,158,11,0.09)', 
                    border: '1px solid rgba(245,158,11,0.3)', 
                    borderRadius: 10, 
                    padding: '10px 14px', 
                    fontSize: 13, 
                    color: '#92400E', 
                    marginBottom: 8 
                  }}>
                    ⚡ Trajet aller simple détecté —
                    {price?.villeDepart && price?.villeArrivee
                      ? ` frais de transfert ${price.villeDepart} → ${price.villeArrivee} : ${price.frais} TND`
                      : ' frais One Way calculés selon la distance.'}
                  </div>
                )}

                {/* Réduction appliquée */}
                {appliedDiscount > 0 && (
                  <div style={{ 
                    background: 'rgba(16,185,129,0.09)', 
                    border: '1px solid rgba(16,185,129,0.3)', 
                    borderRadius: 10, 
                    padding: '10px 14px', 
                    fontSize: 13, 
                    color: '#065f46', 
                    marginBottom: 8 
                  }}>
                    <Tag size={13} style={{ marginRight: 6 }}/>
                    Réduction Smart Relocation appliquée : -{Math.round(appliedDiscount * 100)}% sur le total
                  </div>
                )}

                {/* Suggestions Smart Relocation */}
                {relocationSuggestions.length > 0 && (
                  <div style={{ 
                    background: 'rgba(99,102,241,0.07)', 
                    border: '1px solid rgba(99,102,241,0.25)', 
                    borderRadius: 10, 
                    padding: '12px 14px', 
                    marginBottom: 8 
                  }}>
                    <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 8, color: 'var(--accent)' }}>
                      <Tag size={13} style={{ marginRight: 5 }}/>
                      Suggestions Smart Relocation — Économisez en aidant l'équilibrage de la flotte
                    </div>
                    {relocationSuggestions.map((suggestion, index) => (
                      <div 
                        key={index} 
                        style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'space-between', 
                          padding: '8px 0', 
                          borderTop: index > 0 ? '1px solid rgba(99,102,241,0.15)' : 'none' 
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>
                            {suggestion.nom} {suggestion.ville ? `— ${suggestion.ville}` : ''}
                          </div>
                          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                            {suggestion.raison}
                          </div>
                        </div>
                        <button
                          className="btn btn-primary"
                          style={{ fontSize: 12, padding: '5px 12px' }}
                          onClick={() => applyRelocationDiscount(suggestion)}
                        >
                          Économiser {Math.round(suggestion.reduction * 100)}%
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* Notes optionnelles */}
                <div className="form-group">
                  <label className="form-label">Notes supplémentaires (optionnel)</label>
                  <textarea 
                    className="form-input" 
                    rows={3} 
                    placeholder="Demandes particulières..." 
                    value={form.notes} 
                    onChange={e => set('notes', e.target.value)} 
                    style={{ resize: 'vertical' }}
                  />
                </div>

                {/* Bouton Continuer */}
                <button 
                  className="btn btn-primary btn-lg" 
                  style={{ width: '100%', justifyContent: 'center', marginTop: 8 }}
                  onClick={() => {
                    if (!form.dateFin) {
                      alert('Veuillez sélectionner une date de retour');
                      return;
                    }
                    setStep(2);
                  }}
                  disabled={!form.dateDeb || !form.dateFin}
                >
                  Continuer <ArrowRight size={16}/>
                </button>
              </div>
            )}

            {/* ÉTAPE 2 : VÉRIFICATION ET CONFIRMATION */}
            {step === 2 && (
              <div className="card fade-in">
                <h2 className="form-section-title">Vérification et confirmation</h2>
                
                {/* Détails de la réservation */}
               <div className="review-row">
               <span>Durée</span>
                <strong>
                  {price?.jours ? `${price.jours} jour${price.jours !== 1 ? 's' : ''}` : 'Calcul en cours...'}
                </strong>
              </div>
                              
                <div className="review-row">
                  <span>Retour</span>
                  <strong>{form.dateFin}</strong>
                </div>
                
                <div className="review-row">
                  <span>Durée</span>
                  <strong>{price?.jours} jour{price?.jours !== 1 ? 's' : ''}</strong>
                </div>
                
                <div className="review-row">
                  <span>Agence de départ</span>
                  <strong>
                    {agences.find(a => (a._id || a.id) === form.agenceDepart)?.nom || form.agenceDepart || '—'}
                  </strong>
                </div>
                
                <div className="review-row">
                  <span>Agence de retour</span>
                  <strong>
                    {agences.find(a => (a._id || a.id) === form.agenceRetour)?.nom || 
                     (form.agenceRetour ? form.agenceRetour : 'Même que départ')}
                  </strong>
                </div>
                
                {/* Frais One Way */}
                {price?.frais > 0 && (
                  <div className="review-row">
                    <span>
                      Frais One Way
                      {price.villeDepart && price.villeArrivee 
                        ? ` (${price.villeDepart} → ${price.villeArrivee})` 
                        : ''}
                    </span>
                    <strong style={{ color: 'var(--orange)' }}>+{price.frais} TND</strong>
                  </div>
                )}
                
                {/* Réduction Smart Relocation */}
                {price?.reduction > 0 && (
                  <div className="review-row">
                    <span>Réduction Smart Relocation</span>
                    <strong style={{ color: '#10b981' }}>-{price.reduction} TND</strong>
                  </div>
                )}
                
                <div className="divider"/>
                
                {/* Total */}
                <div className="review-row total">
                  <span>Total</span>
                  <strong className="total-amount">{price?.total} TND</strong>
                </div>
                
                {/* Information paiement */}
                <div className="review-info">
                  <Info size={14}/> Le paiement sera traité à l'étape suivante.
                </div>
                
                {/* Boutons navigation */}
                <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
                  <button className="btn btn-outline" onClick={() => setStep(1)}>
                    Retour
                  </button>
                  <button 
                    className="btn btn-primary btn-lg" 
                    style={{ flex: 1, justifyContent: 'center' }} 
                    onClick={handleSubmit} 
                    disabled={submitting}
                  >
                    {submitting ? (
                      <span className="spinner"/>
                    ) : (
                      <>
                        <CreditCard size={15}/> Procéder au paiement
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ────────────────────────────────────────────────────────────── */}
          {/* PARTIE DROITE : RÉSUMÉ DU VÉHICULE */}
          {/* ────────────────────────────────────────────────────────────── */}
          <div className="reservation-summary">
            <div className="card">
              <h3 style={{ fontFamily: 'var(--font-display)', fontWeight: 700, marginBottom: 16 }}>
                Votre véhicule
              </h3>
              
              {/* Image du véhicule */}
              <img 
                src={vehicle.image} 
                alt={vehicle.marque} 
                style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 10, marginBottom: 16 }}
              />
              
              {/* Nom du véhicule */}
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 18, fontWeight: 700 }}>
                {vehicle.marque} <span style={{ color: 'var(--accent)' }}>{vehicle.modele}</span>
              </div>
              
              {/* Caractéristiques */}
              <div style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
                {vehicle.categorie} · {vehicle.annee}
              </div>
              
              <div className="divider"/>
              
              {/* Tarif journalier */}
              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Tarif journalier
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontSize: 24, fontWeight: 800, color: 'var(--accent)' }}>
                {vehicle.tarifJour} TND
                <span style={{ fontSize: 13, color: 'var(--text-muted)', fontFamily: 'var(--font-body)' }}>
                  /jour
                </span>
              </div>

              {/* Détail du prix si disponible */}
              {price && (
                <>
                  <div className="divider"/>
                  <div className="price-breakdown">
                    <div className="pb-row">
                      <span>{vehicle.tarifJour} × {price.jours} jours</span>
                      <span>{price.base} TND</span>
                    </div>
                    
                    {price.frais > 0 && (
                      <div className="pb-row">
                        <span>Frais One Way (15%)</span>
                        <span>+{price.frais} TND</span>
                      </div>
                    )}
                    
                    {price.reduction > 0 && (
                      <div className="pb-row" style={{ color: '#10b981' }}>
                        <span>Smart Relocation</span>
                        <span>-{price.reduction} TND</span>
                      </div>
                    )}
                    
                    <div className="pb-row pb-total">
                      <span>Total</span>
                      <span>{price.total} TND</span>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}