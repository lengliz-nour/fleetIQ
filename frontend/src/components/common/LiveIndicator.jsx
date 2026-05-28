import React from 'react';

export default function LiveIndicator({ isConnected = false, updateCount = 0 }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{
          width: 10,
          height: 10,
          borderRadius: 10,
          background: isConnected ? '#10b981' : '#ef4444',
          boxShadow: isConnected ? '0 0 6px rgba(16,185,129,0.35)' : '0 0 6px rgba(239,68,68,0.35)'
        }} />
        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{isConnected ? 'Live' : 'Offline'}</span>
      </div>
      {updateCount > 0 && (
        <div style={{
          background: 'var(--primary)', color: '#fff', fontSize: 11, fontWeight: 700,
          borderRadius: 12, padding: '2px 8px'
        }}>{updateCount}</div>
      )}
    </div>
  );
}
