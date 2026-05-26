import { Link } from 'react-router-dom';
import { Car, Phone, Mail, Facebook, Twitter, Instagram, Linkedin } from 'lucide-react';
import './Footer.css';

export default function Footer() {
  return (
    <footer className="footer">
      <div className="footer-main">
        <div className="container footer-grid">

          <div className="footer-brand">
            <div className="footer-logo">
              <div className="footer-logo-icon"><Car size={18} /></div>
              Fleet<span>IQ</span>
            </div>
            <p className="footer-brand-desc">
              FleetIQ · Location de voitures premium en Tunisie.
              Service disponible dans toutes les grandes villes depuis 2020.
            </p>
            <div className="footer-socials">
              {[Facebook, Twitter, Instagram, Linkedin].map((Icon, i) => (
                <a key={i} href="#" className="social-btn"><Icon size={15} /></a>
              ))}
            </div>
          </div>

          <div className="footer-links-section">
            <div className="footer-col">
              <h4 className="footer-col-title">Services</h4>
              <Link to="/vehicles" className="footer-link">Location Véhicule</Link>
              <a href="#" className="footer-link">Location Longue Durée</a>
              <a href="#" className="footer-link">Solutions Corporate</a>
              <a href="#" className="footer-link">Service Aéroport Tunis-Carthage</a>
            </div>
            <div className="footer-col">
              <h4 className="footer-col-title">Entreprise</h4>
              <Link to="/about" className="footer-link">À Propos</Link>
              <a href="#" className="footer-link">Carrières</a>
              <Link to="/agences" className="footer-link">Nos Agences</Link>
              <a href="#" className="footer-link">Blog & Insights</a>
              <a href="#" className="footer-link">Partenaires</a>
            </div>
            <div className="footer-col">
              <h4 className="footer-col-title">Support</h4>
              <a href="#" className="footer-link">Centre d'Aide</a>
              <Link to="/contact" className="footer-link">Contact</Link>
              <a href="#" className="footer-link">Annulation</a>
              <a href="#" className="footer-link">Assurance</a>
              <a href="#" className="footer-link">Sécurité</a>
            </div>
          </div>

          <div className="footer-contact-col">
            <h4 className="footer-col-title">Contact</h4>
            <div className="footer-contact-list">
              <div className="footer-contact-item">
                <Phone size={14} />
                <span>+216 71 000 000</span>
              </div>
              <div className="footer-contact-item">
                <Mail size={14} />
                <span>contact@fleetiq.tn</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="footer-newsletter">
        <div className="container footer-nl-inner">
          <div>
            <div className="fn-title">Newsletter FleetIQ</div>
            <div className="fn-sub">Offres spéciales et actualités dans votre boîte.</div>
          </div>
          <div className="fn-form">
            <input className="fn-input" type="email" placeholder="Votre adresse email" />
            <button className="btn-primary btn-sm">S'abonner</button>
          </div>
        </div>
      </div>

      <div className="footer-bottom">
        <div className="container footer-bottom-inner">
          <div className="fb-copy">© {new Date().getFullYear()} FleetIQ Tunisie. Tous droits réservés.</div>
          <div className="fb-links">
            <a href="#" className="fb-link">Confidentialité</a>
            <span>·</span>
            <a href="#" className="fb-link">CGU</a>
            <span>·</span>
            <a href="#" className="fb-link">Cookies</a>
          </div>
          <div className="fb-badges">
            {['Visa', 'MC', 'PayPal', 'D17'].map(b => (
              <div key={b} className="pay-badge">{b}</div>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
