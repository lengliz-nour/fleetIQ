import { Outlet } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';

/**
 * PublicLayout – Shell pour toutes les pages publiques.
 * Inclut la Navbar en haut et le Footer en bas.
 * Aucune logique d'authentification ici.
 */
export default function PublicLayout() {
  return (
    <>
      <Navbar />
      <main>
        <Outlet />
      </main>
      <Footer />
    </>
  );
}
