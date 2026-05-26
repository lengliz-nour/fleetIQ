// Tableau analytique utilisé depuis AdminDashboard.jsx (onglet « Analytique »).

import { useEffect, useRef, useState, useMemo } from 'react';
import { Chart, registerables } from 'chart.js';
Chart.register(...registerables);

// ───────────────────────────────────────────────────────────────
// HELPERS ANALYTIQUES
// ───────────────────────────────────────────────────────────────

const fmtMoneyA = (n) =>
  new Intl.NumberFormat('fr-TN', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(n) || 0);

// Regroupe les revenus confirmés par mois (12 derniers mois)
function buildRevenueByMonth(paiements) {
  const now = new Date();
  const months = [];
  for (let i = 11; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`,
      label: d.toLocaleDateString('fr-TN', { month: 'short', year: '2-digit' }),
      total: 0,
    });
  }
  paiements
    .filter(p => (p.statut === 'paye' || p.statut === 'confirme') && p.date)
    .forEach(p => {
      const d = new Date(p.date);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const m = months.find(x => x.key === key);
      if (m) m.total += Number(p.montant) || 0;
    });
  return months;
}

// Regroupe les réservations par statut
function buildResByStatus(reservations) {
  const map = { confirmee: 0, en_attente: 0, terminee: 0, annulee: 0, en_cours: 0 };
  reservations.forEach(r => { if (r.statut in map) map[r.statut]++; });
  return map;
}

// Taux d'occupation par catégorie
function buildOccupationByCategorie(vehicles) {
  const cats = {};
  vehicles.forEach(v => {
    const c = v.categorie || 'autre';
    if (!cats[c]) cats[c] = { total: 0, reserve: 0 };
    cats[c].total++;
    if (v.statut === 'reserve' || v.statut === 'louee') cats[c].reserve++;
  });
  return Object.entries(cats).map(([cat, { total, reserve }]) => ({
    cat,
    taux: total > 0 ? Math.round((reserve / total) * 100) : 0,
    total,
  })).sort((a, b) => b.taux - a.taux);
}

// Répartition méthodes de paiement
function buildPayMethods(paiements) {
  const map = {};
  paiements.forEach(p => {
    const m = p.methode || 'Carte';
    map[m] = (map[m] || 0) + 1;
  });
  return Object.entries(map).map(([label, count]) => ({ label, count }));
}

// Top 5 véhicules par revenus
function buildTopVehicles(vehicles, reservations) {
  const revByVeh = {};
  const locByVeh = {};
  reservations.forEach(r => {
    const vid = r.vehicleId || r.vehicule?._id || (typeof r.vehicule === 'string' ? r.vehicule : null);
    if (!vid) return;
    const key = String(vid);
    locByVeh[key] = (locByVeh[key] || 0) + 1;
    revByVeh[key] = (revByVeh[key] || 0) + (Number(r.prixTotal) || 0);
  });
  return vehicles
    .map(v => {
      const key = String(v._id || v.id);
      return {
        nom: `${v.marque} ${v.modele}`.trim(),
        categorie: v.categorie || '—',
        immat: v.immatriculation || '—',
        rev: revByVeh[key] || 0,
        loc: locByVeh[key] || 0,
        taux: v.statut === 'reserve' || v.statut === 'louee' ? 80 : v.statut === 'disponible' ? 40 : 0,
      };
    })
    .sort((a, b) => b.rev - a.rev)
    .slice(0, 5);
}

// ───────────────────────────────────────────────────────────────
// HOOK CHART — crée/détruit proprement un chart Chart.js
// ───────────────────────────────────────────────────────────────

function useChart(canvasRef, config) {
  const chartRef = useRef(null);
  useEffect(() => {
    if (!canvasRef.current) return;
    if (chartRef.current) chartRef.current.destroy();
    chartRef.current = new Chart(canvasRef.current, config);
    return () => { if (chartRef.current) chartRef.current.destroy(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(config?.data)]);
}

// ───────────────────────────────────────────────────────────────
// MINI COMPOSANTS
// ───────────────────────────────────────────────────────────────

function AKpiCard({ label, value, sub, trend, trendUp }) {
  return (
    <div style={{
      background: 'var(--color-bg-secondary, #F9FAFB)',
      borderRadius: 10,
      padding: '14px 16px',
      border: '1px solid var(--color-border, #E5E7EB)',
    }}>
      <div style={{ fontSize: 11, color: '#6B7280', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 600, color: '#111827', lineHeight: 1 }}>{value}</div>
      {(sub || trend) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 5, fontSize: 11 }}>
          {trend && (
            <span style={{ color: trendUp ? '#059669' : '#DC2626', fontWeight: 500 }}>
              {trendUp ? '↑' : '↓'} {trend}
            </span>
          )}
          {sub && <span style={{ color: '#9CA3AF' }}>{sub}</span>}
        </div>
      )}
    </div>
  );
}

function MiniBar({ label, value, max, color }) {
  void max;
  return (
    <div style={{ marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4, color: '#374151' }}>
        <span>{label}</span>
        <span style={{ fontWeight: 500 }}>{value}%</span>
      </div>
      <div style={{ height: 5, background: '#F3F4F6', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${value}%`, background: color || '#2563EB', borderRadius: 3, transition: 'width 0.5s' }} />
      </div>
    </div>
  );
}

function AlerteItem({ color, text, meta }) {
  return (
    <div style={{
      display: 'flex', alignItems: 'flex-start', gap: 10,
      padding: '8px 10px', borderRadius: 8,
      background: '#F9FAFB', marginBottom: 8,
    }}>
      <div style={{ width: 7, height: 7, borderRadius: '50%', background: color, flexShrink: 0, marginTop: 5 }} />
      <div>
        <div style={{ fontSize: 12, color: '#111827', lineHeight: 1.4 }}>{text}</div>
        {meta && <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 2 }}>{meta}</div>}
      </div>
    </div>
  );
}

function ChartCard({ title, sub, children, style }) {
  return (
    <div style={{
      background: '#fff',
      border: '1px solid #E5E7EB',
      borderRadius: 12,
      padding: 16,
      ...style,
    }}>
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: '#111827' }}>{title}</div>
        {sub && <div style={{ fontSize: 11, color: '#6B7280', marginTop: 2 }}>{sub}</div>}
      </div>
      {children}
    </div>
  );
}

// ───────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL — AnalyticsDashboard
// ───────────────────────────────────────────────────────────────

export function AnalyticsDashboard({ vehicles, reservations, paiements, incidents }) {
  // period conservé si besoin d'un filtre futur
  // eslint-disable-next-line no-unused-vars
  const [period, setPeriod] = useState('30j');

  // Canvas refs
  const revCanvasRef = useRef(null);
  const resCanvasRef = useRef(null);
  const fleetCanvasRef = useRef(null);
  const payCanvasRef = useRef(null);

  // Données calculées
  const revenueMonths = useMemo(() => buildRevenueByMonth(paiements), [paiements]);
  const resByStatus = useMemo(() => buildResByStatus(reservations), [reservations]);
  const occupationCats = useMemo(() => buildOccupationByCategorie(vehicles), [vehicles]);
  const payMethods = useMemo(() => buildPayMethods(paiements), [paiements]);
  const topVehicles = useMemo(() => buildTopVehicles(vehicles, reservations), [vehicles, reservations]);

  // KPIs
  // eslint-disable-next-line no-unused-vars
  const revTotal = paiements
    .filter(p => p.statut === 'paye' || p.statut === 'confirme')
    .reduce((s, p) => s + (Number(p.montant) || 0), 0);
  const revMois = revenueMonths[revenueMonths.length - 1]?.total || 0;
  const revMoisPrec = revenueMonths[revenueMonths.length - 2]?.total || 0;
  const revTrend = revMoisPrec > 0 ? Math.round(((revMois - revMoisPrec) / revMoisPrec) * 100) : null;

  // eslint-disable-next-line no-unused-vars
  const available = vehicles.filter(v => v.statut === 'disponible').length;
  const reserved = vehicles.filter(v => v.statut === 'reserve' || v.statut === 'louee').length;
  const tauxOcc = vehicles.length > 0 ? Math.round((reserved / vehicles.length) * 100) : 0;

  const durMoy = reservations.length > 0
    ? (reservations.reduce((s, r) => {
        if (!r.dateDeb || !r.dateFin) return s;
        const diff = (new Date(r.dateFin) - new Date(r.dateDeb)) / 86400000;
        return s + (isNaN(diff) ? 0 : diff);
      }, 0) / reservations.length).toFixed(1)
    : '—';

  const rpv = (vehicles.length > 0 && revMois > 0)
    ? Math.round(revMois / vehicles.length / 30)
    : 0;

  // Alertes dynamiques
  const alertes = [];
  const enMaintenance = vehicles.filter(v => v.statut === 'en_maintenance');
  if (enMaintenance.length > 0)
    alertes.push({ color: '#D97706', text: `${enMaintenance.length} véhicule(s) en maintenance`, meta: `Perte estimée : ${fmtMoneyA(enMaintenance.length * 150)} TND/jour` });

  const pending = reservations.filter(r => r.statut === 'en_attente');
  if (pending.length > 0)
    alertes.push({ color: '#2563EB', text: `${pending.length} réservation(s) en attente de confirmation`, meta: `Valeur : ${fmtMoneyA(pending.reduce((s, r) => s + (Number(r.prixTotal) || 0), 0))} TND` });

  const openIncidents = incidents.filter(i => i.statut === 'declare' || i.statut === 'en_cours');
  if (openIncidents.length > 0)
    alertes.push({ color: '#DC2626', text: `${openIncidents.length} incident(s) non résolu(s)`, meta: 'Vérifier l\'onglet Incidents' });

  if (tauxOcc > 85)
    alertes.push({ color: '#059669', text: `Taux d'occupation élevé : ${tauxOcc}%`, meta: 'Envisager l\'expansion de la flotte' });

  if (alertes.length === 0)
    alertes.push({ color: '#059669', text: 'Tout est en ordre — aucune alerte active', meta: '' });

  // ── Chart: Revenue line ──
  const GRID = 'rgba(0,0,0,0.05)';
  const TICK = '#9CA3AF';

  useChart(revCanvasRef, {
    type: 'line',
    data: {
      labels: revenueMonths.map(m => m.label),
      datasets: [{
        label: 'Revenus confirmés',
        data: revenueMonths.map(m => m.total),
        borderColor: '#2563EB',
        backgroundColor: 'rgba(37,99,235,0.07)',
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: '#2563EB',
        fill: true,
        tension: 0.35,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: ctx => fmtMoneyA(ctx.raw) + ' TND' } } },
      scales: {
        x: { grid: { color: GRID }, ticks: { color: TICK, font: { size: 11 } } },
        y: { grid: { color: GRID }, ticks: { color: TICK, font: { size: 11 }, callback: v => Math.round(v / 1000) + 'k' } },
      },
    },
  });

  // ── Chart: Réservations par statut ──
  useChart(resCanvasRef, {
    type: 'bar',
    data: {
      labels: ['Confirmée', 'En attente', 'Terminée', 'Annulée', 'En cours'],
      datasets: [{
        data: [
          resByStatus.confirmee, resByStatus.en_attente,
          resByStatus.terminee, resByStatus.annulee, resByStatus.en_cours,
        ],
        backgroundColor: ['#059669', '#D97706', '#2563EB', '#DC2626', '#7C3AED'],
        borderRadius: 5,
        borderWidth: 0,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { color: TICK, font: { size: 10 } } },
        y: { grid: { color: GRID }, ticks: { color: TICK, font: { size: 10 }, stepSize: 1 } },
      },
    },
  });

  // ── Chart: Fleet donut ──
  useChart(fleetCanvasRef, {
    type: 'doughnut',
    data: {
      labels: ['Disponible', 'Réservé / loué', 'Maintenance', 'Hors service'],
        datasets: [{
        data: [
          vehicles.filter(v => v.statut === 'disponible').length,
          vehicles.filter(v => v.statut === 'reserve' || v.statut === 'louee').length,
          vehicles.filter(v => v.statut === 'en_maintenance').length,
          vehicles.filter(v => v.statut === 'hors_service').length,
        ],
        backgroundColor: ['#059669', '#2563EB', '#D97706', '#DC2626'],
        borderWidth: 0,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '68%',
      plugins: { legend: { display: false } },
    },
  });

  // ── Chart: Paiements pie ──
  useChart(payCanvasRef, {
    type: 'doughnut',
    data: {
      labels: payMethods.map(m => m.label),
      datasets: [{
        data: payMethods.map(m => m.count),
        backgroundColor: ['#2563EB', '#059669', '#D97706', '#7C3AED', '#DC2626'],
        borderWidth: 0,
        hoverOffset: 4,
      }],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      cutout: '60%',
      plugins: { legend: { display: false } },
    },
  });

  // ── Couleurs occupation ──
  const occColors = ['#059669', '#2563EB', '#D97706', '#DC2626'];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

      {/* ── KPI Row ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10 }}>
        <AKpiCard
          label="Revenus ce mois"
          value={fmtMoneyA(revMois) + ' TND'}
          trend={revTrend !== null ? Math.abs(revTrend) + '% vs mois préc.' : null}
          trendUp={revTrend >= 0}
          sub={revTrend === null ? 'Pas de données préc.' : ''}
        />
        <AKpiCard
          label="Taux d'occupation"
          value={tauxOcc + '%'}
          sub={`${reserved} loués / ${vehicles.length} total`}
          trend={tauxOcc > 60 ? 'Bonne performance' : 'À améliorer'}
          trendUp={tauxOcc > 60}
        />
        <AKpiCard
          label="Durée moy. location"
          value={durMoy + (durMoy !== '—' ? ' j' : '')}
          sub="Moyenne sur toutes les réservations"
        />
        <AKpiCard
          label="Revenu / véhicule / jour"
          value={rpv ? fmtMoneyA(rpv) + ' TND' : '—'}
          sub="Basé sur ce mois"
        />
      </div>

      {/* ── Row 1: Revenus + Fleet ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12 }}>
        <ChartCard title="Évolution des revenus" sub="12 derniers mois — paiements confirmés">
          <div style={{ position: 'relative', height: 220 }}>
            <canvas ref={revCanvasRef} />
          </div>
        </ChartCard>

        <ChartCard title="Statut de la flotte" sub="Répartition en temps réel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ position: 'relative', width: 130, height: 130, flexShrink: 0 }}>
              <canvas ref={fleetCanvasRef} />
            </div>
            <div style={{ flex: 1, fontSize: 12 }}>
              {[
                { label: 'Disponible', color: '#059669', count: vehicles.filter(v => v.statut === 'disponible').length },
                { label: 'Réservé / loué', color: '#2563EB', count: vehicles.filter(v => v.statut === 'reserve' || v.statut === 'louee').length },
                { label: 'Maintenance', color: '#D97706', count: vehicles.filter(v => v.statut === 'en_maintenance').length },
                { label: 'Hors service', color: '#DC2626', count: vehicles.filter(v => v.statut === 'hors_service').length },
              ].map(({ label, color, count }) => (
                <div key={label} style={{ display: 'flex', justifyContent: 'space-between', padding: '5px 0', borderBottom: '1px solid #F3F4F6', color: '#374151' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ width: 8, height: 8, borderRadius: 2, background: color, display: 'inline-block' }} />
                    {label}
                  </span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>
      </div>

      {/* ── Row 2: Réservations + Occupation + Alertes ── */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
        <ChartCard title="Réservations par statut" sub="Cumul total">
          <div style={{ position: 'relative', height: 170 }}>
            <canvas ref={resCanvasRef} />
          </div>
        </ChartCard>

        <ChartCard title="Taux d'occupation par catégorie" sub="Véhicules loués vs total">
          <div style={{ marginTop: 4 }}>
            {occupationCats.length === 0
              ? <div style={{ fontSize: 12, color: '#9CA3AF' }}>Aucune donnée</div>
              : occupationCats.map((c, i) => (
                <MiniBar
                  key={c.cat}
                  label={c.cat.charAt(0).toUpperCase() + c.cat.slice(1)}
                  value={c.taux}
                  color={occColors[i % occColors.length]}
                />
              ))
            }
          </div>
        </ChartCard>

        <ChartCard title="Alertes & insights" sub="Actions recommandées">
          <div>
            {alertes.map((a, i) => (
              <AlerteItem key={i} color={a.color} text={a.text} meta={a.meta} />
            ))}
          </div>
        </ChartCard>
      </div>

      {/* ── Row 3: Top véhicules + Paiements ── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.6fr 1fr', gap: 12 }}>
        <ChartCard title="Top véhicules — revenus générés" sub="Classement par revenus des réservations">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr>
                {['Véhicule', 'Cat.', 'Locations', 'Revenus'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '6px 8px', borderBottom: '1px solid #E5E7EB', color: '#6B7280', fontWeight: 500, fontSize: 11 }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {topVehicles.length === 0
                ? <tr><td colSpan={4} style={{ padding: 16, textAlign: 'center', color: '#9CA3AF', fontSize: 12 }}>Aucune donnée</td></tr>
                : topVehicles.map((v, i) => (
                  <tr key={i} style={{ borderBottom: '1px solid #F3F4F6' }}>
                    <td style={{ padding: '8px' }}>
                      <div style={{ fontWeight: 500, color: '#111827' }}>{v.nom}</div>
                      <div style={{ fontSize: 10, color: '#9CA3AF' }}>{v.immat}</div>
                    </td>
                    <td style={{ padding: '8px', color: '#6B7280' }}>{v.categorie}</td>
                    <td style={{ padding: '8px', color: '#6B7280' }}>{v.loc}</td>
                    <td style={{ padding: '8px', fontWeight: 600, color: '#059669' }}>{fmtMoneyA(v.rev)} TND</td>
                  </tr>
                ))
              }
            </tbody>
          </table>
        </ChartCard>

        <ChartCard title="Méthodes de paiement" sub="Répartition des transactions">
          <div style={{ position: 'relative', height: 150, marginBottom: 12 }}>
            <canvas ref={payCanvasRef} />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {payMethods.map((m, i) => (
              <div key={m.label} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 11, color: '#6B7280' }}>
                <span style={{ width: 8, height: 8, borderRadius: 2, flexShrink: 0, background: ['#2563EB','#059669','#D97706','#7C3AED','#DC2626'][i % 5] }} />
                {m.label} — {m.count}
              </div>
            ))}
            {payMethods.length === 0 && (
              <div style={{ gridColumn: '1/-1', fontSize: 12, color: '#9CA3AF' }}>Aucune donnée</div>
            )}
          </div>
        </ChartCard>
      </div>
    </div>
  );
}

