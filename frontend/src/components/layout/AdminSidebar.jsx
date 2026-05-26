import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Car, Calendar, Users, History, CreditCard, AlertTriangle, MapPin, Settings as SettingsIcon, TrendingUp, Sparkles
} from 'lucide-react';

const mainLinks = [
  { to: '/admin',                 label: 'Vue générale',    icon: <LayoutDashboard size={16} /> },
  { to: '/admin/vehicles',        label: 'Véhicules',       icon: <Car size={16} /> },
  { to: '/admin/reservations',    label: 'Réservations',    icon: <Calendar size={16} /> },
  { to: '/admin/clients',         label: 'Clients',         icon: <Users size={16} /> },
  { to: '/admin/historique',      label: 'Historique',      icon: <History size={16} /> },
  { to: '/admin/paiements',       label: 'Paiements',       icon: <CreditCard size={16} /> },
  { to: '/admin/incidents',       label: 'Incidents',       icon: <AlertTriangle size={16} /> },
  { to: '/admin/flotte',          label: 'Flotte',          icon: <MapPin size={16} /> },
  { to: '/admin/config',          label: 'Configuration',   icon: <SettingsIcon size={16} /> },
  { to: '/admin/analytique',      label: 'Analytique',      icon: <TrendingUp size={16} /> },
  { to: '/admin/smart-engine',    label: 'Smart Engine',    icon: <Sparkles size={16} /> },
];

export default function AdminSidebar() {
  return (
    <aside className="admin-sidebar">
      <nav className="admin-sidebar-nav">
        {mainLinks.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === '/admin'}
            className={({ isActive }) =>
              'admin-sidebar-link' + (isActive ? ' active' : '')
            }
          >
            {l.icon}
            <span>{l.label}</span>
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
