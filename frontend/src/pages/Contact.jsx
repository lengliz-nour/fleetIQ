import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Car, Facebook, Twitter, Instagram, Youtube, Phone, Mail, MapPin } from 'lucide-react';
import './Contact.css';

/* ────────────────────────────────────────────────────────────
   Contact.jsx  —  Style "Kassapay"
   Reproduit l'image 2 :
   • hero banner avec titre centré
   • carte blanche flottante (2 colonnes : infos | formulaire)
   • section Google Maps
   • footer dark complet avec newsletter
 ──────────────────────────────────────────────────────────── */

const TOPICS = [
  'Réservation & disponibilité',
  'Modification ou annulation',
  'Problème avec un véhicule',
  'Facturation & paiement',
  "Devenir admin d'agence",
  'Partenariat',
  'Autre',
];

export default function Contact() {
  const [form, setForm] = useState({ nom: '', company: '', phone: '', email: '', sujet: '', message: '' });
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const submit = async () => {
    if (!form.nom || !form.email || !form.message) {
      setError('Veuillez remplir : nom, email et message.');
      return;
    }
    setLoading(true);
    setError('');
    await new Promise(r => setTimeout(r, 1400));
    setLoading(false);
    setSent(true);
  };

  const reset = () => {
    setSent(false);
    setForm({ nom: '', company: '', phone: '', email: '', sujet: '', message: '' });
  };

  return (
    <div className="contact-page">

      {/* ── HERO ──────────────────────────────────────── */}
      <section className="ct-hero">
        <div className="ct-hero-bg" />
        <div className="ct-hero-overlay" />
        <div className="ct-hero-content">
          <h1>Contactez-nous</h1>
          <p>FleetIQ est prêt à vous fournir la solution adaptée à vos besoins de mobilité.</p>
        </div>
      </section>

      {/* ── FLOATING CARD ─────────────────────────────── */}
      <div className="ct-card-wrap">
        <div className="ct-card">

          {/* Left: Get in touch */}
          <div className="ct-left">
            <h2>Nous contacter</h2>
            <p className="ct-left-sub">
              Notre équipe est disponible pour répondre à toutes vos questions.
            </p>

            <div className="ct-info-item">
              <div className="ct-info-icon"><MapPin size={20} /></div>
              <div>
                <div className="ct-info-title">Siège Principal</div>
                <div className="ct-info-value">12 Av. Habib Bourguiba<br />Tunis 1000, Tunisie</div>
              </div>
            </div>

            <div className="ct-info-item">
              <div className="ct-info-icon"><Mail size={20} /></div>
              <div>
                <div className="ct-info-title">Email</div>
                <div className="ct-info-value">
                  contact@fleetiq.tn<br />support@fleetiq.tn
                </div>
              </div>
            </div>

            <div className="ct-info-item">
              <div className="ct-info-icon"><Phone size={20} /></div>
              <div>
                <div className="ct-info-title">Téléphone</div>
                <div className="ct-info-value">
                  Tél : +216 71 000 000<br />Fax : +216 71 000 001
                </div>
              </div>
            </div>

            <div className="ct-socials-head">Suivez-nous sur les réseaux</div>
            <div className="ct-socials-row">
              <a href="#" className="ct-social-btn" aria-label="Facebook"><Facebook size={16} /></a>
              <a href="#" className="ct-social-btn" aria-label="Instagram"><Instagram size={16} /></a>
              <a href="#" className="ct-social-btn" aria-label="Twitter"><Twitter size={16} /></a>
              <a href="#" className="ct-social-btn" aria-label="YouTube"><Youtube size={16} /></a>
            </div>
          </div>

          {/* Right: Form */}
          <div className="ct-form-side">
            {sent ? (
              <div className="ct-success">
                <h3>Message envoyé !</h3>
                <p>Notre équipe vous répondra dans les 24 heures ouvrables. Merci de votre confiance.</p>
                <button className="ct-success-btn" onClick={reset}>Envoyer un autre message</button>
              </div>
            ) : (
              <>
                <div className="ct-form-title">Envoyez-nous un message</div>

                {error && <div className="ct-error">{error}</div>}

                <div className="ct-form-grid-2">
                  <div className="ct-field">
                    <label>Nom *</label>
                    <input className="ct-input" type="text" placeholder="Nom"
                      value={form.nom} onChange={e => set('nom', e.target.value)} />
                  </div>
                  <div className="ct-field">
                    <label>Entreprise</label>
                    <input className="ct-input" type="text" placeholder="Entreprise"
                      value={form.company} onChange={e => set('company', e.target.value)} />
                  </div>
                </div>

                <div className="ct-form-grid-2">
                  <div className="ct-field">
                    <label>Téléphone</label>
                    <input className="ct-input" type="tel" placeholder="+216 XX XXX XXX"
                      value={form.phone} onChange={e => set('phone', e.target.value)} />
                  </div>
                  <div className="ct-field">
                    <label>Email *</label>
                    <input className="ct-input" type="email" placeholder="Email"
                      value={form.email} onChange={e => set('email', e.target.value)} />
                  </div>
                </div>

                <div className="ct-field">
                  <label>Sujet</label>
                  <select className="ct-input" value={form.sujet} onChange={e => set('sujet', e.target.value)}
                    style={{ appearance: 'none' }}>
                    <option value="">Sélectionner</option>
                    {TOPICS.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>

                <div className="ct-field">
                  <label>Message *</label>
                  <textarea className="ct-input" placeholder="Message" rows="4"
                    value={form.message} onChange={e => set('message', e.target.value)} />
                </div>

                <button className="ct-submit-btn" onClick={submit} disabled={loading}>
                  {loading
                    ? <><span className="ct-spinner"></span>Envoi...</>
                    : 'Envoyer'}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── GOOGLE MAP ────────────────────────────────── */}
      <div className="ct-map-section">
        <iframe
          className="ct-map-frame"
          title="FleetIQ Tunis"
          src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3193.4!2d10.18!3d36.8!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x12fd337f5e7ef543%3A0xd671924e714a0275!2sTunis!5e0!3m2!1sfr!2stn!4v1700000000000!5m2!1sfr!2stn"
          allowFullScreen=""
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      </div>
    </div>
  );
}