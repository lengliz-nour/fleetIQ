/**
 * ==============================================================================
 * FICHIER : pages/RequestAdmin.jsx
 * RÔLE    : Page de Demande d'accès Administrateur d'Agence - Refonte Visuelle
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Building2, User, Mail, Lock, Phone, MessageSquare, CheckCircle, ArrowLeft, ChevronDown } from 'lucide-react';
import api from '../services/api';

const styles = `
  @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap');

  .ra-root {
    min-height: calc(100vh - 72px);
    margin-top: 72px;
    display: flex;
    background: #ffffff;
    font-family: 'Inter', sans-serif;
  }

  /* ── Left panel (INFO) ── */
  .ra-left {
    width: 42%;
    background: linear-gradient(135deg, #f0f7ff 0%, #e0f2fe 50%, #d0e7ff 100%); /* Magnifique dégradé bleu très clair et pastel */
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    align-items: flex-start; /* Aligné à gauche */
    padding: 64px 44px 40px;
    position: relative;
    overflow: hidden;
    color: #0f172a; /* Texte foncé pour un contraste et une lisibilité parfaits */
  }

  .ra-left::before {
    content: '';
    position: absolute;
    width: 520px; height: 520px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.9) 0%, transparent 70%);
    top: -120px; left: -120px;
    pointer-events: none;
  }
  .ra-left::after {
    content: '';
    position: absolute;
    width: 380px; height: 380px;
    border-radius: 50%;
    background: radial-gradient(circle, rgba(255, 255, 255, 0.6) 0%, transparent 70%);
    bottom: -80px; right: -80px;
    pointer-events: none;
  }

  .ra-left-body {
    position: relative; z-index: 1;
    margin-top: auto; /* Centrage vertical */
    margin-bottom: auto;
    transform: translateY(-45px); /* Décale le bloc vers le haut avec élégance */
    display: flex;
    flex-direction: column;
    align-items: flex-start; /* Aligné à gauche */
    text-align: left; /* Aligné à gauche */
    width: 100%;
  }
  .ra-left-body h2 {
    font-size: 48px; /* Grande taille préservée */
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 20px; /* Marges à gauche */
    line-height: 1.25;
    letter-spacing: -1.2px;
    text-align: left;
    max-width: 440px;
  }
  .ra-left-body h2 em {
    font-style: normal;
    background: linear-gradient(90deg, #2563eb, #3b82f6); /* Dégradé bleu roi éclatant */
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
  }
  .ra-left-body p {
    color: #334155;
    font-size: 17px; /* Grande taille préservée */
    line-height: 1.6;
    margin: 0 0 40px; /* Marges à gauche */
    text-align: left;
    max-width: 380px;
  }

  .ra-steps {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 24px;
    width: 100%;
  }
  .ra-step {
    display: flex;
    flex-direction: row; /* Horizontal (numéro à gauche, texte à droite) */
    align-items: flex-start;
    text-align: left;
    gap: 16px;
    max-width: 380px;
  }
  .ra-step-num {
    width: 36px; height: 36px;
    border-radius: 10px;
    background: rgba(37, 99, 235, 0.08);
    border: 1.5px solid rgba(37, 99, 235, 0.18);
    display: flex; align-items: center; justify-content: center;
    font-size: 14px; font-weight: 700;
    color: #2563eb;
    flex-shrink: 0;
  }
  .ra-step-text strong {
    display: block;
    color: #0f172a;
    font-size: 16.5px;
    font-weight: 700;
    margin-bottom: 4px;
  }
  .ra-step-text span {
    font-size: 14px;
    color: #475569;
    line-height: 1.45;
  }

  .ra-left-footer {
    color: #64748b;
    font-size: 12px;
    position: relative; z-index: 1;
    margin-top: 30px;
    text-align: left; /* Aligné à gauche */
  }

  /* ── Right panel (FORM) ── */
  .ra-right {
    flex: 1.25;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 40px;
    background: #ffffff;
    overflow-y: auto;
  }

  .ra-card {
    width: 100%;
    max-width: 480px;
  }

  .ra-card-header {
    margin-bottom: 24px;
  }
  .ra-card-header h1 {
    font-size: 28px;
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 6px;
    letter-spacing: -0.5px;
  }
  .ra-card-header p {
    font-size: 13.5px;
    color: #64748b;
    margin: 0;
  }

  /* Fields */
  .ra-grid2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
    margin-bottom: 15px;
  }
  .ra-field {
    margin-bottom: 15px;
  }
  .ra-label {
    display: flex;
    align-items: center;
    gap: 5px;
    font-size: 10.5px;
    font-weight: 700;
    color: #475569;
    margin-bottom: 6px;
    letter-spacing: 0.5px;
    text-transform: uppercase;
  }
  .ra-input-wrap {
    position: relative;
  }
  .ra-input-icon {
    position: absolute;
    left: 12px; top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    display: flex; align-items: center;
    pointer-events: none;
  }
  .ra-input {
    width: 100%;
    padding: 9px 12px 9px 36px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 13.5px;
    font-family: 'Inter', sans-serif;
    background: #fff;
    color: #0f172a;
    box-sizing: border-box;
    transition: all 0.2s ease;
    outline: none;
    height: 42px;
  }
  .ra-input:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
  }
  .ra-input::placeholder { color: #94a3b8; }

  .ra-select-wrap {
    position: relative;
  }
  .ra-select {
    width: 100%;
    padding: 9px 36px 9px 36px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 13.5px;
    font-family: 'Inter', sans-serif;
    background: #fff;
    color: #0f172a;
    appearance: none;
    cursor: pointer;
    outline: none;
    transition: all 0.2s ease;
    height: 42px;
  }
  .ra-select:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
  }
  .ra-select-chevron {
    position: absolute;
    right: 12px; top: 50%;
    transform: translateY(-50%);
    color: #94a3b8;
    pointer-events: none;
    display: flex;
  }

  .ra-textarea {
    width: 100%;
    padding: 9px 12px;
    border: 1.5px solid #e2e8f0;
    border-radius: 10px;
    font-size: 13.5px;
    font-family: 'Inter', sans-serif;
    background: #fff;
    color: #0f172a;
    resize: vertical;
    box-sizing: border-box;
    outline: none;
    transition: all 0.2s ease;
    min-height: 75px;
  }
  .ra-textarea:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
  }
  .ra-textarea::placeholder { color: #94a3b8; }

  .ra-divider {
    height: 1px;
    background: #f1f5f9;
    margin: 18px 0;
  }

  .ra-error {
    background: #fef2f2;
    border: 1px solid #fecaca;
    border-radius: 8px;
    padding: 8px 12px;
    margin-bottom: 14px;
    color: #dc2626;
    font-size: 13px;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .ra-submit {
    width: 100%;
    padding: 10px;
    background: #2563eb;
    color: #fff;
    border: none;
    border-radius: 10px;
    font-size: 14px;
    font-weight: 700;
    font-family: 'Inter', sans-serif;
    cursor: pointer;
    transition: all 0.2s ease;
    letter-spacing: 0.2px;
    margin-bottom: 14px;
    height: 42px;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .ra-submit:hover:not(:disabled) { background: #1d4ed8; transform: translateY(-1px); }
  .ra-submit:active:not(:disabled) { transform: translateY(0); }
  .ra-submit:disabled { background: #cbd5e1; cursor: not-allowed; }

  .ra-login-link {
    text-align: center;
    font-size: 13px;
    color: #64748b;
  }
  .ra-login-link a {
    color: #2563eb;
    font-weight: 700;
    text-decoration: none;
  }
  .ra-login-link a:hover { text-decoration: underline; }

  /* ── Success ── */
  .ra-success-root {
    min-height: calc(100vh - 72px);
    margin-top: 72px;
    display: flex;
    align-items: center;
    justify-content: center;
    background: #f8fafc;
    font-family: 'Inter', sans-serif;
  }
  .ra-success-card {
    text-align: center;
    padding: 40px 36px;
    background: #fff;
    border-radius: 20px;
    box-shadow: 0 10px 30px rgba(0,0,0,0.04);
    max-width: 440px;
    width: 90%;
  }
  .ra-success-icon {
    width: 60px; height: 60px;
    border-radius: 50%;
    background: #dcfce7;
    display: flex; align-items: center; justify-content: center;
    margin: 0 auto 20px;
  }
  .ra-success-card h2 {
    font-size: 24px;
    font-weight: 800;
    color: #0f172a;
    margin: 0 0 10px;
    letter-spacing: -0.5px;
  }
  .ra-success-card p {
    color: #64748b;
    font-size: 14px;
    line-height: 1.6;
    margin: 0 0 28px;
  }
  .ra-success-btn {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    padding: 11px 24px;
    background: #2563eb;
    color: #fff;
    border-radius: 10px;
    text-decoration: none;
    font-weight: 700;
    font-size: 13.5px;
    transition: all 0.2s ease;
  }
  .ra-success-btn:hover { background: #1d4ed8; }

  @media (max-width: 860px) {
    .ra-left { display: none; }
    .ra-right { padding: 32px 16px; }
  }
`;

export default function RequestAdmin() {
  const [agences, setAgences] = useState([]);
  const [form, setForm] = useState({ nom: '', prenom: '', email: '', motDePasse: '', telephone: '', agenceId: '', agenceNom: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState('');
  const [acceptConditions, setAcceptConditions] = useState(false);

  useEffect(() => {
    api.get('/agences').then(r => setAgences(r.data.data || [])).catch(() => {});
  }, []);

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleAgenceChange = (id) => {
    const ag = agences.find(a => a._id === id);
    set('agenceId', id);
    set('agenceNom', ag?.nom || '');
  };

  const submit = async () => {
    if (!form.nom || !form.prenom || !form.email || !form.motDePasse || !form.agenceId) {
      setError('Veuillez remplir tous les champs obligatoires'); return;
    }
    if (!acceptConditions) {
      setError("Veuillez accepter les conditions d'utilisation pour envoyer la demande"); return;
    }
    setLoading(true); setError('');
    try {
      await api.post('/auth/request-admin', form);
      setSuccess(true);
    } catch (e) {
      setError(e.response?.data?.message || "Erreur lors de l'envoi de la demande");
    } finally { setLoading(false); }
  };

  if (success) return (
    <>
      <style>{styles}</style>
      <div className="ra-success-root">
        <div className="ra-success-card">
          <div className="ra-success-icon"><CheckCircle size={34} color="#16a34a" /></div>
          <h2>Demande envoyée !</h2>
          <p>Votre demande d'accès admin a été transmise au super administrateur. Vous serez notifié une fois votre demande traitée.</p>
          <Link to="/login" className="ra-success-btn"><ArrowLeft size={16} /> Retour à la connexion</Link>
        </div>
      </div>
    </>
  );

  return (
    <>
      <style>{styles}</style>
      <div className="ra-root">

        {/* ── Left panel: INFO ── */}
        <div className="ra-left">
          <div className="ra-left-body">
            <h2>Rapide, Efficace<br />et <em>Productif.</em></h2>
            <p>Devenez gérant de votre agence et accédez à des outils professionnels de rebalancement de flotte, d'incidents et de réservation automatisés en temps réel.</p>

            <div className="ra-steps">
              {[
                ['01', 'Remplissez le formulaire', 'Informations personnelles et agence souhaitée.'],
                ['02', 'Validation par le super admin', 'Votre demande est examinée sous 24h.'],
                ['03', 'Accès accordé', 'Connectez-vous et gérez votre agence.'],
              ].map(([num, title, desc]) => (
                <div className="ra-step" key={num}>
                  <div className="ra-step-num">{num}</div>
                  <div className="ra-step-text">
                    <strong>{title}</strong>
                    <span>{desc}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ra-right-footer">© 2026 FleetIQ — Tous droits réservés</div>
        </div>

        {/* ── Right panel: FORM ── */}
        <div className="ra-right">
          <div className="ra-card">

            <div className="ra-card-header">
              <h1>Demande d'accès Admin</h1>
              <p>Rejoignez FleetIQ en tant que partenaire gérant</p>
            </div>

            {error && (
              <div className="ra-error">
                <span style={{fontSize:16}}>⚠</span> {error}
              </div>
            )}

            {/* Nom / Prénom */}
            <div className="ra-grid2">
              {[['Nom *', 'nom', 'text', <User size={14}/>], ['Prénom *', 'prenom', 'text', <User size={14}/>]].map(([label, key, type, icon]) => (
                <div key={key}>
                  <div className="ra-label">{label}</div>
                  <div className="ra-input-wrap">
                    <span className="ra-input-icon">{icon}</span>
                    <input className="ra-input" type={type} value={form[key]} onChange={e => set(key, e.target.value)} placeholder={label.replace(' *','')} />
                  </div>
                </div>
              ))}
            </div>

            {/* Email */}
            <div className="ra-field">
              <div className="ra-label"><Mail size={11}/> Email *</div>
              <div className="ra-input-wrap">
                <span className="ra-input-icon"><Mail size={14}/></span>
                <input className="ra-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="exemple@email.com" />
              </div>
            </div>

            {/* Mot de passe */}
            <div className="ra-field">
              <div className="ra-label"><Lock size={11}/> Mot de passe *</div>
              <div className="ra-input-wrap">
                <span className="ra-input-icon"><Lock size={14}/></span>
                <input className="ra-input" type="password" value={form.motDePasse} onChange={e => set('motDePasse', e.target.value)} placeholder="••••••••" />
              </div>
            </div>

            {/* Téléphone */}
            <div className="ra-field">
              <div className="ra-label"><Phone size={11}/> Téléphone</div>
              <div className="ra-input-wrap">
                <span className="ra-input-icon"><Phone size={14}/></span>
                <input className="ra-input" type="tel" value={form.telephone} onChange={e => set('telephone', e.target.value)} placeholder="+216 XX XXX XXX" />
              </div>
            </div>

            <div className="ra-divider" />

            {/* Agence */}
            <div className="ra-field">
              <div className="ra-label"><Building2 size={11}/> Agence demandée *</div>
              <div className="ra-select-wrap">
                <span className="ra-input-icon"><Building2 size={14}/></span>
                <select className="ra-select" value={form.agenceId} onChange={e => handleAgenceChange(e.target.value)}>
                  <option value="">— Choisir une agence —</option>
                  {agences.map(a => <option key={a._id} value={a._id}>{a.nom} — {a.ville}</option>)}
                </select>
                <span className="ra-select-chevron"><ChevronDown size={15}/></span>
              </div>
            </div>

            {/* Message */}
            <div className="ra-field" style={{marginBottom: 20}}>
              <div className="ra-label"><MessageSquare size={11}/> Message (optionnel)</div>
              <textarea
                className="ra-textarea"
                value={form.message}
                onChange={e => set('message', e.target.value)}
                rows={3}
                placeholder="Expliquez pourquoi vous demandez cet accès..."
              />
            </div>

            {/* Conditions d'utilisation */}
            <div className="ra-field" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
              <input 
                type="checkbox" 
                id="accept" 
                checked={acceptConditions} 
                onChange={(e) => setAcceptConditions(e.target.checked)} 
                style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#2563eb' }}
              />
              <label htmlFor="accept" style={{ fontSize: '13px', color: '#64748b', cursor: 'pointer', userSelect: 'none' }}>
                J'accepte les <span style={{ color: '#2563eb', fontWeight: 600 }}>conditions d'utilisation</span>
              </label>
            </div>

            <button className="ra-submit" onClick={submit} disabled={loading || !acceptConditions}>
              {loading ? 'Envoi en cours…' : 'Envoyer la demande →'}
            </button>

            <div className="ra-login-link">
              Déjà un compte ? <Link to="/login">Se connecter</Link>
            </div>

          </div>
        </div>

      </div>
    </>
  );
}
