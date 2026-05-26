/**
 * ==============================================================================
 * FICHIER : pages/Login.jsx
 * RÔLE    : Page de connexion (Login / Sign In) professionnelle et épurée
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, AlertCircle, Mail, Lock, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Login() {
  // ──────────────────────────────────────────────────────────────────────────
  // HOOKS ET CONTEXTE
  // ──────────────────────────────────────────────────────────────────────────
  const { login } = useAuth();     // Fonction de connexion depuis le contexte
  
  const getRoleDestination = (role) => {
    const normalizedRole = role?.toLowerCase?.();
    if (normalizedRole === 'superadmin') return '/superadmin';
    if (normalizedRole === 'admin') return '/admin';
    return '/vehicles';
  };
  
  const openDashboardTab = (path) => {
    // On ouvre directement la page du dashboard dans un nouvel onglet
    const tab = window.open(path, '_blank', 'noopener,noreferrer');
    if (!tab) return null;
    tab.focus?.();
    return tab;
  };


  // ──────────────────────────────────────────────────────────────────────────
  // ÉTATS DU COMPOSANT
  // ──────────────────────────────────────────────────────────────────────────
  const [form, setForm] = useState({ email: '', password: '' });  // Données du formulaire
  const [showPw, setShowPw] = useState(false);                     // Afficher/masquer le mot de passe
  const [rememberMe, setRememberMe] = useState(false);             // Se souvenir de moi
  const [loading, setLoading] = useState(false);                    // Indicateur de chargement
  const [error, setError] = useState('');                           // Message d'erreur

  // Met à jour un champ spécifique du formulaire
  const set = (champ, valeur) => setForm(f => ({ ...f, [champ]: valeur }));

  // ──────────────────────────────────────────────────────────────────────────
  // SOUMISSION DU FORMULAIRE
  // ──────────────────────────────────────────────────────────────────────────
  const handleSubmit = async (e) => {
    e.preventDefault();           // Empêche le rechargement de la page
    setError('');                 // Efface l'erreur précédente
    setLoading(true);             // Affiche l'indicateur de chargement
    // Ouvrir un nouvel onglet (dashboard) immédiatement pour éviter les bloqueurs de pop-up
    const roleFromStorage = (typeof localStorage !== 'undefined')
      ? (() => {
          try {
            const storedUser = JSON.parse(localStorage.getItem('AUTH_USER') || localStorage.getItem('AUTH_USER_KEY') || 'null');
            return storedUser?.role?.toLowerCase?.() || null;
          } catch { return null; }
        })()
      : null;

    const destination = (() => {
      // On utilisera la destination finale après login, ici on met un placeholder
      // (nécessaire uniquement pour que l'onglet soit autorisé)
      if (roleFromStorage) return getRoleDestination(roleFromStorage);
      return '/vehicles';
    })();

    const dashboardTab = openDashboardTab(destination);

    try {
      // Appel à l'API de connexion
      const data = await login({ email: form.email, password: form.password });
      const role = data.user?.role?.toLowerCase?.();
      const finalDestination = getRoleDestination(role);

      if (dashboardTab) {
        // Remplace la page dans l’onglet nouvellement ouvert
        dashboardTab.location.href = finalDestination;
      } else {
        window.open(finalDestination, '_blank', 'noopener,noreferrer');
      }

    } catch (err) {
      if (dashboardTab) dashboardTab.close();

      // Gestion des différents types d'erreurs
      if (err.message?.includes('pending') || err.status === 'pending') {
        setError("Votre demande est en attente d'approbation par le super admin.");
      } else if (err.message?.includes('rejected') || err.status === 'rejected') {
        setError("Votre demande a été rejetée. Contactez l'administrateur.");
      } else if (err.message?.includes('401') || err.response?.status === 401) {
        setError("Email ou mot de passe incorrect.");
      } else {
        setError(err.message || "Impossible de contacter le serveur. Réessayez plus tard.");
      }
    } finally {
      setLoading(false);          // Cache l'indicateur de chargement
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // REMPLISSAGE AUTOMATIQUE POUR LA DÉMONSTRATION (DÉMO)
  // ──────────────────────────────────────────────────────────────────────────
  const remplirDemo = (role) => {
    if (role === 'admin') {
      setForm({ email: 'admin.tunis@fleetiq.tn', password: 'admin123' });
    } else if (role === 'superadmin') {
      setForm({ email: 'superadmin@fleetiq.tn', password: 'admin123' });
    } else {
      setForm({ email: 'client@test.tn', password: 'test123' });
    }
  };

  // ──────────────────────────────────────────────────────────────────────────
  // AFFICHAGE DU COMPOSANT (DESIGN ÉPURÉ CENTRÉ)
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="login-centered-container page-wrapper">
      
      <div className="login-centered-card">
        
        {/* Logo de l'application supprimé */}

        {/* Titre & Sous-titre */}
        <div className="login-centered-title-wrap">
          <h1 className="login-centered-title">Welcome!</h1>
          <p className="login-centered-subtitle">Connectez-vous pour continuer sur votre espace</p>
        </div>

        {/* Message d'erreur */}
        {error && (
          <div className="auth-error" style={{ borderRadius: '12px' }}>
            <AlertCircle size={16} style={{ flexShrink: 0 }} />
            <span>{error}</span>
          </div>
        )}

        {/* Formulaire */}
        <form onSubmit={handleSubmit} className="auth-form" style={{ gap: '16px', marginBottom: '16px' }}>
          
          {/* Champ Email */}
          <div className="form-group">
            <label className="form-label">Adresse Email</label>
            <div className="pw-wrap">
              <input 
                type="email" 
                className="form-input" 
                placeholder="Ex: marie@exemple.com" 
                value={form.email}
                onChange={(e) => set('email', e.target.value)}
                autoComplete="email"
                style={{ paddingLeft: '40px', borderRadius: '12px', height: '52px' }}
                required
              />
              <Mail size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
            </div>
          </div>

          {/* Champ Mot de passe */}
          <div className="form-group">
            <label className="form-label">Mot de passe</label>
            <div className="pw-wrap">
              <input 
                type={showPw ? 'text' : 'password'} 
                className="form-input" 
                placeholder="Saisissez votre mot de passe" 
                value={form.password}
                onChange={(e) => set('password', e.target.value)}
                autoComplete="current-password"
                style={{ paddingLeft: '40px', paddingRight: '42px', borderRadius: '12px', height: '52px' }}
                required
              />
              <Lock size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              <button 
                type="button" 
                className="pw-toggle" 
                onClick={() => setShowPw(!showPw)}
                style={{ border: 'none', background: 'none', cursor: 'pointer' }}
              >
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>

          {/* Ligne Se souvenir de moi & Mot de passe oublié */}
          <div className="login-row-actions" style={{ marginTop: '4px', marginBottom: '8px' }}>
            <label className="login-checkbox-label">
              <input 
                type="checkbox" 
                checked={rememberMe} 
                onChange={(e) => setRememberMe(e.target.checked)}
                autoComplete="on"
                style={{ cursor: 'pointer' }}
              />
              Se souvenir de moi
            </label>
            <a href="#" className="login-forgot-link" onClick={(e) => { e.preventDefault(); alert("Fonctionnalité de réinitialisation en cours d'intégration."); }}>
              Mot de passe oublié ?
            </a>
          </div>

          {/* Bouton de connexion */}
          <button 
            type="submit" 
            className="btn btn-primary btn-lg auth-submit" 
            style={{ background: '#2563eb', border: 'none', borderRadius: '12px', height: '52px', fontWeight: 700 }}
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner spinner-white" />
                Connexion en cours...
              </>
            ) : (
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '8px', width: '100%' }}>
                Se connecter <ArrowRight size={18} />
              </span>
            )}
          </button>

        </form>

        {/* Lien vers Inscription */}
        <p className="auth-switch" style={{ marginTop: '28px' }}>
          Don't have an account? <Link to="/register" style={{ color: '#2563eb' }}>Create an account</Link>
        </p>

        {/* Lien vers Demande Administrateur */}
        <p className="auth-switch" style={{ marginTop: '16px', fontSize: '13.5px' }}>
          Vous êtes gérant d'agence ? <Link to="/request-admin" style={{ color: '#f59e0b', fontWeight: 'bold' }}>Demander un accès administrateur</Link>
        </p>

        {/* Section de Connexion Rapide (Utile pour la démonstration / jury) */}
        <div className="login-demo-section" style={{ marginTop: '28px' }}>
          <div className="login-demo-title">Connexion rapide</div>
          <div className="login-demo-grid">
            <button type="button" className="login-demo-pill" onClick={() => remplirDemo('client')}>
              Client
            </button>
            <button type="button" className="login-demo-pill" onClick={() => remplirDemo('admin')}>
              Admin
            </button>
            <button type="button" className="login-demo-pill" onClick={() => remplirDemo('superadmin')}>
              SuperAdmin
            </button>
          </div>
        </div>

      </div>

    </div>
  );
}
