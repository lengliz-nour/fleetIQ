import { Link } from 'react-router-dom';
import { Home, RefreshCw, ServerCrash } from 'lucide-react';

export default function ServerError() {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'var(--bg)', padding: 24, flexDirection: 'column', textAlign: 'center'
    }}>
      <div style={{ position: 'relative', marginBottom: 32 }}>
        <div style={{ fontSize: 160, fontWeight: 900, color: 'rgba(245,158,11,0.06)', lineHeight: 1, letterSpacing: -8 }}>
          500
        </div>
        <div style={{
          position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)',
          width: 80, height: 80, background: 'linear-gradient(135deg,#f59e0b,#ef4444)',
          borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
          boxShadow: '0 8px 32px rgba(245,158,11,0.25)'
        }}>
          <ServerCrash size={36} color="#fff" />
        </div>
      </div>

      <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 12px', color: 'var(--text)' }}>
        Erreur serveur
      </h1>
      <p style={{ color: 'var(--text-secondary)', fontSize: 16, maxWidth: 420, lineHeight: 1.6, margin: '0 0 36px' }}>
        Une erreur inattendue s'est produite. Nos équipes ont été notifiées. Veuillez réessayer.
      </p>

      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center' }}>
        <button onClick={() => window.location.reload()} style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '12px 24px',
          background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10,
          cursor: 'pointer', fontWeight: 600, fontSize: 14, color: 'var(--text)'
        }}>
          <RefreshCw size={16} /> Réessayer
        </button>
        <Link to="/" style={{
          display: 'flex', alignItems: 'center', gap: 8, padding: '12px 24px',
          background: 'var(--primary)', color: '#fff', borderRadius: 10,
          textDecoration: 'none', fontWeight: 600, fontSize: 14
        }}>
          <Home size={16} /> Accueil
        </Link>
      </div>
    </div>
  );
}
