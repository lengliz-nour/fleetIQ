import { useState, useEffect, useRef } from 'react';
import {
  Brain, Zap, TrendingUp, TrendingDown, BarChart2,
  RefreshCw, Play, ChevronRight, AlertTriangle,
  CheckCircle, ArrowRight, Info, Sparkles, ShieldAlert, Activity
} from 'lucide-react';
import api from '../services/api';
import './DecisionEngine.css';

// ── Palettes ──────────────────────────────────────────────────────────────────
const PRIORITE = {
  critique: { label: 'Critique', color: '#EF4444', bg: '#FEE2E2' },
  haute:    { label: 'Haute',    color: '#F59E0B', bg: '#FEF3C7' },
  normale:  { label: 'Normale',  color: '#3B82F6', bg: '#EFF6FF' },
  basse:    { label: 'Basse',    color: '#6B7280', bg: '#F3F4F6' },
};
const DECISION_STYLE = {
  relocation: { color: '#0047CC', bg: '#EEF4FF', icon: <Zap size={14}/>,         label: 'Relocation' },
  aucune:     { color: '#6B7280', bg: '#F9FAFB', icon: <CheckCircle size={14}/>, label: 'Équilibre OK' },
};
const NIVEAU_COLOR = { surplus: '#10B981', equilibre: '#F59E0B', manque: '#EF4444' };

// ─────────────────────────────────────────────────────────────────────────────
// COMPOSANT PRINCIPAL
// ─────────────────────────────────────────────────────────────────────────────
export default function DecisionEngine() {
  const [tab, setTab]               = useState('insights');
  const [decisions, setDecisions]   = useState([]);
  const [graphData, setGraphData]   = useState(null);
  const [aiData, setAiData]         = useState(null);
  const [simResult, setSimResult]   = useState(null);
  const [simConfig, setSimConfig]   = useState({ ville: '', nb: 5 });
  const [loading, setLoading]       = useState(true);
  const [simLoading, setSimLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError]           = useState(null);
  const canvasRef                   = useRef(null);

  // ── Chargement initial ───────────────────────────────────────────────────
  const loadAll = async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true);
    setError(null);
    try {
      const [decRes, graphRes, aiRes] = await Promise.all([
        api.get('/stats/decision-engine'),
        api.get('/stats/demand-graph'),
        api.get('/stats/ai-dashboard'),
      ]);
      setDecisions(decRes.data?.data ?? []);
      setGraphData(graphRes.data?.data ?? null);
      setAiData(aiRes.data?.data ?? null);
    } catch {
      setError('Impossible de charger les données. Veuillez réessayer.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { loadAll(); }, []);

  // ── Simulation ───────────────────────────────────────────────────────────
  const runSimulation = async () => {
    setSimLoading(true);
    setSimResult(null);
    try {
      const res = await api.post('/stats/simulate', {
        ville: simConfig.ville || undefined,
        nbVehiculesTransferes: simConfig.nb,
      });
      setSimResult(res.data?.data ?? []);
    } catch {
      setSimResult([]);
    } finally {
      setSimLoading(false);
    }
  };

  // ── Canvas Graph ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (tab !== 'graph' || !graphData || !canvasRef.current) return;
    drawGraph(canvasRef.current, graphData);
  }, [tab, graphData]);

  const drawGraph = (canvas, data) => {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    const pad = { top: 40, right: 30, bottom: 70, left: 50 };
    const gW = W - pad.left - pad.right;
    const gH = H - pad.top - pad.bottom;

    ctx.clearRect(0, 0, W, H);

    const items  = data.parVille || [];
    if (!items.length) return;
    const maxVal = Math.max(...items.map(d => Math.max(d.stock, d.demande)), 1);
    const barW   = Math.floor(gW / items.length);
    const grpW   = barW - 12;

    // Grid lines
    ctx.strokeStyle = '#E5E7EB'; ctx.lineWidth = 0.5;
    for (let i = 0; i <= 5; i++) {
      const y = pad.top + gH - (i / 5) * gH;
      ctx.beginPath(); ctx.moveTo(pad.left, y); ctx.lineTo(pad.left + gW, y); ctx.stroke();
      ctx.fillStyle = '#9CA3AF'; ctx.font = '11px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(Math.round((i / 5) * maxVal), pad.left - 6, y + 4);
    }

    // Bars
    items.forEach((d, i) => {
      const x      = pad.left + i * barW + 6;
      const bW     = (grpW - 8) / 2;

      const hStock = (d.stock / maxVal) * gH;
      ctx.fillStyle = '#0047CC';
      ctx.beginPath();
      ctx.roundRect(x, pad.top + gH - hStock, bW, hStock, [4, 4, 0, 0]);
      ctx.fill();

      const hDemande = (d.demande / maxVal) * gH;
      ctx.fillStyle = NIVEAU_COLOR[d.niveau] || '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(x + bW + 4, pad.top + gH - hDemande, bW, hDemande, [4, 4, 0, 0]);
      ctx.fill();

      ctx.fillStyle = '#374151'; ctx.font = '10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(d.stock,   x + bW / 2,          pad.top + gH - hStock - 4);
      ctx.fillText(d.demande, x + bW + 4 + bW / 2, pad.top + gH - hDemande - 4);

      ctx.fillStyle = '#6B7280'; ctx.font = '11px sans-serif';
      ctx.fillText(d.ville, x + grpW / 2, pad.top + gH + 18);
    });

    // Légende
    const legX = pad.left + gW - 140;
    ctx.fillStyle = '#0047CC'; ctx.fillRect(legX, 10, 14, 10);
    ctx.fillStyle = '#374151'; ctx.font = '12px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Stock', legX + 18, 20);
    ctx.fillStyle = '#F59E0B'; ctx.fillRect(legX + 70, 10, 14, 10);
    ctx.fillStyle = '#374151'; ctx.fillText('Demande', legX + 88, 20);

    ctx.fillStyle = '#111827'; ctx.font = '500 14px sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('Stock vs Demande par agence', pad.left, 22);
  };

  // ── KPIs ─────────────────────────────────────────────────────────────────
  const kpis = {
    critique:   decisions.filter(d => d.priorite === 'critique').length,
    relocation: decisions.filter(d => d.decision === 'relocation').length,
    ok:         decisions.filter(d => d.decision === 'aucune').length,
  };

  const villes = [...new Set(decisions.map(d => d.ville))];
  const modelConfidence = Math.max(72, Math.min(96, 88 - kpis.critique * 3 + kpis.ok));
  const anomalyAlerts = [
    ...decisions
      .filter(d => d.priorite === 'critique' || d.niveau === 'manque')
      .slice(0, 3)
      .map(d => ({
        title: `${d.ville} sous tension`,
        body: `${d.demandeEstimee} demandes estimees pour ${d.vehiculesDisponibles} vehicules disponibles.`,
        tone: 'danger',
      })),
    ...(aiData?.agencesSurplus || []).slice(0, 2).map(a => ({
      title: `${a.ville || a.nomAgence || 'Agence'} en surplus`,
      body: `Surplus detecte: ${a.surplus || 0} vehicule(s) a redistribuer.`,
      tone: 'warning',
    })),
  ].slice(0, 4);
  const smartRecommendations = decisions
    .filter(d => d.decision === 'relocation')
    .slice(0, 3)
    .map(d => ({
      title: d.niveau === 'manque' ? `Renforcer ${d.ville}` : `Redistribuer depuis ${d.ville}`,
      body: d.raison,
      score: Math.min(99, Math.max(55, (d.scores?.relocation || 0) + 35)),
      meta: d.impact,
    }));
  const vehicleRecommendations = (aiData?.topRecommandations || []).slice(0, Math.max(0, 3 - smartRecommendations.length)).map(v => ({
    title: `${v.marque || ''} ${v.modele || ''}`.trim() || 'Vehicule recommande',
    body: `Bon candidat catalogue: ${v.categorie || 'categorie standard'}, rating ${v.rating || '-'}.`,
    score: Math.round(Math.min(98, Math.max(60, (v.rating || 4) * 18))),
    meta: `${v.tarifJour || 0} TND / jour`,
  }));
  const recommendationCards = [...smartRecommendations, ...vehicleRecommendations];

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="de-page page-wrapper">
      <div className="container">

        {/* ── Header ──────────────────────────────────────────────────── */}
        <div className="de-header">
          <div>
            <div className="de-badge"><Sparkles size={12}/> Smart Decision Engine</div>
            <h1 className="de-title">Smart Decision Engine</h1>
            <p className="de-sub">Espace unique pour recommandations IA, scoring, anomalies, simulations et explication des decisions operationnelles.</p>
          </div>
          <button className={'de-refresh' + (refreshing ? ' spin' : '')} onClick={() => loadAll(true)}>
            <RefreshCw size={15}/>
          </button>
        </div>

        {/* ── Erreur globale ───────────────────────────────────────────── */}
        {error && (
          <div className="de-error">
            <AlertTriangle size={16}/> {error}
          </div>
        )}

        {/* ── KPIs ────────────────────────────────────────────────────── */}
        <div className="de-kpis">
          {[
            { label: 'Alertes critiques', val: kpis.critique,   color: '#EF4444', icon: <AlertTriangle size={16}/> },
            { label: 'Relocation',        val: kpis.relocation, color: '#0047CC', icon: <Zap size={16}/> },
            { label: 'Confiance IA',      val: `${modelConfidence}%`, color: '#7C3AED', icon: <Activity size={16}/> },
            { label: 'Équilibre OK',      val: kpis.ok,         color: '#10B981', icon: <CheckCircle size={16}/> },
          ].map(k => (
            <div key={k.label} className="de-kpi">
              <div className="de-kpi-icon" style={{ color: k.color }}>{k.icon}</div>
              <div className="de-kpi-val" style={{ color: k.color }}>{k.val}</div>
              <div className="de-kpi-label">{k.label}</div>
            </div>
          ))}
        </div>

        {/* ── Tabs ────────────────────────────────────────────────────── */}
        <div className="de-tabs">
          {[
            { key: 'insights',  label: 'AI Insights',     icon: <Sparkles size={14}/> },
            { key: 'decision',  label: 'Decision Logic',  icon: <Brain size={14}/> },
            { key: 'simulate',  label: 'Simulation',      icon: <Play size={14}/> },
            { key: 'graph',     label: 'Predictions',     icon: <BarChart2 size={14}/> },
          ].map(t => (
            <button
              key={t.key}
              className={'de-tab' + (tab === t.key ? ' active' : '')}
              onClick={() => setTab(t.key)}
            >
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* TAB 1 — DECISION ENGINE                                       */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {tab === 'insights' && (
          <div className="de-smart-grid">
            <section className="de-panel de-panel-wide">
              <div className="de-panel-head">
                <div>
                  <h2><Sparkles size={16}/> AI recommendations</h2>
                  <p>Actions prioritaires deduites du stock, de la demande et du scoring metier.</p>
                </div>
                <span className="de-confidence">{modelConfidence}% confidence</span>
              </div>
              <div className="de-rec-list">
                {loading ? (
                  <div className="de-empty">Chargement des recommandations...</div>
                ) : recommendationCards.length === 0 ? (
                  <div className="de-empty">Aucune recommandation active.</div>
                ) : recommendationCards.map((r) => (
                  <article key={r.title} className="de-rec-card">
                    <div className="de-rec-score">{r.score}</div>
                    <div>
                      <h3>{r.title}</h3>
                      <p>{r.body}</p>
                      <span>{r.meta}</span>
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section className="de-panel">
              <div className="de-panel-head">
                <div>
                  <h2><ShieldAlert size={16}/> Anomaly alerts</h2>
                  <p>Situations a surveiller avant impact client.</p>
                </div>
              </div>
              <div className="de-alert-list">
                {anomalyAlerts.length === 0 ? (
                  <div className="de-empty compact">Aucune anomalie detectee.</div>
                ) : anomalyAlerts.map((a) => (
                  <div key={a.title} className={`de-alert-item ${a.tone}`}>
                    <strong>{a.title}</strong>
                    <span>{a.body}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="de-panel">
              <div className="de-panel-head">
                <div>
                  <h2><Info size={16}/> Explainability</h2>
                  <p>Pourquoi le systeme recommande une action.</p>
                </div>
              </div>
              <div className="de-explain-stack">
                <div><strong>Inputs</strong><span>Stock disponible, demande estimee, saison, surplus, historique reservation.</span></div>
                <div><strong>Scoring</strong><span>Relocation score + occupation indicative + seuils de priorite.</span></div>
                <div><strong>Output</strong><span>Relocation, maintien, priorite et impact attendu pour l'agence.</span></div>
              </div>
            </section>
          </div>
        )}

        {tab === 'decision' && (
          <div className="de-grid">
            {loading
              ? Array(4).fill(0).map((_, i) => <div key={i} className="de-card skeleton"/>)
              : decisions.length === 0
                ? <div className="de-empty">Aucune décision disponible.</div>
                : decisions.map(d => {
                    const dec   = DECISION_STYLE[d.decision] || DECISION_STYLE.aucune;
                    const pri   = PRIORITE[d.priorite] || PRIORITE.basse;
                    const maxS  = Math.max(d.scores?.relocation ?? 0, d.scores?.occupationIndicatif ?? 0, 1);

                    return (
                      <div key={d.ville} className="de-card">
                        {/* Top */}
                        <div className="de-card-top">
                          <div>
                            <div className="de-card-nom">{d.nom}</div>
                            <div className="de-card-ville">{d.ville}</div>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                            <span className="de-badge-pill" style={{ background: pri.bg, color: pri.color }}>
                              {pri.label}
                            </span>
                            <span className="de-badge-pill" style={{ background: NIVEAU_COLOR[d.niveau] + '22', color: NIVEAU_COLOR[d.niveau] }}>
                              {d.niveau}
                            </span>
                          </div>
                        </div>

                        {/* Stats */}
                        <div className="de-card-stats">
                          <div className="de-stat">
                            <span className="de-stat-val">{d.vehiculesDisponibles}</span>
                            <span className="de-stat-lbl">stock</span>
                          </div>
                          <div className="de-stat">
                            <span className="de-stat-val">{d.demandeEstimee}</span>
                            <span className="de-stat-lbl">demande</span>
                          </div>
                          <div className="de-stat">
                            <span className="de-stat-val" style={{ color: NIVEAU_COLOR[d.niveau] }}>
                              {d.surplus > 0 ? '+' : ''}{d.surplus}
                            </span>
                            <span className="de-stat-lbl">surplus</span>
                          </div>
                        </div>

                        {/* Score bars */}
                        <div className="de-scores">
                          {[
                            { label: 'Relocation',      val: d.scores?.relocation ?? 0,           color: '#0047CC' },
                            { label: 'Occup. indicatif', val: d.scores?.occupationIndicatif ?? 0, color: '#6366F1' },
                          ].map(s => (
                            <div key={s.label} className="de-score-row">
                              <span className="de-score-label">{s.label}</span>
                              <div className="de-score-bar-wrap">
                                <div
                                  className="de-score-bar-fill"
                                  style={{
                                    width: Math.round((s.val / maxS) * 100) + '%',
                                    background: s.color,
                                    opacity:
                                      (d.decision === 'relocation' && s.label.startsWith('Reloc'))
                                      || (d.decision === 'aucune' && s.label.startsWith('Occup'))
                                        ? 0.95
                                        : 0.35,
                                  }}
                                />
                              </div>
                              <span className="de-score-val">{s.val}</span>
                            </div>
                          ))}
                        </div>

                        {/* Décision */}
                        <div className="de-decision" style={{ background: dec.bg, borderColor: dec.color + '33' }}>
                          <div className="de-decision-title" style={{ color: dec.color }}>
                            {dec.icon} Décision AI : {dec.label}
                          </div>
                          <div className="de-decision-raison">{d.raison}</div>
                          <div className="de-decision-impact">
                            <ChevronRight size={12}/> {d.impact}
                          </div>
                        </div>
                      </div>
                    );
                })
            }
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* TAB 2 — SIMULATION                                            */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {tab === 'simulate' && (
          <div className="sim-wrap">

            {/* Config */}
            <div className="sim-config card">
              <h2 className="sim-config-title"><Play size={16}/> Configurer la simulation</h2>
              <div className="sim-config-grid">
                <div className="form-group">
                  <label className="form-label">Ville cible (laisser vide = toutes les agences en manque)</label>
                  <select
                    className="form-select"
                    value={simConfig.ville}
                    onChange={e => setSimConfig(p => ({ ...p, ville: e.target.value }))}
                  >
                    <option value="">Toutes les agences en manque</option>
                    {villes.map(v => <option key={v} value={v}>{v}</option>)}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">
                    Véhicules à transférer : <strong style={{ color: 'var(--primary)' }}>{simConfig.nb}</strong>
                  </label>
                  <input
                    type="range" min={1} max={20} value={simConfig.nb}
                    onChange={e => setSimConfig(p => ({ ...p, nb: +e.target.value }))}
                    className="range-input"
                  />
                  <div className="range-labels"><span>1</span><span>20</span></div>
                </div>
              </div>
              <button className="btn btn-primary btn-lg sim-run-btn" onClick={runSimulation} disabled={simLoading}>
                {simLoading
                  ? <><span className="spinner"/> Simulation en cours...</>
                  : <><Play size={15}/> Simuler la demande</>
                }
              </button>
            </div>

            {/* Résultats */}
            {simResult && !simLoading && (
              <div className="sim-results">
                {simResult.length === 0
                  ? <div className="de-empty">Aucun résultat de simulation disponible.</div>
                  : <>
                      <h2 className="sim-results-title">
                        Résultats — transfert de <strong>{simConfig.nb} véhicule{simConfig.nb > 1 ? 's' : ''}</strong>
                      </h2>
                      {simResult.map(r => (
                        <div key={r.ville} className="sim-card card">
                          <div className="sim-card-header">
                            <div>
                              <div className="sim-card-nom">{r.nom}</div>
                              <div className="sim-card-ville">{r.ville}</div>
                            </div>
                            <span className="de-badge-pill" style={{ background: '#EEF4FF', color: '#0047CC' }}>
                              +{r.vehiculesTransferes} véhicules
                            </span>
                          </div>

                          <div className="sim-compare">
                            {/* AVANT */}
                            <div className="sim-col avant">
                              <div className="sim-col-label">AVANT</div>
                              <div className="sim-col-grid">
                                <div className="sim-metric">
                                  <div className="sim-metric-val">{r.avant.stock}</div>
                                  <div className="sim-metric-lbl">Stock</div>
                                </div>
                                <div className="sim-metric">
                                  <div className="sim-metric-val">{r.avant.demande}</div>
                                  <div className="sim-metric-lbl">Demande</div>
                                </div>
                                <div className="sim-metric">
                                  <div className="sim-metric-val" style={{ color: r.avant.satisfaction < 80 ? '#EF4444' : '#10B981' }}>
                                    {r.avant.satisfaction}%
                                  </div>
                                  <div className="sim-metric-lbl">Satisfaction</div>
                                </div>
                              </div>
                              <div className="sim-sat-bar-wrap">
                                <div className="sim-sat-bar-fill" style={{ width: r.avant.satisfaction + '%', background: r.avant.satisfaction < 80 ? '#EF4444' : '#10B981' }}/>
                              </div>
                            </div>

                            <div className="sim-arrow"><ArrowRight size={24}/></div>

                            {/* APRÈS */}
                            <div className="sim-col apres">
                              <div className="sim-col-label">APRÈS</div>
                              <div className="sim-col-grid">
                                <div className="sim-metric">
                                  <div className="sim-metric-val" style={{ color: '#10B981' }}>{r.apres.stock}</div>
                                  <div className="sim-metric-lbl">Stock</div>
                                </div>
                                <div className="sim-metric">
                                  <div className="sim-metric-val">{r.apres.demande}</div>
                                  <div className="sim-metric-lbl">Demande</div>
                                </div>
                                <div className="sim-metric">
                                  <div className="sim-metric-val" style={{ color: '#10B981' }}>{r.apres.satisfaction}%</div>
                                  <div className="sim-metric-lbl">Satisfaction</div>
                                </div>
                              </div>
                              <div className="sim-sat-bar-wrap">
                                <div className="sim-sat-bar-fill" style={{ width: r.apres.satisfaction + '%', background: '#10B981' }}/>
                              </div>
                            </div>
                          </div>

                          {/* Delta */}
                          <div className="sim-delta">
                            {[
                              { label: 'Stock',       val: r.delta.stock,        unit: 'veh', pos: true  },
                              { label: 'Satisfaction',val: r.delta.satisfaction, unit: '%',   pos: true  },
                              { label: 'Gain estimé', val: r.delta.gainRevenu,   unit: 'DT',  pos: true  },
                            ].map(d => {
                              const positive = d.pos ? d.val >= 0 : d.val <= 0;
                              return (
                                <div key={d.label} className="sim-delta-item">
                                  <div className="sim-delta-icon" style={{ color: positive ? '#10B981' : '#EF4444' }}>
                                    {positive ? <TrendingUp size={14}/> : <TrendingDown size={14}/>}
                                  </div>
                                  <div className="sim-delta-val" style={{ color: positive ? '#10B981' : '#EF4444' }}>
                                    {d.val > 0 ? '+' : ''}{d.val} {d.unit}
                                  </div>
                                  <div className="sim-delta-lbl">{d.label}</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </>
                }
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════════════════════════════════ */}
        {/* TAB 3 — GRAPHE                                                */}
        {/* ══════════════════════════════════════════════════════════════ */}
        {tab === 'graph' && (
          <div className="graph-wrap">

            {!graphData
              ? <div className="de-empty">Aucune donnée graphique disponible.</div>
              : <>
                  {/* Graphe principal stock vs demande */}
                  <div className="card graph-card">
                    <canvas
                      ref={canvasRef}
                      width={820}
                      height={340}
                      className="graph-canvas"
                    />
                  </div>

                  {/* Tendance 7 jours */}
                  {graphData.tendance?.length > 0 && (
                    <div className="card graph-card">
                      <div className="graph-card-title"><BarChart2 size={15}/> Tendance réservations — 7 derniers jours</div>
                      <div className="trend-bars">
                        {(() => {
                          const maxT = Math.max(...graphData.tendance.map(t => t.demande), 1);
                          return graphData.tendance.map((t, i) => (
                            <div key={i} className="trend-col">
                              <div className="trend-val">{t.demande}</div>
                              <div className="trend-bar-wrap">
                                <div
                                  className="trend-bar-fill"
                                  style={{
                                    height: Math.max(4, (t.demande / maxT) * 100) + '%',
                                    background: t.demande === Math.max(...graphData.tendance.map(x => x.demande))
                                      ? '#EF4444' : '#0047CC',
                                  }}
                                />
                              </div>
                              <div className="trend-jour">{t.jour}</div>
                            </div>
                          ));
                        })()}
                      </div>
                    </div>
                  )}

                  {/* Table synthèse */}
                  {graphData.parVille?.length > 0 && (
                    <div className="card">
                      <div className="graph-card-title"><Info size={15}/> Synthèse par agence</div>
                      <div className="de-table-wrap">
                        <table className="de-table">
                          <thead>
                            <tr>
                              <th>Ville</th>
                              <th>Stock</th>
                              <th>Demande</th>
                              <th>Surplus</th>
                              <th>Taux remplissage</th>
                              <th>Flux</th>
                            </tr>
                          </thead>
                          <tbody>
                            {graphData.parVille.map(r => {
                              const taux = r.stock > 0 ? Math.round((r.demande / r.stock) * 100) : 0;
                              return (
                                <tr key={r.ville}>
                                  <td><strong>{r.ville}</strong></td>
                                  <td>{r.stock}</td>
                                  <td>{r.demande}</td>
                                  <td style={{ color: NIVEAU_COLOR[r.niveau], fontWeight: 700 }}>
                                    {r.surplus > 0 ? '+' : ''}{r.surplus}
                                  </td>
                                  <td>
                                    <div className="de-taux-bar">
                                      <div className="de-taux-fill" style={{ width: Math.min(100, taux) + '%', background: NIVEAU_COLOR[r.niveau] }}/>
                                    </div>
                                    <span style={{ fontSize: 11, color: '#6B7280' }}>{taux}%</span>
                                  </td>
                                  <td>
                                    <span className="de-badge-pill" style={{ background: NIVEAU_COLOR[r.niveau] + '22', color: NIVEAU_COLOR[r.niveau] }}>
                                      {r.niveau}
                                    </span>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </>
            }
          </div>
        )}

      </div>
    </div>
  );
}
