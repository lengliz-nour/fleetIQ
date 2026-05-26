import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { CreditCard, Lock, CheckCircle, AlertCircle, Star, Shield, ArrowLeft } from 'lucide-react';
import { paymentService } from '../services/paymentService';
import { useAuth } from '../context/AuthContext';
import './Payment.css';

// ═══════════════════════════════════════════════════════════════════════════════
// FONCTION DE VALIDATION DU FORMULAIRE CARTE BANCAIRE
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Valide les champs du formulaire de carte bancaire.
 * @param {Object} form - Données du formulaire
 * @returns {Object} Dictionnaire d'erreurs (vide si valide)
 */
function validate(form) {
  const errors = {};
  
  const digits = form.cardNumber.replace(/\s/g, '');
  if (digits.length < 16) {
    errors.cardNumber = 'Numéro de carte invalide (16 chiffres requis)';
  }
  
  if (!form.cardName.trim()) {
    errors.cardName = 'Nom du titulaire requis';
  }
  
  const [mm, yy] = (form.expiry || '').split('/');
  const now = new Date();
  const expYear = 2000 + parseInt(yy || '0');
  const expMonth = parseInt(mm || '0');
  
  if (!mm || !yy || expYear < now.getFullYear() || 
      (expYear === now.getFullYear() && expMonth < now.getMonth() + 1)) {
    errors.expiry = "Date d'expiration invalide";
  }
  
  if ((form.cvv || '').length < 3) {
    errors.cvv = 'CVV invalide';
  }
  
  return errors;
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL : PAGE DE PAIEMENT
// ═══════════════════════════════════════════════════════════════════════════════

/**
 * Page de paiement pour finaliser une réservation.
 * Gère la simulation de paiement (carte, espèces, virement) et le calcul des points de fidélité.
 * @returns {JSX.Element|null}
 */
export default function Payment() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  
  const { reservation, vehicle, price } = state || {};

  const [method, setMethod] = useState('card');
  const [form, setForm] = useState({
    cardNumber: '',
    cardName: '',
    expiry: '',
    cvv: ''
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);

  if (!reservation) {
    navigate('/vehicles');
    return null;
  }

  const set = (champ, valeur) => {
    setForm(f => ({ ...f, [champ]: valeur }));
    if (errors[champ]) {
      setErrors(e => ({ ...e, [champ]: '' }));
    }
  };

  const formatCard = (valeur) => {
    return valeur
      .replace(/\D/g, '')
      .replace(/(\d{4})/g, '$1 ')
      .trim()
      .slice(0, 19);
  };

  const formatExpiry = (valeur) => {
    return valeur
      .replace(/\D/g, '')
      .replace(/(\d{2})(\d)/, '$1/$2')
      .slice(0, 5);
  };

  const pointsEarned = price?.total ? Math.floor(price.total * 0.1) : 0;
  const userPoints = user?.fidelite?.points || 0;

  // ─── SOUMISSION DU PAIEMENT ───────────────────────────────────────────────
  const handlePay = async (e) => {
    e.preventDefault();
   
    if (method === 'card') {
      const errs = validate(form);
      if (Object.keys(errs).length) {
        setErrors(errs);
        return;
      }
    }
   
    const methodeMap = {
      card:     'carte',
      cash:     'especes',
      transfer: 'virement',
    };
   
    setLoading(true);
   
    try {
      await paymentService.processPayment({
        reservationId: reservation._id || reservation.id,
        methode:       methodeMap[method],
        montant:       price?.total,              // ✅ CORRIGÉ: montant envoyé au backend
      });

      // Synchroniser les points de fidélité depuis le serveur
      // (le backend a déjà crédité les points dans effectuerPaiement)
      await refreshUser();

      setStatus('success');
    } catch (err) {
      console.error('Paiement échoué:', err.response?.data || err.message);
      setStatus('error');
    } finally {
      setLoading(false);
    }
  };

  // ═══════════════════════════════════════════════════════════════════════════
  // ÉCRAN DE SUCCÈS
  // ═══════════════════════════════════════════════════════════════════════════
  if (status === 'success') {
    return (
      <div className="payment-page page-wrapper">
        <div className="container">
          <div className="payment-success fade-in">
            
            <div className="success-icon">
              <CheckCircle size={52} />
            </div>
            
            <h1 className="success-title">Paiement Confirmé !</h1>
            <p className="success-desc">
              Votre réservation est confirmée. Un email de confirmation vous a été envoyé.
            </p>

            <div className="success-details">
              <div className="sd-row">
                <span>Véhicule</span>
                <strong>{vehicle?.marque} {vehicle?.modele}</strong>
              </div>
              <div className="sd-row">
                <span>Départ</span>
                <strong>{reservation?.dateDeb}</strong>
              </div>
              <div className="sd-row">
                <span>Retour</span>
                <strong>{reservation?.dateFin || reservation?.DateFin}</strong>
              </div>
              <div className="sd-row">
                <span>Montant payé</span>
                <strong style={{ color: 'var(--primary)' }}>{price?.total} TND</strong>
              </div>
            </div>

            <div className="success-points">
              <Star size={16} style={{ color: '#FFD700' }} />
              <span>Vous gagnez <strong style={{ color: '#FFD700' }}>+{pointsEarned} points</strong> de fidélité !</span>
              <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                Total : {userPoints + pointsEarned} pts
              </span>
            </div>

            <div style={{ display: 'flex', gap: 12, justifyContent: 'center', flexWrap: 'wrap', marginTop: 24 }}>
              <button className="btn btn-primary btn-lg" onClick={() => navigate('/reservations')}>
                Voir mes réservations
              </button>
              <button className="btn btn-outline btn-lg" onClick={() => navigate('/vehicles')}>
                Nouvelle réservation
              </button>
            </div>
            
          </div>
        </div>
      </div>
    );
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // FORMULAIRE DE PAIEMENT
  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="payment-page page-wrapper">
      <div className="container">

        <button className="back-btn" onClick={() => navigate(-1)}>
          <ArrowLeft size={16} /> Retour
        </button>

        <h1 className="page-title">Finaliser le paiement</h1>
        <p className="page-subtitle">
          <Shield size={13} /> Paiement sécurisé — chiffrement 256 bits
        </p>

        {/* Indicateur d'étapes */}
        <div className="steps">
          {[
            { num: 1, label: 'Détails du trajet' },
            { num: 2, label: 'Vérification et confirmation' },
            { num: 3, label: 'Paiement' }
          ].map((etape) => (
            <div 
              key={etape.num}
              className={'step ' + (3 === etape.num ? 'active' : 3 > etape.num ? 'done' : '')}
            >
              <div className="step-num">{etape.num}</div>
              <span>{etape.label}</span>
            </div>
          ))}
        </div>

        <div className="payment-grid">
          
          <div>
            
            <div className="card method-card">
              <h3 className="payment-section-title">Mode de paiement</h3>
              <div className="method-tabs">
                {[
                  { id: 'card',     label: 'Carte bancaire' },
                  { id: 'transfer', label: 'Virement' },
                  { id: 'cash',     label: 'Espèces' },
                ].map(m => (
                  <button
                    key={m.id}
                    className={'method-tab ' + (method === m.id ? 'active' : '')}
                    onClick={() => setMethod(m.id)}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {method === 'card' && (
              <div className="card fade-in" style={{ marginTop: 16 }}>
                <h3 className="payment-section-title">
                  <CreditCard size={16} /> Détails de la carte
                </h3>
                
                <div className="mock-notice">
                  <AlertCircle size={13} /> Simulation — aucun paiement réel effectué.
                </div>

                <form onSubmit={handlePay} className="card-form">
                  
                  <div className="form-group">
                    <label className="form-label">Numéro de carte</label>
                    <input
                      className={'form-input card-num-input' + (errors.cardNumber ? ' input-error' : '')}
                      placeholder="1234 5678 9012 3456"
                      value={form.cardNumber}
                      onChange={e => set('cardNumber', formatCard(e.target.value))}
                      maxLength={19}
                    />
                    {errors.cardNumber && <span className="field-error">{errors.cardNumber}</span>}
                  </div>
                  
                  <div className="form-group">
                    <label className="form-label">Nom du titulaire</label>
                    <input
                      className={'form-input' + (errors.cardName ? ' input-error' : '')}
                      placeholder="JEAN DUPONT"
                      value={form.cardName}
                      onChange={e => set('cardName', e.target.value.toUpperCase())}
                    />
                    {errors.cardName && <span className="field-error">{errors.cardName}</span>}
                  </div>
                  
                  <div className="form-row3">
                    <div className="form-group">
                      <label className="form-label">Expiration</label>
                      <input
                        className={'form-input' + (errors.expiry ? ' input-error' : '')}
                        placeholder="MM/AA"
                        value={form.expiry}
                        onChange={e => set('expiry', formatExpiry(e.target.value))}
                        maxLength={5}
                      />
                      {errors.expiry && <span className="field-error">{errors.expiry}</span>}
                    </div>
                    <div className="form-group">
                      <label className="form-label">CVV</label>
                      <input
                        className={'form-input' + (errors.cvv ? ' input-error' : '')}
                        placeholder="123"
                        value={form.cvv}
                        onChange={e => set('cvv', e.target.value.replace(/\D/g, '').slice(0, 4))}
                        maxLength={4}
                      />
                      {errors.cvv && <span className="field-error">{errors.cvv}</span>}
                    </div>
                  </div>

                  <button 
                    type="submit" 
                    className="btn btn-primary btn-lg pay-btn" 
                    disabled={loading}
                  >
                    {loading ? (
                      <>
                        <span className="spinner spinner-white" /> 
                        Traitement en cours...
                      </>
                    ) : (
                      <>
                        <Lock size={15} /> Payer {price?.total} TND
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {method !== 'card' && (
              <div className="card fade-in" style={{ marginTop: 16 }}>
                <div className="alt-pay-info">
                  {method === 'transfer' && (
                    <>
                      <h3>Virement bancaire</h3>
                      <p>
                        Veuillez virer <strong>{price?.total} TND</strong> vers :<br />
                        IBAN : TN59 1234 0001 0123 4567 8901 2<br />
                        Référence : <strong>RES-{reservation.id?.toString().slice(-6).toUpperCase()}</strong>
                      </p>
                    </>
                  )}
                  {method === 'cash' && (
                    <>
                      <h3>Paiement en espèces</h3>
                      <p>
                        Payez <strong>{price?.total} TND</strong> directement à l'agence 
                        lors de la prise en charge du véhicule.
                      </p>
                    </>
                  )}
                </div>
                <button 
                  className="btn btn-primary btn-lg pay-btn" 
                  onClick={handlePay} 
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <span className="spinner spinner-white" /> Traitement...
                    </>
                  ) : (
                    'Confirmer la réservation'
                  )}
                </button>
              </div>
            )}

            {status === 'error' && (
              <div className="error-notice">
                <AlertCircle size={14} /> 
                Le paiement a échoué. Veuillez réessayer.
              </div>
            )}
            
          </div>

          <div className="payment-summary">
            <div className="card">
              
              <h3 className="payment-section-title">Récapitulatif</h3>
              
              {vehicle?.image && (
                <img 
                  src={vehicle.image} 
                  alt="" 
                  style={{ width: '100%', height: 140, objectFit: 'cover', borderRadius: 8, marginBottom: 16 }} 
                />
              )}
              
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 16 }}>
                {vehicle?.marque} {vehicle?.modele}
              </div>
              
              <div className="divider" />
              
              <div className="sum-row">
                <span>Tarif journalier</span>
                <span>{vehicle?.tarifJour} TND</span>
              </div>
              
              <div className="sum-row">
                <span>Durée</span>
                <span>{price?.jours || price?.days || 0} jour{(price?.jours || price?.days || 0) !== 1 ? 's' : ''}</span>
              </div>
              
              <div className="sum-row">
                <span>Prix de base</span>
                <span>{price?.base} TND</span>
              </div>
              
              {price?.frais > 0 && (
                <div className="sum-row">
                  <span>Frais one-way</span>
                  <span>{price?.frais} TND</span>
                </div>
              )}
              
              <div className="divider" />
              
              <div className="sum-row sum-total">
                <span>Total à payer</span>
                <span>{price?.total} TND</span>
              </div>

              <div className="sum-points">
                <Star size={13} style={{ color: '#FFD700' }} />
                <span>+{pointsEarned} points de fidélité à gagner</span>
              </div>

              <div className="secure-badge">
                <Lock size={12} /> Paiement sécurisé SSL
              </div>
              
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
