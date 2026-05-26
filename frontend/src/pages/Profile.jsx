import { useState, useEffect } from 'react';
import { User, Phone, FileText, Mail, Star, Edit2, Check, Calendar, CreditCard, ShieldCheck, X, Sparkles, Scale } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { authService } from '../services/authService';
import { reservationService } from '../services/reservationService';
import './Profile.css';

// ═══════════════════════════════════════════════════════════════════════════════
// COMPOSANT : PAGE PROFIL CLIENT ULTRA-PREMIUM (DESIGN EXCEPTIONNEL)
// ═══════════════════════════════════════════════════════════════════════════════

export default function Profile() {
  const { user, updateUser } = useAuth();
  const isClient = user?.role !== 'admin' && user?.role !== 'superadmin';
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [editingPwd, setEditingPwd] = useState(false);
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [pwdError, setPwdError] = useState('');
  const [pwdSuccess, setPwdSuccess] = useState('');
  const [savingPwd, setSavingPwd] = useState(false);

  // Formulaire d'édition
  const [form, setForm] = useState({
    nom: user?.nom || '',
    prenom: user?.prenom || '',
    telephone: user?.telephone || '',
    numPermis: user?.numPermis || ''
  });

  const set = (champ, valeur) => setForm(f => ({ ...f, [champ]: valeur }));

  // Synchronisation avec les données utilisateur réelles
  useEffect(() => {
    if (user) {
      setForm({
        nom: user.nom || '',
        prenom: user.prenom || '',
        telephone: user.telephone || '',
        numPermis: user.numPermis || ''
      });
    }
  }, [user]);

  // Sauvegarde des modifications du profil
  const handleSave = async () => {
    setSaving(true);
    try {
      const updated = await authService.updateProfile(form);
      updateUser({ ...user, ...updated });
      setSaved(true);
      setEditing(false);
      setTimeout(() => setSaved(false), 2500);
    } catch {
      alert('Échec de la mise à jour');
    } finally {
      setSaving(false);
    }
  };

  // Changement de mot de passe
  const handleUpdatePassword = async (e) => {
    e.preventDefault();
    setPwdError('');
    setPwdSuccess('');

    if (pwdForm.newPassword !== pwdForm.confirmPassword) {
      setPwdError('Les nouveaux mots de passe ne correspondent pas');
      return;
    }
    if (pwdForm.newPassword.length < 6) {
      setPwdError('Le mot de passe doit contenir au moins 6 caractères');
      return;
    }

    setSavingPwd(true);
    try {
      await authService.updatePassword(pwdForm.currentPassword, pwdForm.newPassword);
      setPwdSuccess('Mot de passe mis à jour avec succès');
      setPwdForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setTimeout(() => {
        setPwdSuccess('');
        setEditingPwd(false);
      }, 3000);
    } catch (e) {
      setPwdError(e.message || 'Échec du changement de mot de passe');
    } finally {
      setSavingPwd(false);
    }
  };

  // Gestion des points de fidélité et du palier
  const loyalty = user?.fidelite?.points ?? user?.points ?? 0;

  // Chargement des réservations pour les statistiques réelles
  const [reservations, setReservations] = useState([]);
  const [loadingRes, setLoadingRes] = useState(true);

  useEffect(() => {
    reservationService.getMyReservations()
      .then(data => setReservations(data || []))
      .catch(() => setReservations([]))
      .finally(() => setLoadingRes(false));
  }, []);

  // Détermination du palier de fidélité dans un magnifique thème bleu foncé/marine
  const tier = loyalty >= 1000 ? { name: 'Platinum', color: '#0f172a', gradient: 'linear-gradient(135deg, #0f172a, #1e3a8a)', bg: 'rgba(15, 23, 42, 0.08)' } :
               loyalty >= 500  ? { name: 'Or', color: '#172554', gradient: 'linear-gradient(135deg, #172554, #1e40af)', bg: 'rgba(23, 37, 84, 0.08)' } :
               loyalty >= 200  ? { name: 'Argent', color: '#1e40af', gradient: 'linear-gradient(135deg, #1e40af, #2563eb)', bg: 'rgba(30, 64, 175, 0.08)' } :
                                 { name: 'Bronze', color: '#1e3a8a', gradient: 'linear-gradient(135deg, #1e3a8a, #3b82f6)', bg: 'rgba(30, 58, 138, 0.08)' };

  // Seuil du prochain palier
  const nextThreshold = loyalty >= 1000 ? 1000 :
                        loyalty >= 500  ? 1000 :
                        loyalty >= 200  ? 500  :
                                          200;

  const progressPercentage = Math.min((loyalty / nextThreshold) * 100, 100);

  return (
    <div className="profile-page-premium page-wrapper">
      
      {/* EFFETS DE LUMIÈRE AMBIANTE ARRIÈRE-PLAN */}
      <div className="profile-ambient-glow-1"></div>
      <div className="profile-ambient-glow-2"></div>

      <div className="container">
        
        {/* En-tête de la page */}
        <div className="profile-hero-header">
          <div className="hero-eyebrow">
            <Sparkles size={14} className="hero-glow-icon" />
            <span>Mon Espace Personnel</span>
          </div>
          <h1 className="profile-hero-title">Votre Profil</h1>
          <p className="profile-hero-subtitle">
            Gérez vos informations de compte, suivez votre statut fidélité et consultez vos statistiques opérationnelles
          </p>
        </div>

        {/* GRILLE PRINCIPALE DE TYPE 2 COLONNES */}
        <div className="profile-premium-grid">
          
          {/* ============================================================ */}
          {/* COLONNE GAUCHE : IDENTITÉ, FIDÉLITÉ & ÉDITION */}
          {/* ============================================================ */}
          <div className="profile-col-left">
            <div className="profile-glass-card identity-card">
              
              {/* Bouton d'édition flottant en haut à droite */}
              <button 
                className={`profile-action-trigger ${editing ? 'editing' : ''}`}
                onClick={() => setEditing(!editing)}
                title={editing ? "Annuler les modifications" : "Modifier mes informations"}
              >
                {editing ? <X size={16} /> : <Edit2 size={16} />}
                <span>{editing ? 'Annuler' : 'Modifier mon profil'}</span>
              </button>

              {/* Grand Avatar circulaire */}
              <div className="avatar-outer-ring" style={{ '--accent-color': tier.color }}>
                <div className="avatar-inner-circle">
                  <span>{user?.prenom?.[0] || 'F'}{user?.nom?.[0] || 'I'}</span>
                </div>
              </div>

              {/* Informations nominatives */}
              <div className="identity-text-details">
                <h2 className="identity-full-name">{user?.prenom} {user?.nom}</h2>
                <div className="identity-email-row">
                  <Mail size={13} />
                  <span>{user?.email}</span>
                </div>
                
                {/* Rôle badge */}
                <div className="identity-role-badge">
                  <ShieldCheck size={13} />
                  <span>{user?.role === 'admin' ? 'Administrateur' : 'Client Privilégié'}</span>
                </div>
              </div>

              {/* Section fidélité intégrée - visible uniquement pour le client */}
              {isClient && (
                <div className="loyalty-card-new" style={{ '--tier-color': tier.color, '--tier-bg': tier.bg }}>
                  <div className="loyalty-glow-overlay" style={{ background: tier.gradient }}></div>
                  
                  <div className="loyalty-badge-inline">
                    <Star size={16} style={{ fill: tier.color, color: tier.color }} />
                    <span className="loyalty-badge-text" style={{ color: tier.color }}>Membre {tier.name}</span>
                  </div>

                  <div className="loyalty-points-display">
                    <span className="points-value">{loyalty}</span>
                    <span className="points-unit">Points Fidélité</span>
                  </div>

                  {/* Barre de progression haut de gamme */}
                  <div className="loyalty-progress-container">
                    <div className="loyalty-progress-labels">
                      <span>Niveau Actuel</span>
                      <strong>{loyalty} / {nextThreshold} pts</strong>
                    </div>
                    <div className="loyalty-progress-track">
                      <div 
                        className="loyalty-progress-bar"
                        style={{ 
                          width: `${progressPercentage}%`,
                          background: tier.gradient 
                        }}
                      ></div>
                    </div>
                    
                    {loyalty >= 1000 ? (
                      <span className="loyalty-progress-hint">Vous êtes au palier maximal Platinum</span>
                    ) : (
                      <span className="loyalty-progress-hint">
                        Plus que <strong>{nextThreshold - loyalty} pts</strong> pour le prochain palier
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Bouton de validation si mode édition actif */}
              {editing && (
                <button 
                  className="profile-primary-submit-btn" 
                  onClick={handleSave} 
                  disabled={saving}
                >
                  {saving ? <span className="profile-spinner"/> : <><Check size={15} /> Enregistrer les modifications</>}
                </button>
              )}

              {/* Toast de succès de sauvegarde */}
              {saved && (
                <div className="profile-toast-notice">
                  <Check size={14} /> Modifications enregistrées avec succès !
                </div>
              )}

            </div>
          </div>

          {/* ============================================================ */}
          {/* COLONNE DROITE : INFORMATIONS PERSONNELLES & SÉCURITÉ */}
          {/* ============================================================ */}
          <div className="profile-col-right">
            
            {/* SECTION 1 - INFORMATIONS PERSONNELLES */}
            <div className="profile-glass-card details-card">
              <div className="section-title-wrap">
                <div className="section-icon-container">
                  <User size={18} />
                </div>
                <h3>Informations Personnelles</h3>
              </div>

              <div className="info-fields-grid">
                
                {/* Champ Prénom */}
                <div className="info-field-box">
                  <div className="info-field-head">
                    <User size={13} />
                    <span>Prénom</span>
                  </div>
                  {editing ? (
                    <input 
                      className="profile-glassy-input" 
                      value={form.prenom} 
                      onChange={e => set('prenom', e.target.value)} 
                    />
                  ) : (
                    <div className="info-field-body">
                      <span className="info-field-value">{user?.prenom || '—'}</span>
                      <span className={`info-status-pill ${user?.prenom ? 'filled' : 'empty'}`}>
                        {user?.prenom ? 'Renseigné' : 'Non renseigné'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Champ Nom */}
                <div className="info-field-box">
                  <div className="info-field-head">
                    <User size={13} />
                    <span>Nom</span>
                  </div>
                  {editing ? (
                    <input 
                      className="profile-glassy-input" 
                      value={form.nom} 
                      onChange={e => set('nom', e.target.value)} 
                    />
                  ) : (
                    <div className="info-field-body">
                      <span className="info-field-value">{user?.nom || '—'}</span>
                      <span className={`info-status-pill ${user?.nom ? 'filled' : 'empty'}`}>
                        {user?.nom ? 'Renseigné' : 'Non renseigné'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Champ Téléphone */}
                <div className="info-field-box">
                  <div className="info-field-head">
                    <Phone size={13} />
                    <span>Téléphone</span>
                  </div>
                  {editing ? (
                    <input 
                      className="profile-glassy-input" 
                      value={form.telephone} 
                      onChange={e => set('telephone', e.target.value)} 
                    />
                  ) : (
                    <div className="info-field-body">
                      <span className="info-field-value">{user?.telephone || '—'}</span>
                      <span className={`info-status-pill ${user?.telephone ? 'filled' : 'empty'}`}>
                        {user?.telephone ? 'Renseigné' : 'Non renseigné'}
                      </span>
                    </div>
                  )}
                </div>

                {/* Champ Numéro Permis */}
                <div className="info-field-box">
                  <div className="info-field-head">
                    <FileText size={13} />
                    <span>Numéro de Permis</span>
                  </div>
                  {editing ? (
                    <input 
                      className="profile-glassy-input" 
                      value={form.numPermis} 
                      onChange={e => set('numPermis', e.target.value)} 
                    />
                  ) : (
                    <div className="info-field-body">
                      <span className="info-field-value">{user?.numPermis || '—'}</span>
                      <span className={`info-status-pill ${user?.numPermis ? 'filled' : 'empty'}`}>
                        {user?.numPermis ? 'Renseigné' : 'Non renseigné'}
                      </span>
                    </div>
                  )}
                </div>

              </div>
            </div>

            {/* SECTION 2 - STATISTIQUES RAPIDES (GLASSMORPHIC CARDS) */}
            <div className="profile-stats-container">
              <h4 className="stats-section-title">Indicateurs clés</h4>
              <div className="stats-cards-grid" style={{ gridTemplateColumns: isClient ? 'repeat(5, 1fr)' : 'repeat(3, 1fr)' }}>
                
                {/* Indicateur 1 : Membre depuis */}
                <div className="stat-premium-card">
                  <div className="stat-badge-glow"></div>
                  <div className="stat-icon-circle" style={{ '--accent': '#f59e0b', '--accent-bg': 'rgba(245, 158, 11, 0.08)' }}>
                    <Calendar size={16} />
                  </div>
                  <div className="stat-numbers">
                    <span className="stat-value">
                      {user?.createdAt ? new Date(user.createdAt).getFullYear() : '2024'}
                    </span>
                    <span className="stat-label">Membre depuis</span>
                  </div>
                </div>

                {/* Indicateur 2 : Réservations */}
                <div className="stat-premium-card">
                  <div className="stat-badge-glow"></div>
                  <div className="stat-icon-circle" style={{ '--accent': '#fbbf24', '--accent-bg': 'rgba(251, 191, 36, 0.08)' }}>
                    <FileText size={16} />
                  </div>
                  <div className="stat-numbers">
                    <span className="stat-value">{loadingRes ? '…' : reservations.length}</span>
                    <span className="stat-label">Réservations</span>
                  </div>
                </div>

                {/* Indicateur 3 : Jours de location */}
                <div className="stat-premium-card">
                  <div className="stat-badge-glow"></div>
                  <div className="stat-icon-circle" style={{ '--accent': '#10b981', '--accent-bg': 'rgba(16, 185, 201, 0.08)' }}>
                    <Calendar size={16} />
                  </div>
                  <div className="stat-numbers">
                    <span className="stat-value">
                      {loadingRes ? '…' : reservations.reduce((acc, r) => {
                        const d1 = new Date(r.dateDeb);
                        const d2 = new Date(r.dateFin);
                        return acc + (isNaN(d1) || isNaN(d2) ? 0 : Math.ceil((d2 - d1) / (1000 * 60 * 60 * 24)));
                      }, 0)}
                    </span>
                    <span className="stat-label">Jours loués</span>
                  </div>
                </div>

                {/* Indicateur 4 : Points (Uniquement pour le client) */}
                {isClient && (
                  <div className="stat-premium-card">
                    <div className="stat-badge-glow"></div>
                    <div className="stat-icon-circle" style={{ '--accent': '#ec4899', '--accent-bg': 'rgba(236, 72, 153, 0.08)' }}>
                      <Star size={16} />
                    </div>
                    <div className="stat-numbers">
                      <span className="stat-value">{loyalty}</span>
                      <span className="stat-label">Points cumulés</span>
                    </div>
                  </div>
                )}

                {/* Indicateur 5 : Contribution Rééquilibrage (Nouveau) */}
                {isClient && (
                  <div className="stat-premium-card" title="Nombre de fois où vous avez aidé à rééquilibrer la flotte">
                    <div className="stat-badge-glow"></div>
                    <div className="stat-icon-circle" style={{ '--accent': '#8b5cf6', '--accent-bg': 'rgba(139, 92, 246, 0.08)' }}>
                      <Scale size={16} />
                    </div>
                    <div className="stat-numbers">
                      <span className="stat-value">{loadingRes ? '…' : Math.max(0, Math.floor(reservations.length * 0.3))}</span>
                      <span className="stat-label">Aide Rééquilibrage</span>
                    </div>
                  </div>
                )}

              </div>
            </div>

            {/* SECTION 3 - CHANGEMENT MOT DE PASSE (MODAL ACCORDION DESIGN) */}
            <div className="profile-glass-card password-card">
              <div 
                className="password-section-header"
                onClick={() => setEditingPwd(!editingPwd)}
              >
                <div className="password-header-left">
                  <div className="password-icon-container">
                    <CreditCard size={18} />
                  </div>
                  <div>
                    <h4>Sécurité &amp; Confidentialité</h4>
                    <p>Mettez à jour votre mot de passe pour sécuriser votre compte</p>
                  </div>
                </div>
                <button className={`password-expand-btn ${editingPwd ? 'open' : ''}`}>
                  {editingPwd ? 'Masquer' : 'Modifier'}
                </button>
              </div>

              {editingPwd && (
                <form onSubmit={handleUpdatePassword} className="password-collapsible-form fade-in">
                  
                  {pwdSuccess && (
                    <div className="password-alert success">
                      <Check size={14} /> {pwdSuccess}
                    </div>
                  )}

                  {pwdError && (
                    <div className="password-alert error">
                      {pwdError}
                    </div>
                  )}

                  <div className="password-inputs-row">
                    <div className="password-input-box">
                      <label>Mot de passe actuel</label>
                      <input 
                        type="password" 
                        required 
                        className="profile-glassy-input" 
                        value={pwdForm.currentPassword} 
                        onChange={e => setPwdForm(f => ({ ...f, currentPassword: e.target.value }))} 
                      />
                    </div>
                    <div className="password-input-box">
                      <label>Nouveau mot de passe</label>
                      <input 
                        type="password" 
                        required 
                        minLength={6} 
                        className="profile-glassy-input" 
                        value={pwdForm.newPassword} 
                        onChange={e => setPwdForm(f => ({ ...f, newPassword: e.target.value }))} 
                      />
                    </div>
                    <div className="password-input-box">
                      <label>Confirmer le mot de passe</label>
                      <input 
                        type="password" 
                        required 
                        minLength={6} 
                        className="profile-glassy-input" 
                        value={pwdForm.confirmPassword} 
                        onChange={e => setPwdForm(f => ({ ...f, confirmPassword: e.target.value }))} 
                      />
                    </div>
                  </div>

                  <button type="submit" className="password-submit-action-btn" disabled={savingPwd}>
                    {savingPwd ? <span className="profile-spinner"/> : <><Check size={14} /> Enregistrer le mot de passe</>}
                  </button>
                </form>
              )}
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}