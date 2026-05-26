// LoadingSpinner
export function LoadingSpinner({ size = 'md', text }) {
  const px = { sm:16, md:28, lg:44 }[size] || 28;
  return (
    <div style={{ display:'flex', flexDirection:'column', alignItems:'center', gap:14, padding:'60px 0' }}>
      <div style={{ width:px, height:px, border:'2.5px solid var(--border)', borderTopColor:'var(--primary)', borderRadius:'50%', animation:'spin 0.65s linear infinite' }}/>
      {text && <span style={{ color:'var(--text-muted)', fontSize:14 }}>{text}</span>}
    </div>
  );
}

// EmptyState
export function EmptyState({ icon, title, description, action }) {
  return (
    <div style={{ textAlign:'center', padding:'72px 24px', background:'var(--bg-white)', border:'1px solid var(--border)', borderRadius:'var(--radius-lg)', margin:'8px 0' }}>
      {icon && <div style={{ fontSize:52, marginBottom:18, opacity:0.35 }}>{icon}</div>}
      <h3 style={{ fontFamily:'var(--font-display)', fontSize:20, fontWeight:700, color:'var(--text-dark)', marginBottom:8 }}>{title}</h3>
      {description && <p style={{ color:'var(--text-muted)', fontSize:14, marginBottom:22 }}>{description}</p>}
      {action}
    </div>
  );
}

// StatCard
export function StatCard({ icon, label, value, change, color='var(--primary)' }) {
  return (
    <div style={{ background:'var(--bg-white)', border:'1px solid var(--border)', borderRadius:'var(--radius-lg)', padding:22, boxShadow:'var(--shadow-sm)', display:'flex', flexDirection:'column', gap:14 }}>
      <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
        <div style={{ width:44, height:44, background:`rgba(0,71,204,0.1)`, borderRadius:11, display:'flex', alignItems:'center', justifyContent:'center', color }}>
          {icon}
        </div>
        {change !== undefined && (
          <span style={{ fontSize:12, fontWeight:600, color: change >= 0 ? 'var(--green)' : 'var(--red)', background: change >= 0 ? 'rgba(16,185,129,0.1)' : 'rgba(239,68,68,0.08)', padding:'3px 8px', borderRadius:'var(--radius-full)' }}>
            {change >= 0 ? '↑' : '↓'} {Math.abs(change)}%
          </span>
        )}
      </div>
      <div>
        <div style={{ fontSize:32, fontFamily:'var(--font-display)', fontWeight:800, color, lineHeight:1 }}>{value}</div>
        <div style={{ fontSize:13, color:'var(--text-muted)', marginTop:4, fontWeight:500 }}>{label}</div>
      </div>
    </div>
  );
}

// PageHeader
export function PageHeader({ title, subtitle, action }) {
  return (
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-end', flexWrap:'wrap', gap:12, paddingBottom:24, marginBottom:8 }}>
      <div>
        <h1 style={{ fontFamily:'var(--font-display)', fontSize:28, fontWeight:800, color:'var(--text-dark)', letterSpacing:'-0.5px' }}>{title}</h1>
        {subtitle && <p style={{ color:'var(--text-muted)', marginTop:4, fontSize:14 }}>{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}


// ── Skeleton loader ──────────────────────────────────────────────────────────
export function Skeleton({ width = '100%', height = 16, radius = 8, style = {} }) {
  return (
    <div style={{
      width, height, borderRadius: radius,
      background: 'linear-gradient(90deg, var(--border) 25%, rgba(0,0,0,0.04) 50%, var(--border) 75%)',
      backgroundSize: '200% 100%',
      animation: 'shimmer 1.4s infinite',
      ...style
    }} />
  );
}

export function SkeletonCard() {
  return (
    <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20, display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Skeleton height={20} width="60%" />
      <Skeleton height={14} width="40%" />
      <Skeleton height={14} />
      <Skeleton height={14} width="80%" />
    </div>
  );
}

export function SkeletonTable({ rows = 5 }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <Skeleton height={40} radius={6} />
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} height={52} radius={6} style={{ opacity: 1 - i * 0.1 }} />
      ))}
    </div>
  );
}

export function SkeletonStats({ count = 4 }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${count}, 1fr)`, gap: 16 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 12, padding: 20 }}>
          <Skeleton height={44} width={44} radius={10} style={{ marginBottom: 16 }} />
          <Skeleton height={32} width="60%" style={{ marginBottom: 8 }} />
          <Skeleton height={14} width="80%" />
        </div>
      ))}
    </div>
  );
}
