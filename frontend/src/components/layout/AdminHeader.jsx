import { Link } from 'react-router-dom';
import { LayoutDashboard, LogOut, User, ChevronDown, Crown, Sparkles } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useState, useRef, useEffect } from 'react';

export default function AdminHeader() {
  const { user, logout } = useAuth();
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

  const handleLogout = () => {
    setDropOpen(false);
    logout();
  };

  return (
    <header className="admin-header">
      <div className="admin-header-inner">
        <Link to="/admin" className="admin-logo">
          <LayoutDashboard size={18} />
          <span>FleetIQ <strong>Admin</strong></span>
        </Link>

        <div className="admin-header-actions" ref={dropRef}>
          <button className="admin-user-btn" onClick={() => setDropOpen(o => !o)}>
            <div className="admin-avatar">{user?.prenom?.[0]}{user?.nom?.[0]}</div>
            <span className="admin-user-name">{user?.prenom} {user?.nom}</span>
            <ChevronDown size={13} className={dropOpen ? 'open' : ''} />
          </button>

          {dropOpen && (
            <div className="admin-dropdown">
              <div className="admin-dropdown-header">
                <div style={{ fontWeight: 600 }}>{user?.prenom} {user?.nom}</div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{user?.email}</div>
              </div>
              <Link to="/profile" className="admin-dropdown-item" onClick={() => setDropOpen(false)}>
                <User size={14} /> Mon Profil
              </Link>
              <div className="admin-dropdown-divider" />
              <Link to="/admin/smart-engine" className="admin-dropdown-item" onClick={() => setDropOpen(false)}>
                <Sparkles size={14} /> Smart Decision Engine
              </Link>
              {userRole === 'superadmin' && (
                <>
                  <div className="admin-dropdown-divider" />
                  <Link to="/superadmin" className="admin-dropdown-item" onClick={() => setDropOpen(false)}>
                    <Crown size={14} /> Super Admin
                  </Link>
                </>
              )}
              <div className="admin-dropdown-divider" />
              <button className="admin-dropdown-item danger" onClick={handleLogout}>
                <LogOut size={14} /> Déconnexion
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
