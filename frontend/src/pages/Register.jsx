/**
 * ==============================================================================
 * FICHIER : pages/Register.jsx
 * RÔLE    : Page d'inscription utilisateur professionnelle avec design Split-Screen
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Car, AlertCircle, User, Mail, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import './Auth.css';

export default function Register() {
  const { register } = useAuth();        // Fonction d'inscription du contexte
  const navigate = useNavigate();        // Hook de navigation de React Router

  // --- ÉTATS DU FORMULAIRE ---
  const [form, setForm] = useState({
    nomComplet: '',
    email: '',
    password: '',
    confirmPassword: ''
  });
  
  const [showPw, setShowPw] = useState(false);       // Visibilité du mot de passe
  const [loading, setLoading] = useState(false);     // Chargement lors de la soumission
  const [error, setError] = useState('');            // Gestion des erreurs

  // Met à jour dynamiquement un champ du formulaire
  const set = (champ, valeur) => setForm(f => ({ ...f, [champ]: valeur }));

  // --- VALIDATION DU FORMULAIRE ---
  const validateForm = () => {
    // 1. Validation Nom complet (au moins Prénom + Nom)
    const nameParts = form.nomComplet.trim().split(/\s+/);
    if (!form.nomComplet.trim()) {
      setError('Le nom complet est requis.');
      return false;
    }
    if (nameParts.length < 2) {
      setError('Veuillez entrer votre prénom et votre nom (ex: Marie Dupont).');
      return false;
    }

    // 2. Validation Email
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(form.email)) {
      setError('Adresse email invalide.');
      return false;
    }

    // 3. Validation Mot de passe (min 6 caractères)
    if (form.password.length < 6) {
      setError('Le mot de passe doit contenir au moins 6 caractères.');
      return false;
    }

    // 4. Validation Confirmation Mot de passe
    if (form.password !== form.confirmPassword) {
      setError('Les mots de passe ne correspondent pas.');
      return false;
    }

    return true;
  };

  // --- SOUMISSION DE L'INSCRIPTION ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    // Validation préalable
    if (!validateForm()) return;

    setLoading(true);

    try {
      // Séparation intelligente du nom complet pour correspondre au schéma backend
      const nameParts = form.nomComplet.trim().split(/\s+/);
      const prenom = nameParts[0];
      const nom = nameParts.slice(1).join(' ') || 'Client';

      // Envoi de la requête API d'inscription
      await register({
        nom,
        prenom,
        email: form.email,
        password: form.password,
      });

      // Navigation vers le catalogue après succès
      navigate('/vehicles', { replace: true });
    } catch (err) {
      // Gestion des erreurs serveur courantes
      if (err.response?.status === 400) {
        if (err.response?.data?.message?.includes('Email')) {
          setError('Cet email est déjà utilisé. Veuillez vous connecter.');
        } else {
          setError(err.response?.data?.message || 'Données invalides.');
        }
      } else {
        setError(err.message || "L'inscription a échoué. Veuillez réessayer.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page auth-page-wide page-wrapper">

      {/* ─── PANNEAU GAUCHE : VISUEL ACCROCHEUR (PORSCHE EN ROUTE) ─── */}
      <div 
        className="auth-left" 
        style={{
          backgroundImage: 'url("https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1000&q=90")',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '48px',
          textAlign: 'center'
        }}
      >
        {/* Overlay sombre bleu premium (Dégradé bleu pour effet professionnel) */}
        <div 
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'linear-gradient(135deg, rgba(37, 99, 235, 0.4) 0%, rgba(15, 23, 42, 0.6) 100%)',
            zIndex: 1
          }} 
        />

        {/* Logo supprimé */}

        {/* Contenu textuel d'accroche centré */}
        <div className="al-content" style={{ zIndex: 2, position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <h2 className="al-title" style={{ fontSize: '2.5rem', fontWeight: 900, textTransform: 'uppercase', lineHeight: 1.1, color: '#ffffff', margin: '0 auto 1.2rem auto', textShadow: '0 4px 15px rgba(0, 0, 0, 0.6)' }}>
            LIBÉREZ LE VOYAGEUR<br />EN VOUS
          </h2>
          <p className="al-desc" style={{ fontSize: '1.05rem', color: 'rgba(255, 255, 255, 0.95)', marginTop: '0', marginBottom: '1.8rem', maxWidth: '420px', textShadow: '0 2px 8px rgba(0, 0, 0, 0.5)' }}>
            Rejoignez-nous aujourd'hui pour explorer une sélection d'exception de plus de 2000 véhicules et vivre une expérience de mobilité haut de gamme.
          </p>
          <Link 
            to="/vehicles" 
            className="btn-outline-white" 
            style={{ 
              display: 'inline-flex',
              padding: '12px 28px',
              borderRadius: '12px',
              border: '2px solid white',
              color: 'white',
              fontWeight: 700,
              textDecoration: 'none',
              transition: '0.3s'
            }}
            onMouseOver={(e) => {
              e.target.style.background = 'white';
              e.target.style.color = '#2563eb';
            }}
            onMouseOut={(e) => {
              e.target.style.background = 'transparent';
              e.target.style.color = 'white';
            }}
          >
            En savoir plus
          </Link>
        </div>

        {/* Pied de page du panneau gauche absolute au bas */}
        <div className="al-footer" style={{ zIndex: 2, position: 'absolute', bottom: '40px', left: '50%', transform: 'translateX(-50%)', width: '100%', color: 'rgba(255, 255, 255, 0.5)' }}>
          Rejoignez plus de 20 000 membres actifs
        </div>
      </div>

      {/* ─── PANNEAU DROIT : FORMULAIRE D'INSCRIPTION ÉPURÉ ─── */}
      <div className="auth-right">
        <div className="auth-form-wrap">
          
          <h1 className="auth-title">Créer un compte</h1>
          <p className="auth-subtitle">Créer un compte pour commencer votre voyage</p>

          {/* Affichage des erreurs de validation ou API */}
          {error && (
            <div className="auth-error">
              <AlertCircle size={16} /> {error}
            </div>
          )}

          {/* Formulaire */}
          <form onSubmit={handleSubmit} className="auth-form">
            
            {/* Nom Complet */}
            <div className="form-group">
              <label className="form-label">Nom complet *</label>
              <div className="pw-wrap">
                <input 
                  type="text" 
                  className="form-input" 
                  placeholder="Ex: Marie Dupont" 
                  value={form.nomComplet}
                  onChange={(e) => set('nomComplet', e.target.value)}
                  style={{ paddingLeft: '40px', borderRadius: '12px' }}
                  required
                />
                <User size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              </div>
            </div>

            {/* Adresse Email */}
            <div className="form-group">
              <label className="form-label">Adresse Email *</label>
              <div className="pw-wrap">
                <input 
                  type="email" 
                  className="form-input" 
                  placeholder="vous@exemple.com" 
                  value={form.email}
                  onChange={(e) => set('email', e.target.value)}
                  style={{ paddingLeft: '40px', borderRadius: '12px' }}
                  required
                />
                <Mail size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              </div>
            </div>

            {/* Mot de passe */}
            <div className="form-group">
              <label className="form-label">Mot de passe *</label>
              <div className="pw-wrap">
                <input 
                  type={showPw ? 'text' : 'password'} 
                  className="form-input" 
                  placeholder="Minimum 6 caractères" 
                  value={form.password}
                  onChange={(e) => set('password', e.target.value)}
                  style={{ paddingLeft: '40px', paddingRight: '42px', borderRadius: '12px' }}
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

            {/* Confirmer le mot de passe */}
            <div className="form-group">
              <label className="form-label">Confirmer le mot de passe *</label>
              <div className="pw-wrap">
                <input 
                  type="password" 
                  className="form-input" 
                  placeholder="Répétez votre mot de passe" 
                  value={form.confirmPassword}
                  onChange={(e) => set('confirmPassword', e.target.value)}
                  style={{ paddingLeft: '40px', borderRadius: '12px' }}
                  required
                />
                <Lock size={16} style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
              </div>
            </div>

            {/* Bouton de soumission */}
            <button 
              type="submit" 
              className="btn btn-primary btn-lg auth-submit" 
              style={{ background: '#2563eb', border: 'none', borderRadius: '12px', height: '48px', fontWeight: 700 }}
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner spinner-white" /> 
                  Création du compte...
                </>
              ) : (
                "S'inscrire"
              )}
            </button>
          </form>

          {/* Lien d'échange */}
          <p className="auth-switch">
            Déjà membre ? <Link to="/login" style={{ color: '#2563eb' }}>Se connecter</Link>
          </p>

        </div>
      </div>

    </div>
  );
}