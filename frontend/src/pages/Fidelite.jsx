import { useState, useEffect } from 'react';
import { Star, Gift, Trophy, Zap, Lock, CheckCircle, TrendingUp, Award, Loader, Sparkles, HelpCircle, Calendar, ArrowRight, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { reservationService } from '../services/reservationService';
import { fideliteService } from '../services/fideliteService';
import { LoadingSpinner } from '../components/common/UI';
import './Fidelite.css';

// ═══════════════════════════════════════════════════════════════════════════════
// CONSTANTES — paliers de fidélité (5 NIVEAUX PREMIUM)
// ═══════════════════════════════════════════════════════════════════════════════

const TIERS = [
  {
    name: 'Bronze',
    min: 0, max: 199,
    color: '#cd7f32',
    bg: 'rgba(205, 127, 50, 0.06)',
    glow: 'rgba(205, 127, 50, 0.15)',
    description: 'Bienvenue dans l\'univers FleetIQ ! Gagnez des points à chaque location.',
    perks: ['Accès au programme de fidélité', 'Points sur chaque réservation', 'Offres exclusives membres'],
  },
  {
    name: 'Silver',
    min: 200, max: 499,
    color: '#c0c0c0',
    bg: 'rgba(192, 192, 192, 0.06)',
    glow: 'rgba(192, 192, 192, 0.15)',
    description: 'Membre régulier — profitez de privilèges et réductions sur nos modèles.',
    perks: ['5% de réduction permanente', 'Priorité de disponibilité', 'Support client prioritaire'],
  },
  {
    name: 'Gold',
    min: 500, max: 999,
    color: '#ffd700',
    bg: 'rgba(255, 215, 0, 0.06)',
    glow: 'rgba(255, 215, 0, 0.2)',
    description: 'Une expérience premium avec des services personnalisés d\'exception.',
    perks: ['10% de réduction permanente', 'Upgrade de catégorie (selon dispo)', 'Annulation flexible', 'Ligne d\'assistance dédiée'],
  },
  {
    name: 'Platinum',
    min: 1000, max: 1999,
    color: '#e5e4e2',
    bg: 'rgba(229, 228, 226, 0.08)',
    glow: 'rgba(229, 228, 226, 0.2)',
    description: 'Le summum du service FleetIQ, alliant confort absolu et exclusivité.',
    perks: ['15% de réduction permanente', 'Véhicule de remplacement garanti', 'Check-in ultra-prioritaire', 'Cadeau d\'anniversaire surprise'],
  },
  {
    name: 'Diamond',
    min: 2000, max: Infinity,
    color: '#b9f2ff',
    bg: 'rgba(185, 242, 255, 0.08)',
    glow: 'rgba(185, 242, 255, 0.25)',
    description: 'L\'expérience ultime et absolue. Des privilèges royaux sur-mesure.',
    perks: ['20% de réduction permanente', 'Livraison de véhicule à domicile', 'Assurance Tous Risques offerte', 'Support Concierge privé 24/7'],
  },
];

// Catalogue des récompenses (fallback)
const REWARDS_FALLBACK = [
  { id: 1, title: '1 Journée Gratuite', pointsNecessaires: 150, description: 'Échangez contre une journée de location offerte sur la gamme standard', available: true },
  { id: 2, title: 'Réduction de 20%', pointsNecessaires: 100,  description: 'Réduction de 20% sur le montant global de votre réservation', available: true },
  { id: 3, title: 'Surclassement VIP', pointsNecessaires: 80,  description: 'Passez à la catégorie supérieure sans frais additionnels', available: true },
  { id: 4, title: 'Option GPS Offerte', pointsNecessaires: 30,  description: 'Navigation GPS haute définition offerte sur votre trajet', available: true },
  { id: 5, title: 'Week-end Escapade', pointsNecessaires: 300,  description: '2 jours complets offerts sur une voiture Premium de votre choix', available: false },
  { id: 6, title: 'Journée en Tesla', pointsNecessaires: 250,  description: 'Un jour complet au volant de notre Tesla Model Y de prestige', available: false },
];

// Retourne le palier correspondant aux points
const getTier = (points) => TIERS.find(t => points >= t.min && points <= t.max) || TIERS[0];

// Retourne le prochain palier
const getNextTier = (points) => TIERS.find(t => t.min > points) || null;

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT TIER CARD (5 NIVEAUX)
// ═══════════════════════════════════════════════════════════════════════════════
function TierCard({ tier, isActive }) {
  return (
    <div 
      className={`fid-tier-card ${isActive ? 'active' : ''}`} 
      style={{
        '--tier-color': tier.color,
        '--tier-glow': tier.glow,
        '--tier-bg': tier.bg
      }}
    >
      <div className="fid-tier-card-inner">
        <div className="fid-tier-badge-glow" />
        
        {isActive && (
          <span className="fid-tier-active-badge">
            NIVEAU ACTUEL
          </span>
        )}

        <div className="fid-tier-icon-wrap">
          <Trophy size={20} className="tier-trophy-icon" style={{ color: tier.color }} />
        </div>

        <h3 className="fid-tier-name">{tier.name}</h3>
        
        <div className="fid-tier-range">
          {tier.min} {tier.max === Infinity ? '+' : `– ${tier.max}`} pts
        </div>

        <p className="fid-tier-card-desc">{tier.description}</p>

        <div className="fid-tier-card-divider" />

        <div className="fid-tier-perks">
          {tier.perks.map((perk, idx) => (
            <div key={idx} className="fid-tier-perk-row">
              <CheckCircle size={13} className="perk-check" style={{ color: tier.color }} />
              <span>{perk}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT REWARD CARD
// ═══════════════════════════════════════════════════════════════════════════════
function RewardCard({ reward, userPoints, onRedeem, redeeming }) {
  const cost = reward.pointsNecessaires;
  const canRedeem = userPoints >= cost && reward.available;
  
  return (
    <div className={`fid-reward-card ${!reward.available ? 'locked' : ''} ${canRedeem ? 'redeemable' : ''}`}>
      <div className="fid-reward-card-inner">
        <div className="fid-reward-badge-glow" />
        
        {!reward.available && (
          <div className="fid-reward-lock">
            <Lock size={13}/>
          </div>
        )}
        
        <div className="fid-reward-title">{reward.title}</div>
        <p className="fid-reward-desc">{reward.description}</p>
        
        <div className="fid-reward-meta-row">
          <div className="fid-reward-cost">
            <span className="star-icon"><Star size={13} fill="currentColor"/></span>
            <span className="cost-num">{cost}</span>
            <span className="cost-unit">points</span>
          </div>
          
          {reward.available ? (
            <button
              className={`fid-reward-btn ${canRedeem ? 'btn-redeem-active' : 'btn-redeem-disabled'}`}
              disabled={!canRedeem || redeeming}
              onClick={() => canRedeem && onRedeem(reward)}
            >
              {redeeming ? (
                <><Loader size={12} className="spin"/> En cours</>
              ) : canRedeem ? (
                <><Gift size={12}/> Échanger</>
              ) : (
                <><Lock size={12}/> {cost - userPoints} pts restants</>
              )}
            </button>
          ) : (
            <span className="fid-reward-soon">Bientôt disponible</span>
          )}
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT PRINCIPAL
// ═══════════════════════════════════════════════════════════════════════════════
export default function Fidelite() {
  const { user, refreshUser } = useAuth();
  const [reservations, setReservations] = useState([]);
  const [redeemedMsg, setRedeemedMsg] = useState(null);
  const [errorMsg, setErrorMsg] = useState(null);
  const [loadingData, setLoadingData] = useState(true);
  const [redeemingId, setRedeemingId] = useState(null);
  const [rewards, setRewards] = useState(REWARDS_FALLBACK);

  const points = user?.points ?? user?.fidelite?.points ?? 0;
  const currentTier = getTier(points);
  const nextTier = getNextTier(points);
  const progressToNext = nextTier ? Math.min(((points - currentTier.min) / (nextTier.min - currentTier.min)) * 100, 100) : 100;

  useEffect(() => {
    const load = async () => {
      setLoadingData(true);
      try {
        await refreshUser();

        try {
          const fideliteData = await fideliteService.getMyFidelite();
          if (fideliteData?.data?.rewards) {
            setRewards(fideliteData.data.rewards);
          }
        } catch {
          // Fallback reward catalog remains active
        }

        try {
          const r = await reservationService.getMyReservations();
          setReservations(r.filter(x => x.statut === 'terminee').slice(0, 5));
        } catch {
          // Non-critical
        }
      } catch {
        // Silent error
      } finally {
        setLoadingData(false);
      }
    };
    load();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleRedeem = async (reward) => {
    setRedeemingId(reward.id);
    setErrorMsg(null);
    try {
      const result = await fideliteService.echangerRecompense(reward.id);
      await refreshUser();
      setRedeemedMsg(result.message || `"${reward.title}" échangé avec succès ! Retrouvez votre code par email.`);
      setTimeout(() => setRedeemedMsg(null), 5000);
    } catch (err) {
      const msg = err.response?.data?.message || "Une erreur s'est produite lors de l'échange. Veuillez réessayer.";
      setErrorMsg(msg);
      setTimeout(() => setErrorMsg(null), 5000);
    } finally {
      setRedeemingId(null);
    }
  };

  if (loadingData) {
    return (
      <div className="fidelite-page dark-premium-theme">
        <div className="fid-loading-container">
          <LoadingSpinner text="Initialisation de votre espace fidélité premium..." />
        </div>
      </div>
    );
  }

  return (
    <div className="fidelite-page dark-premium-theme">
      {/* Halos lumineux en arrière-plan */}
      <div className="fid-bg-glow-1" />
      <div className="fid-bg-glow-2" />

      <div className="container fid-main-container">
        
        {/* En-tête */}
        <header className="fid-hero-header">
          <div className="fid-eyebrow">
            <Sparkles size={12} className="eyebrow-sparkle"/>
            <span>FleetIQ Club d'Élite</span>
          </div>
          <h1 className="fid-main-title">Espace Fidélité</h1>
          <p className="fid-main-subtitle">
            Louez des véhicules d'exception, cumulez des points et débloquez des privilèges sur-mesure de classe internationale.
          </p>
        </header>

        {/* Section 1 : Profil utilisateur et points */}
        <section className="fid-user-profile-glass">
          <div className="fid-user-profile-grid">
            
            {/* Colonne gauche : Profil de l'utilisateur */}
            <div className="fid-profile-details-col">
              <div 
                className="fid-avatar-ring" 
                style={{ 
                  '--accent': currentTier.color,
                  '--accent-glow': currentTier.glow 
                }}
              >
                <div className="fid-avatar-core">
                  {user?.prenom?.[0] || 'F'}{user?.nom?.[0] || 'I'}
                </div>
              </div>

              <div className="fid-profile-text">
                <div className="fid-profile-name">{user?.prenom} {user?.nom}</div>
                <div className="fid-profile-tier-pill" style={{ '--tier-color': currentTier.color, '--tier-bg': currentTier.bg }}>
                  <Award size={12}/>
                  <span>Membre {currentTier.name}</span>
                </div>
              </div>
            </div>

            {/* Colonne centre : Les points en format géant */}
            <div className="fid-points-metric-col">
              <div className="fid-points-heading">POINTS DISPONIBLES</div>
              <div className="fid-points-value-wrap">
                <span className="fid-points-number">{points.toLocaleString()}</span>
                <span className="fid-points-label">pts</span>
              </div>
            </div>

            {/* Colonne droite : Barre de progression premium */}
            <div className="fid-progress-metric-col">
              {nextTier ? (
                <div className="fid-progress-container-new">
                  <div className="fid-progress-label-row">
                    <span>Objectif <strong style={{ color: nextTier.color }}>{nextTier.name}</strong></span>
                    <span className="pts-left">encore <strong>{nextTier.min - points}</strong> pts</span>
                  </div>
                  <div className="fid-progress-track">
                    <div 
                      className="fid-progress-fill-new"
                      style={{ 
                        width: `${progressToNext}%`, 
                        background: `linear-gradient(90deg, ${currentTier.color}, ${nextTier.color})`,
                        boxShadow: `0 0 12px ${nextTier.color}44`
                      }}
                    />
                  </div>
                  <div className="fid-progress-footer-row">
                    <span className="current-pts">{points} points</span>
                    <span className="next-pts">{nextTier.min} points</span>
                  </div>
                </div>
              ) : (
                <div className="fid-max-unlocked-card">
                  <Sparkles size={16} style={{ color: '#b9f2ff' }} />
                  <div className="max-text">
                    <strong>NIVEAU MAXIMUM DÉBLOQUÉ</strong>
                    <p>Vous possédez le statut Diamond d'élite. Profitez de privilèges exclusifs absolus.</p>
                  </div>
                </div>
              )}
            </div>

          </div>

          {/* Bloc d'avantages rapides en bas du profil */}
          <div className="fid-current-tier-benefits-bar">
            <div className="benefits-title-wrap">
              <Zap size={14} className="benefits-icon" />
              <span>Avantages Actifs :</span>
            </div>
            <div className="benefits-pills-row">
              {currentTier.perks.map((perk, i) => (
                <span key={i} className="benefit-pill">✓ {perk}</span>
              ))}
            </div>
          </div>
        </section>

        {/* Section 2 : Les 5 niveaux de fidélité */}
        <section className="fid-section-block">
          <div className="section-header-wrap">
            <Trophy size={18} className="sec-icon"/>
            <h2>Grille des Niveaux d'Élite</h2>
          </div>
          <p className="section-intro-desc">
            Chaque niveau vous confère de nouveaux droits exclusifs et des réductions permanentes sur votre flotte préférée.
          </p>

          <div className="fid-5tiers-grid">
            {TIERS.map(t => (
              <TierCard key={t.name} tier={t} isActive={currentTier.name === t.name} />
            ))}
          </div>
        </section>

        {/* Section 3 : Catalogue de récompenses */}
        <section className="fid-section-block">
          <div className="section-header-wrap">
            <Gift size={18} className="sec-icon"/>
            <h2>Catalogue des Récompenses</h2>
          </div>
          <p className="section-intro-desc">
            Échangez instantanément vos points cumulés contre des services exclusifs et des journées de location gratuites.
          </p>

          {/* Messages de validation */}
          {redeemedMsg && (
            <div className="fid-alert-msg success">
              <CheckCircle size={16} />
              <span>{redeemedMsg}</span>
            </div>
          )}

          {errorMsg && (
            <div className="fid-alert-msg error">
              <AlertTriangle size={16} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="fid-rewards-grid-premium">
            {rewards.map(r => (
              <RewardCard 
                key={r.id} 
                reward={r} 
                userPoints={points} 
                onRedeem={handleRedeem}
                redeeming={redeemingId === r.id}
              />
            ))}
          </div>
        </section>

        {/* Section 4 : Historique et FAQ sur 2 colonnes */}
        <div className="fid-two-cols-section">
          
          {/* Colonne Gauche : Historique */}
          <section className="fid-column-block">
            <div className="section-header-wrap">
              <Calendar size={18} className="sec-icon"/>
              <h3>Historique des Points</h3>
            </div>
            
            {reservations.length === 0 ? (
              <div className="fid-glass-empty-card">
                <Star size={24} className="empty-star" />
                <p>Aucun point cumulé pour le moment. Réservez votre premier véhicule pour démarrer !</p>
              </div>
            ) : (
              <div className="fid-glass-history-list">
                {reservations.map((r, i) => {
                  const pts = Math.floor((r.prixTotal || 0) / 10);
                  const uid = r._id || r.id;
                  return (
                    <div key={uid || i} className="fid-history-glass-row">
                      <div className="row-icon-circle">
                        <Star size={13} fill="#ffd700" style={{ color: '#ffd700' }} />
                      </div>
                      <div className="row-info-block">
                        <div className="row-vehicle-title">
                          {r.vehicle?.marque} {r.vehicle?.modele}
                        </div>
                        <div className="row-subtext">
                          Location complétée · Réf #{String(uid).slice(-6)}
                        </div>
                      </div>
                      <div className="row-points-badge">+{pts} pts</div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Colonne Droite : Comment ça marche */}
          <section className="fid-column-block">
            <div className="section-header-wrap">
              <HelpCircle size={18} className="sec-icon"/>
              <h3>Comment ça marche ?</h3>
            </div>
            <div className="fid-faq-glass-grid">
              {[
                { q: "Comment cumuler des points ?", a: "Vous accumulez automatiquement 1 point pour chaque tranche de 10 TND dépensés lors de vos locations finalisées." },
                { q: "Les points expirent-ils ?", a: "Pas du tout ! Vos points d'élite restent crédités à vie et s'accumulent sans aucune date limite d'utilisation." },
                { q: "Comment monter en grade ?", a: "Votre statut est mis à jour en temps réel dès que vous franchissez les seuils de points requis (Bronze, Silver, Gold, Platinum, Diamond)." },
                { q: "Comment profiter de ma récompense ?", a: "Dès l'échange validé, un code de réduction unique est généré et vous est envoyé par email. Saisissez-le dans l'onglet de paiement." }
              ].map((faq, i) => (
                <div key={i} className="fid-faq-glass-card">
                  <div className="faq-q">{faq.q}</div>
                  <div className="faq-a">{faq.a}</div>
                </div>
              ))}
            </div>
          </section>

        </div>

      </div>
    </div>
  );
}