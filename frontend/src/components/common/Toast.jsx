import { useEffect, useState } from 'react';
import { CheckCircle, AlertCircle, Info, X } from 'lucide-react';

const ICONS = {
  success: <CheckCircle size={16} />,
  error:   <AlertCircle  size={16} />,
  info:    <Info         size={16} />,
};
const COLORS = {
  success: { border: '#10B981', bg: 'rgba(16,185,129,0.08)', icon: '#10B981' },
  error:   { border: '#EF4444', bg: 'rgba(239,68,68,0.08)',  icon: '#EF4444' },
  info:    { border: '#0047CC', bg: 'rgba(0,71,204,0.08)',   icon: '#0047CC' },
};

export function ToastNotification({ message, type = 'success', duration = 3500, onClose }) {
  const [visible, setVisible] = useState(true);
  const c = COLORS[type] || COLORS.info;

  useEffect(() => {
    const t = setTimeout(() => { setVisible(false); setTimeout(onClose, 300); }, duration);
    return () => clearTimeout(t);
  }, [duration, onClose]);

  return (
    <div style={{
      position: 'fixed', bottom: 28, right: 28, zIndex: 9999,
      display: 'flex', alignItems: 'center', gap: 10,
      background: c.bg, border: `1px solid ${c.border}`,
      borderRadius: 12, padding: '12px 16px', maxWidth: 360,
      boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
      animation: visible ? 'fadeUp 0.25s ease forwards' : 'fadeDown 0.25s ease forwards',
      backdropFilter: 'blur(8px)',
    }}>
      <span style={{ color: c.icon, flexShrink: 0 }}>{ICONS[type]}</span>
      <span style={{ fontSize: 14, color: 'var(--text-dark)', flex: 1 }}>{message}</span>
      <button onClick={() => { setVisible(false); setTimeout(onClose, 300); }}
        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '0 2px', lineHeight: 1 }}>
        <X size={14} />
      </button>
    </div>
  );
}

// Manager: renders a stack of toasts
export function ToastManager({ toasts, onRemove }) {
  return (
    <div style={{ position: 'fixed', bottom: 28, right: 28, zIndex: 9999, display: 'flex', flexDirection: 'column', gap: 8 }}>
      {toasts.map((t) => (
        <ToastNotification key={t.id} message={t.message} type={t.type} onClose={() => onRemove(t.id)} />
      ))}
    </div>
  );
}
