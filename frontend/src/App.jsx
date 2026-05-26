// App.jsx - version finale propre
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleGuard from './routes/RoleGuard';
import PublicLayout from './layout/PublicLayout';
import ClientLayout from './layout/ClientLayout';
import AdminLayout from './layout/AdminLayout';
import SuperAdminLayout from './layout/SuperAdminLayout';

// Pages publiques
import Home from './pages/Home';
import About from './pages/About';
import Contact from './pages/Contact';
import Vehicles from './pages/Vehicles';
import VehicleDetail from './pages/VehicleDetail';
import AIRecommendations from './pages/AIRecommendations';
import Agences from './pages/Agences';
import AgencesMap from './pages/AgencesMap';
import RequestAdmin from './pages/RequestAdmin';

// Pages d'auth
import Login from './pages/Login';
import Register from './pages/Register';
import Forbidden from './pages/Forbidden';
import ServerError from './pages/ServerError';

 // Pages client protégées
import Reservation from './pages/Reservation';
import Payment from './pages/Payment';
import MyReservations from './pages/MyReservations';
import Profile from './pages/Profile';
import Fidelite from './pages/Fidelite';
import Incidents from './pages/Incidents';

// Pages admin
import AdminDashboard from './pages/AdminDashboard';
import DecisionEngine from './pages/DecisionEngine';
import VehicleHistorique from './pages/VehicleHistorique';

// Pages superadmin
import SuperAdminDashboard from './pages/SuperAdminDashboard';

export default function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <Routes>

          {/* ── Pages publiques : Navbar + Footer via PublicLayout ── */}
          <Route element={<PublicLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/vehicles" element={<Vehicles />} />
            <Route path="/vehicles/:id" element={<VehicleDetail />} />
            <Route path="/ai-recommendations" element={<AIRecommendations />} />
            <Route path="/agences" element={<Agences />} />
            <Route path="/agences/map" element={<AgencesMap />} />
            <Route path="/map" element={<AgencesMap />} />
            <Route path="/request-admin" element={<RequestAdmin />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Route>

          {/* ── Pages d'erreur (sans Navbar) ── */}
          <Route path="/403" element={<Forbidden />} />
          <Route path="/500" element={<ServerError />} />

          {/* ── Routes protégées (auth requise) ── */}
          <Route element={<ProtectedRoute />}>

            {/* Client : Navbar + Footer (Accessible par défaut si authentifié) */}
            <Route element={<RoleGuard />}>
              <Route element={<ClientLayout />}>
                <Route path="/dashboard" element={<Navigate to="/vehicles" replace />} />
                <Route path="/reserve/:id" element={<Reservation />} />
                <Route path="/payment" element={<Payment />} />
                <Route path="/reservations" element={<MyReservations />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/fidelite" element={<Fidelite />} />
                <Route path="/incidents" element={<Incidents />} />
              </Route>
            </Route>

            {/* Admin : Header + Sidebar */}
            <Route element={<RoleGuard requiredRole={['admin', 'superadmin']} />}>
              <Route element={<AdminLayout />}>
                <Route path="/admin" element={<AdminDashboard />} />
                <Route path="/admin/vehicles" element={<AdminDashboard />} />
                <Route path="/admin/reservations" element={<AdminDashboard />} />
                <Route path="/admin/clients" element={<AdminDashboard />} />
                <Route path="/admin/historique" element={<AdminDashboard />} />
                <Route path="/admin/paiements" element={<AdminDashboard />} />
                <Route path="/admin/incidents" element={<AdminDashboard />} />
                <Route path="/admin/flotte" element={<AdminDashboard />} />
                <Route path="/admin/config" element={<AdminDashboard />} />
                <Route path="/admin/analytique" element={<AdminDashboard />} />
                
                <Route path="/admin/smart-engine" element={<DecisionEngine />} />
                <Route path="/admin/decision-engine" element={<DecisionEngine />} />
                <Route path="/admin/vehicules/:id/historique" element={<VehicleHistorique />} />
              </Route>
            </Route>

            {/* SuperAdmin : Header + Sidebar */}
            <Route element={<RoleGuard requiredRole="superadmin" />}>
              <Route element={<SuperAdminLayout />}>
                <Route path="/superadmin" element={<SuperAdminDashboard />} />
              </Route>
            </Route>

          </Route>

          {/* Catch-all → Home */}
          <Route path="*" element={<Home />} />

          </Routes>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}
