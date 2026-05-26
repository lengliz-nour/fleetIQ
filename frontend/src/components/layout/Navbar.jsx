import { useState, useRef, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Car, User, LogOut, Menu, X, LayoutDashboard, Sparkles, ChevronDown, Star, Crown, Calendar, AlertTriangle } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import './Navbar.css';

export default function Navbar() {
  const { user, logout, isAdmin } = useAuth();
  const location  = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [dropOpen, setDropOpen] = useState(false);
  const dropRef = useRef(null);
  const userRole = user?.role?.toLowerCase?.();

  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setDropOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setMenuOpen(false); }, [location.pathname]);

  const isActive = (path) =>
    path === '/' ? location.pathname === '/' : location.pathname === path || location.pathname.startsWith(path + '/');

  const handleLogout = () => {
    setDropOpen(false);
    setMenuOpen(false);
    logout();
  };

  const navLinks = [
    { to: '/',                   label: 'Accueil'         },
    { to: '/about',              label: 'À Propos'        },
    { to: '/vehicles',           label: 'Véhicules'       },
    { to: '/ai-recommendations',  label: 'Recommandations IA', icon: <Sparkles size={14}/> },
    { to: '/agences',            label: 'Agences'         },
    { to: '/contact',            label: 'Contact'         },
  ];

  return (
    <nav className="navbar">
      <div className="navbar-inner container">

        <Link to="/" className="navbar-logo">
          <div className="logo-icon"><Car size={18}/></div>
          Fleet<span className="logo-text-blue">IQ</span>
        </Link>

        <ul className="navbar-links">
          {navLinks.map(l => (
            <li key={l.to}>
              <Link to={l.to} className={'nav-link' + (isActive(l.to) ? ' active' : '')}>
                {l.icon}{l.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="navbar-actions">
          {user ? (
            <>
              <div className="user-menu" ref={dropRef}>
                <button className="user-btn" onClick={() => setDropOpen(o => !o)} aria-expanded={dropOpen}>
                  <div className="user-avatar">{user.prenom?.[0]}{user.nom?.[0]}</div>
                  <span className="user-name">{user.prenom} {user.nom}</span>
                  <ChevronDown size={13} className={'chevron' + (dropOpen ? ' open' : '')}/>
                </button>

                {dropOpen && (
                  <div className="user-dropdown">
                    <div className="dropdown-header">
                      <div className="dh-name">{user.prenom} {user.nom}</div>
                      <div className="dh-email">{user.email}</div>
                      <span className={'badge ' + (isAdmin ? 'badge-blue' : 'badge-green')} style={{ marginTop: 6, fontSize: 11 }}>
                        {isAdmin ? '⚡ Admin' : '✓ Client'}
                      </span>
                    </div>

                    <Link to="/profile" className="dropdown-item" onClick={() => setDropOpen(false)}>
                      <User size={14}/> Mon Profil
                    </Link>

                    {!isAdmin && (
                      <Link to="/fidelite" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <Star size={14}/> Fidélité & Points
                      </Link>
                    )}

                    {!isAdmin && (
                      <Link to="/reservations" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <Calendar size={14}/> Mes Réservations
                      </Link>
                    )}

                    {!isAdmin && (
                      <Link to="/incidents" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <AlertTriangle size={14}/> Incidents
                      </Link>
                    )}

                    {isAdmin && (
                      <Link to="/admin?standalone=true" target="_blank" rel="noopener noreferrer" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <LayoutDashboard size={14}/> Tableau de bord
                      </Link>
                    )}

                    {userRole === 'superadmin' && (
                      <Link to="/admin/smart-engine?standalone=true" target="_blank" rel="noopener noreferrer" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <Sparkles size={14}/> Smart Decision Engine
                      </Link>
                    )}

                    {userRole === 'superadmin' && (
                      <Link to="/superadmin?standalone=true" target="_blank" rel="noopener noreferrer" className="dropdown-item" onClick={() => setDropOpen(false)}>
                        <Crown size={14}/> Super Admin
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <button className="btn btn-logout btn-sm" onClick={handleLogout}>
                <LogOut size={14}/> Déconnexion
              </button>
            </>
          ) : (
            <div className="auth-btns">
              <Link to="/login" className="btn btn-ghost btn-sm">Connexion</Link>
              <Link to="/register" className="btn btn-primary btn-sm">S&apos;inscrire</Link>
            </div>
          )}

          <button className="mobile-menu-btn" onClick={() => setMenuOpen(o => !o)} aria-label="Toggle menu">
            {menuOpen ? <X size={22}/> : <Menu size={22}/>}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-menu">
          {navLinks.map(l => (
            <Link key={l.to} to={l.to} className={'mobile-link' + (isActive(l.to) ? ' active' : '')}>
              {l.icon}{l.label}
            </Link>
          ))}

          {user ? (
            <>
              <div className="mobile-user-info">
                <div className="user-avatar" style={{ width:32, height:32, fontSize:12 }}>
                  {user.prenom?.[0]}{user.nom?.[0]}
                </div>
                <div>
                  <div style={{ fontSize:13, fontWeight:600 }}>{user.prenom} {user.nom}</div>
                  <div style={{ fontSize:11, color:'var(--text-muted)' }}>{user.email}</div>
                </div>
              </div>
              <Link to="/profile" className="mobile-link"><User size={15}/> Mon Profil</Link>
              {!isAdmin && (
                <>
                  <Link to="/reservations" className="mobile-link"><Calendar size={15}/> Mes Réservations</Link>
                  <Link to="/incidents" className="mobile-link"><AlertTriangle size={15}/> Incidents</Link>
                </>
              )}
              {isAdmin && (
                <Link to="/admin?standalone=true" target="_blank" rel="noopener noreferrer" className="mobile-link" onClick={() => setMenuOpen(false)}>
                  <LayoutDashboard size={15}/> Tableau de bord
                </Link>
              )}
              {userRole === 'superadmin' && (
                <Link to="/admin/smart-engine?standalone=true" target="_blank" rel="noopener noreferrer" className="mobile-link" onClick={() => setMenuOpen(false)}>
                  <Sparkles size={15}/> Smart Decision Engine
                </Link>
              )}
              {userRole === 'superadmin' && (
                <Link to="/superadmin?standalone=true" target="_blank" rel="noopener noreferrer" className="mobile-link" onClick={() => setMenuOpen(false)}>
                  <Crown size={15}/> Super Admin
                </Link>
              )}
              <button className="mobile-link danger" onClick={handleLogout}>
                <LogOut size={15}/> Déconnexion
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="mobile-link"><User size={15}/> Connexion</Link>
              <Link to="/register" className="mobile-link"><LogOut size={15}/> S&apos;inscrire</Link>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
