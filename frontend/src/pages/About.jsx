import { Link } from 'react-router-dom';
import { Mail, Phone, Facebook, Twitter, Youtube, Instagram, ArrowRight, Target, Eye, Users, Calendar, Smile, Briefcase, Shield, Zap, Handshake, Lightbulb, Car, DollarSign, Clock, CheckCircle, Star } from 'lucide-react';
import './About.css';

/* ═══════════════════════════════════════════════════════════════
   About.jsx — Page À Propos de FleetIQ (Version Premium Complète)
   ═══════════════════════════════════════════════════════════════ */

/* ──────────────────────────────────────────────────────────────
   DONNÉES STATISTIQUES
   ────────────────────────────────────────────────────────────── */
const STATS = [
  { 
    num: '680+', 
    label: 'Clients de confiance', 
    icon: <Users size={28} />, 
    color: 'var(--blue)' 
  },
  { 
    num: '1354+', 
    label: 'Réservations effectuées', 
    icon: <Calendar size={28} />, 
    color: 'var(--orange)' 
  },
  { 
    num: '97%', 
    label: 'Taux de satisfaction', 
    icon: <Smile size={28} />, 
    color: 'var(--emerald)' 
  },
  { 
    num: '15+', 
    label: "Années d'expérience", 
    icon: <Briefcase size={28} />, 
    color: 'var(--indigo)' 
  },
];

/* ──────────────────────────────────────────────────────────────
   DONNÉES : NOS VALEURS
   ────────────────────────────────────────────────────────────── */
const VALUES = [
  {
    title: 'Transparence',
    desc: 'Aucun frais caché. Tous nos tarifs sont calculés de manière claire, juste et compréhensible dès le départ.',
    icon: <Shield size={30} />,
    color: 'var(--blue)'
  },
  {
    title: 'Innovation',
    desc: 'Grâce à notre technologie IA, nous réinventons la mobilité pour la rendre plus fluide et personnalisée.',
    icon: <Zap size={30} />,
    color: 'var(--orange)'
  },
  {
    title: 'Confiance',
    desc: 'Un partenariat solide avec nos clients basé sur la sécurité de nos véhicules et le respect de nos engagements.',
    icon: <Handshake size={30} />,
    color: 'var(--emerald)'
  },
  {
    title: 'Excellence',
    desc: 'Nous visons le plus haut niveau de qualité dans chacun de nos services pour vous garantir un trajet serein.',
    icon: <Lightbulb size={30} />,
    color: 'var(--indigo)'
  }
];

/* ──────────────────────────────────────────────────────────────
   DONNÉES : POURQUOI NOUS CHOISIR ?
   ────────────────────────────────────────────────────────────── */
const ADVANTAGES = [
  {
    title: 'Flotte diversifiée',
    desc: 'Plus de 2000 véhicules modernes et récents adaptés à tous vos besoins (citadines, SUV, utilitaires).',
    icon: <Car size={24} />
  },
  {
    title: 'Tarifs compétitifs',
    desc: 'Le meilleur rapport qualité-prix du marché avec des offres adaptées à votre budget.',
    icon: <DollarSign size={24} />
  },
  {
    title: 'Assistance 24/7',
    desc: 'Une équipe de support dévouée et disponible à chaque instant pour vous assister durant votre trajet.',
    icon: <Clock size={24} />
  },
  {
    title: 'Réservation facile en ligne',
    desc: 'Réservez votre véhicule idéal en quelques secondes de manière 100% digitale.',
    icon: <CheckCircle size={24} />
  }
];

/* ──────────────────────────────────────────────────────────────
   DONNÉES : TÉMOIGNAGES CLIENTS
   ────────────────────────────────────────────────────────────── */
const TESTIMONIALS = [
  {
    name: 'Anis Ben Salem',
    rating: 5,
    comment: "Une expérience de location exceptionnelle ! Le moteur de recommandation IA m'a proposé exactement le SUV adapté pour mon voyage à Tozeur. Flotte propre, service client impeccable.",
    image: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&q=80'
  },
  {
    name: 'Meriem Toumi',
    rating: 5,
    comment: "Très satisfaite de la transparence des prix et de la rapidité de réservation. L'assistance 24/7 a été super réactive lorsque j'ai voulu prolonger ma location de 2 jours.",
    image: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150&q=80'
  },
  {
    name: 'Yassine Khelifi',
    rating: 5,
    comment: "Le fait de pouvoir louer un véhicule récent avec un tarif aussi compétitif à Tunis est un vrai plus. L'application est fluide et extrêmement moderne. Je recommande à 100%.",
    image: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&q=80'
  }
];

export default function About() {
  return (
    <div className="about-page">

      {/* ═══════════════════════════════════════════════════════
         1. TOP BAR — Contacts et réseaux
         ═══════════════════════════════════════════════════════ */}
      <div className="ab-topbar">
        <div className="ab-topbar-inner">
          <div className="ab-topbar-contacts">
            <a href="mailto:contact@fleetiq.tn">
              <Mail size={14} /> contact@fleetiq.tn
            </a>
            <a href="tel:+21671000000">
              <Phone size={14} /> +216 71 000 000
            </a>
          </div>
          <div className="ab-topbar-socials">
            <a href="#" aria-label="Facebook"><Facebook size={14} /></a>
            <a href="#" aria-label="Twitter"><Twitter size={14} /></a>
            <a href="#" aria-label="YouTube"><Youtube size={14} /></a>
            <a href="#" aria-label="Instagram"><Instagram size={14} /></a>
          </div>
        </div>
      </div>

      {/* ═══════════════════════════════════════════════════════
         2. HERO SECTION — About Us Banner (Grande Image)
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-hero">
        <div className="ab-hero-bg" />
        <div className="ab-hero-overlay" />
        <div className="ab-hero-content">
          <div className="ab-breadcrumb">
            <Link to="/">Accueil</Link>
            <span className="ab-breadcrumb-sep">/</span>
            <span>À Propos</span>
          </div>
          <h1>À Propos de FleetIQ</h1>
          <p>La technologie de pointe au service d'une mobilité intelligente, flexible et responsable en Tunisie.</p>
          <a href="#discover" className="ab-hero-discover-btn">
            Découvrir <ArrowRight size={16} style={{ marginLeft: 6 }} />
          </a>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         3. SECTION STATISTIQUES — 4 Cartes Modernes
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-stats-section" id="discover">
        <div className="ab-container">
          <div className="ab-section-header">
            <span className="ab-eyebrow">FleetIQ en chiffres</span>
            <h2>Une confiance bâtie sur des performances concrètes</h2>
          </div>
          
          <div className="ab-stats-grid">
            {STATS.map((stat, idx) => (
              <div key={idx} className="ab-stat-card">
                <div className="ab-stat-card-icon" style={{ '--icon-color': stat.color }}>
                  {stat.icon}
                </div>
                <div className="ab-stat-card-content">
                  <div className="ab-stat-card-num">{stat.num}</div>
                  <div className="ab-stat-card-label">{stat.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         4. MISSION & VISION — 2 Colonnes Élégantes
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-mission-vision-section">
        <div className="ab-container">
          <div className="ab-mission-vision-grid">
            
            {/* Carte Vision */}
            <div className="ab-mv-card">
              <div className="ab-mv-card-icon vision-icon">
                <Eye size={32} />
              </div>
              <div className="ab-mv-card-body">
                <h3>Notre Vision</h3>
                <p className="ab-mv-subtitle">Inspirer le futur de la mobilité</p>
                <p>
                  Nous aspirons à devenir la référence absolue de la mobilité intelligente en Afrique du Nord. 
                  En unifiant intelligence artificielle et logistique de pointe, nous créons un écosystème où louer un véhicule 
                  devient un acte intuitif, durable et accessible à tous, tout en optimisant continuellement l'impact environnemental.
                </p>
              </div>
            </div>

            {/* Carte Mission */}
            <div className="ab-mv-card">
              <div className="ab-mv-card-icon mission-icon">
                <Target size={32} />
              </div>
              <div className="ab-mv-card-body">
                <h3>Notre Mission</h3>
                <p className="ab-mv-subtitle">Simplifier chaque déplacement</p>
                <p>
                  Notre mission est de simplifier et de révolutionner la location de véhicules grâce à notre algorithme de recommandation IA. 
                  Nous nous engageons à offrir à nos clients un parcours sans friction, des prix totalement transparents, 
                  ainsi qu'une flotte moderne et parfaitement équilibrée entre toutes nos agences.
                </p>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         5. NOS VALEURS — 4 Cartes Modernes
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-values-section">
        <div className="ab-container">
          <div className="ab-section-header">
            <span className="ab-eyebrow">Nos Valeurs</span>
            <h2>Les piliers fondamentaux de notre engagement</h2>
            <p className="ab-header-desc">
              Nous construisons la mobilité de demain sur des bases solides de transparence, d'innovation, d'excellence et de respect.
            </p>
          </div>

          <div className="ab-values-grid">
            {VALUES.map((val, idx) => (
              <div key={idx} className="ab-val-card">
                <div className="ab-val-icon-box" style={{ '--val-color': val.color }}>
                  {val.icon}
                </div>
                <h3>{val.title}</h3>
                <p>{val.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         6. POURQUOI NOUS CHOISIR ? — Avantages avec icônes
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-why-section">
        <div className="ab-container ab-why-grid">
          
          {/* Partie gauche : Texte & Illustration */}
          <div className="ab-why-text">
            <span className="ab-eyebrow">Pourquoi nous choisir ?</span>
            <h2>Une expérience de location conçue pour dépasser vos attentes</h2>
            <p className="ab-why-desc">
              Que ce soit pour un déplacement professionnel d'un jour, des vacances en famille ou une gestion de flotte d'entreprise à long terme, FleetIQ s'adapte à chacun de vos besoins avec une efficacité inégalée.
            </p>
            <div className="ab-why-image" style={{ backgroundImage: 'url("https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?w=800&q=80")' }} />
          </div>

          {/* Partie droite : Grille d'avantages */}
          <div className="ab-advantages-list">
            {ADVANTAGES.map((adv, idx) => (
              <div key={idx} className="ab-adv-item">
                <div className="ab-adv-icon">
                  {adv.icon}
                </div>
                <div className="ab-adv-content">
                  <h3>{adv.title}</h3>
                  <p>{adv.desc}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         7. TÉMOIGNAGES CLIENTS — Avis avec étoiles & avatars
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-testimonials-section">
        <div className="ab-container">
          <div className="ab-section-header">
            <span className="ab-eyebrow">Témoignages Clients</span>
            <h2>Ce que nos utilisateurs disent de nous</h2>
            <p className="ab-header-desc">
              Découvrez les retours d'expérience authentiques des clients qui utilisent FleetIQ au quotidien en Tunisie.
            </p>
          </div>

          <div className="ab-testimonials-grid">
            {TESTIMONIALS.map((test, idx) => (
              <div key={idx} className="ab-test-card">
                <div className="ab-test-rating">
                  {[...Array(test.rating)].map((_, i) => (
                    <Star key={i} size={16} fill="var(--orange)" color="var(--orange)" />
                  ))}
                </div>
                <p className="ab-test-comment">"{test.comment}"</p>
                <div className="ab-test-user">
                  <div className="ab-test-avatar" style={{ backgroundImage: `url(${test.image})` }} />
                  <div className="ab-test-meta">
                    <h4>{test.name}</h4>
                    <p>Client vérifié FleetIQ</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════
         8. SECTION CTA — Appel à l'action final (Pleine Largeur)
         ═══════════════════════════════════════════════════════ */}
      <section className="ab-cta-section">
        <div className="ab-cta-box">
          <div className="ab-cta-content">
            <h2>Discutons de vos besoins en mobilité</h2>
            <p>
              Nos équipes et notre moteur de recommandation IA sont disponibles 24h/24 et 7j/7 pour vous garantir le véhicule parfait, adapté à votre budget et à vos exigences.
            </p>
          </div>
          <Link to="/vehicles" className="ab-cta-button">
            Réserver maintenant <ArrowRight size={18} />
          </Link>
        </div>
      </section>

    </div>
  );
}