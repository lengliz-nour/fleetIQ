// ═══════════════════════════════════════════════════════════════
// ADMIN DASHBOARD v2.2 - Enhanced Vehicle Form + Reservation
// ═══════════════════════════════════════════════════════════════

import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  Car, CheckCircle, Calendar, DollarSign, Plus, Pencil, Trash2,
  Check, X, AlertCircle, AlertTriangle, Clock, History,
  MapPin, TrendingUp, TrendingDown, ArrowRight, LayoutDashboard,
  Settings, LogOut, Bell, Search, RefreshCw,
  Users, Eye, CreditCard, User, Settings as SettingsIcon, Undo
} from 'lucide-react';
import { vehicleService } from '../services/vehicleService';
import { reservationService } from '../services/reservationService';
import { clientService } from '../services/clientService';
import { incidentService } from '../services/incidentService';
import { paymentService } from '../services/paymentService';
import { configService } from '../services/configService';
import { villeService } from '../services/villeService';
import { useAuth } from '../context/AuthContext';
import { AnalyticsDashboard } from './AnalyticsDashboard';
import { LoadingSpinner } from '../components/common/UI';
import { useRealTimeData } from '../hooks/useRealTimeData';
import LiveIndicator from '../components/common/LiveIndicator';
import './AdminDashboard.css';

// ═══════════════════════════════════════════════════════════════
// CONSTANTES
// ═══════════════════════════════════════════════════════════════

const TABS = [
  { key: 'overview',      label: 'Vue générale',    icon: LayoutDashboard },
  { key: 'vehicles',      label: 'Véhicules',       icon: Car },
  { key: 'reservations',  label: 'Réservations',    icon: Calendar },
  { key: 'clients',       label: 'Clients',         icon: Users },
  { key: 'historique',    label: 'Historique',      icon: History },
  { key: 'paiements',     label: 'Paiements',       icon: CreditCard },
  { key: 'incidents',     label: 'Incidents',       icon: AlertTriangle },
  { key: 'flotte',        label: 'Flotte',          icon: MapPin },
  { key: 'config',        label: 'Configuration',   icon: SettingsIcon },
  { key: 'analytique',    label: 'Analytique',      icon: TrendingUp },
];

const STATUS_MAP = {
  confirmee:  { label: 'Confirmée',  cls: 'status-green'  },
  en_attente: { label: 'En attente', cls: 'status-amber'  },
  terminee:   { label: 'Terminée',   cls: 'status-gray'   },
  en_cours:   { label: 'En cours',   cls: 'status-blue'   },
  annulee:    { label: 'Annulée',    cls: 'status-red'    },
};

const VEHICLE_STATUS_MAP = {
  disponible:     { label: 'Disponible',   cls: 'status-green'  },
  en_maintenance: { label: 'Maintenance',  cls: 'status-amber'  },
  reserve:        { label: 'Réservé',      cls: 'status-blue'   },
  louee:          { label: 'Louée',        cls: 'status-blue'   },
  en_transfert:   { label: 'En transfert', cls: 'status-amber'  },
  hors_service:   { label: 'Hors service', cls: 'status-red'    },
};

const INCIDENT_STATUS_MAP = {
  declare:  { label: 'Déclaré',  cls: 'status-amber' },
  en_cours: { label: 'En cours', cls: 'status-blue'  },
  resolu:   { label: 'Résolu',   cls: 'status-green' },
  refuse:   { label: 'Rejeté',   cls: 'status-red'   },
};

const PAIEMENT_STATUS_MAP = {
  en_attente: { label: 'En attente', cls: 'status-amber' },
  /** Statut métier utilisé par l’API (paiements carte / Konnect confirmés). */
  paye:       { label: 'Payé',       cls: 'status-green' },
  confirme:   { label: 'Confirmé',   cls: 'status-green' },
  echoue:     { label: 'Échoué',     cls: 'status-red'   },
  rembourse:  { label: 'Remboursé',  cls: 'status-gray'  },
};

// ═══════════════════════════════════════════════════════════════
// UTILITAIRES
// ═══════════════════════════════════════════════════════════════

const getId = (item) => {
  if (!item) return null;
  if (typeof item === 'string') return item;
  return item?._id || item?.id || item;
};

const fmtDate = (d) => {
  if (!d) return '—';
  try {
    const date = new Date(d);
    if (isNaN(date.getTime())) return d;
    return date.toLocaleDateString('fr-TN', { day: '2-digit', month: 'short', year: 'numeric' });
  } catch { return d; }
};

const fmtMoney = (n) =>
  new Intl.NumberFormat('fr-TN', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(n) || 0);

const getVehicleName = (r) => {
  if (r.vehicle?.marque)  return `${r.vehicle.marque} ${r.vehicle.modele || ''}`.trim();
  if (r.vehicule?.marque) return `${r.vehicule.marque} ${r.vehicule.modele || ''}`.trim();
  if (typeof r.vehicule === 'string') return `Véhicule #${r.vehicule.slice(-4)}`;
  if (r.vehicleId?.marque) return `${r.vehicleId.marque} ${r.vehicleId.modele || ''}`.trim();
  return '—';
};

const getClientName = (r) => {
  if (r.client?.prenom) return `${r.client.prenom} ${r.client.nom || ''}`.trim();
  if (r.client?.nom) return r.client.nom;
  if (r.clientId?.prenom) return `${r.clientId.prenom} ${r.clientId.nom || ''}`.trim();
  if (typeof r.clientId === 'string') return `Client #${r.clientId.slice(-6)}`;
  if (r.user?.prenom) return `${r.user.prenom} ${r.user.nom || ''}`.trim();
  return '—';
};

const getStatus = (map, statut) => {
  if (!statut) return { label: '—', cls: 'status-gray' };
  return map[statut] || map[statut?.toLowerCase?.()] || { label: statut, cls: 'status-gray' };
};

// ═══════════════════════════════════════════════════════════════
// KPI CARD
// ═══════════════════════════════════════════════════════════════

/**
 * Composant d'affichage d'un indicateur clé de performance (KPI).
 * @param {Object} props
 * @param {Function} props.icon - Icône Lucide
 * @param {string} props.label - Titre du KPI
 * @param {string|number} props.value - Valeur principale
 * @param {string} [props.sub] - Sous-titre optionnel
 * @param {string} [props.accent] - Couleur d'accentuation
 * @param {number} [props.index] - Index pour le délai d'animation
 */
function KpiCard({ icon, label, value, sub, accent = '#2563EB', index = 0 }) {
  const Icon = icon;
  return (
    <div className="kpi-card" style={{ '--accent': accent, animationDelay: `${index * 60}ms` }}>
      <div className="kpi-top">
        <div className="kpi-label">{label}</div>
        <div className="kpi-icon-wrap" style={{ color: accent, background: `${accent}1A` }}><Icon size={20} strokeWidth={2} /></div>
      </div>
      <div className="kpi-value">{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// SECTION HEADER
// ═══════════════════════════════════════════════════════════════

function SectionHeader({ title, count, action, actionLabel }) {
  return (
    <div className="section-hd">
      <div className="section-hd-left">
        <h3 className="section-hd-title">{title}</h3>
        {count !== undefined && <span className="section-hd-count">{count}</span>}
      </div>
      {action && (
        <button className="btn-ghost" onClick={action}>
          {actionLabel || 'Voir tout'} <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// EMPTY STATE
// ═══════════════════════════════════════════════════════════════

function EmptyState({ icon, message }) {
  const Icon = icon;
  return (
    <div className="empty-state">
      <div className="empty-icon"><Icon size={28} strokeWidth={1.2} /></div>
      <p>{message}</p>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// STATUS BADGE
// ═══════════════════════════════════════════════════════════════

function StatusBadge({ map, statut }) {
  const s = getStatus(map, statut);
  return <span className={`status-pill ${s.cls}`}>{s.label}</span>;
}

// ═══════════════════════════════════════════════════════════════
// MODAL RESERVATION - VERSION AGRANDIE
// ═══════════════════════════════════════════════════════════════

/**
 * Modale de création et de modification d'une réservation.
 * Inclut le calcul de prix estimé en temps réel en fonction des options.
 * @param {Object} props
 * @param {Object|null} props.reservation - La réservation à éditer (null si création)
 * @param {Array} props.vehicles - Liste des véhicules disponibles
 * @param {Array} props.clients - Liste des clients
 * @param {Function} props.onClose - Callback de fermeture
 * @param {Function} props.onSave - Callback de sauvegarde réussie
 */
function ReservationModal({ reservation, vehicles, clients, onClose, onSave }) {
  const isEditing = !!reservation;
  const [form, setForm] = useState(reservation || {
    vehicleId: '',
    clientId: '',
    dateDeb: new Date().toISOString().split('T')[0],
    dateFin: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    statut: 'en_attente',
    prixTotal: 0,
    commentaire: '',
    conducteursSupplementaires: 1,
    siegeBebe: false,
    gps: false,
  });
  const [saving, setSaving] = useState(false);
  const [prixEstime, setPrixEstime] = useState(0);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  // Calcul du prix estimé
  useEffect(() => {
    if (form.vehicleId && form.dateDeb && form.dateFin) {
      const vehicle = vehicles.find(v => getId(v) === form.vehicleId);
      if (vehicle) {
        const start = new Date(form.dateDeb);
        const end = new Date(form.dateFin);
        const days = Math.max(1, Math.ceil((end - start) / (1000 * 60 * 60 * 24)));
        let tarif = Number(vehicle.tarifJour) || 0;
        
        let total = tarif * days;
        
        if (form.gps) total += 5 * days;
        if (form.siegeBebe) total += 3 * days;
        if (form.conducteursSupplementaires > 1) total += 8 * (form.conducteursSupplementaires - 1) * days;
        
        const config = window.appConfig || JSON.parse(localStorage.getItem('appConfig') || '{}');
        if (days >= 7 && config.remiseLongueDuree) {
          total = total * (1 - config.remiseLongueDuree / 100);
        }
        
        setPrixEstime(Math.round(total));
        if (!isEditing) setForm(f => ({ ...f, prixTotal: Math.round(total) }));
      }
    }
  }, [form.vehicleId, form.dateDeb, form.dateFin, form.gps, form.siegeBebe, form.conducteursSupplementaires, vehicles, isEditing]);

  const handleSave = async () => {
    if (!form.vehicleId || !form.clientId || !form.dateDeb || !form.dateFin) {
      alert('Veuillez remplir tous les champs obligatoires');
      return;
    }
    if (new Date(form.dateDeb) >= new Date(form.dateFin)) {
      alert('La date de fin doit être postérieure à la date de début');
      return;
    }
    setSaving(true);
    try {
      let result;
      if (isEditing && getId(reservation)) {
        result = await reservationService.update(getId(reservation), form);
      } else {
        result = await reservationService.create(form);
      }
      if (onSave) onSave(result);
      onClose();
    } catch (err) {
      console.error('Erreur:', err);
      alert(err?.message || 'Erreur lors de l\'enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const vehiclesDisponibles = vehicles.filter(v => v.statut === 'disponible');
  const selectedVehicle = vehicles.find(v => getId(v) === form.vehicleId);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ 
        maxWidth: 950, 
        width: '90%',
        maxHeight: '85vh'
      }} onClick={e => e.stopPropagation()}>
        
        <div className="modal-hd">
          <div className="modal-hd-icon">
            <Calendar size={18} />
          </div>
          <h2>
            {isEditing ? 'Modifier la réservation' : 'Nouvelle réservation'}
          </h2>
          <button className="modal-x" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        
        <div className="modal-bd" style={{ 
          maxHeight: 'calc(85vh - 140px)', 
          overflowY: 'auto',
          padding: '24px'
        }}>
          
          {/* Section: Véhicule et Client */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: '1fr 1fr', 
            gap: 20,
            marginBottom: 24,
            background: '#f8fafc',
            padding: 16,
            borderRadius: 12,
            border: '1px solid #e2e8f0'
          }}>
            <div>
              <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)', marginBottom: 12 }}>
                Véhicule *
              </h4>
              <select 
                className="form-input" 
                value={form.vehicleId} 
                onChange={e => set('vehicleId', e.target.value)}
                style={{ fontSize: 14, padding: '10px 12px', width: '100%', border: '1px solid var(--border)', borderRadius: 'var(--radius-md)' }}
              >
                <option value="">-- Sélectionner un véhicule --</option>
                {(isEditing ? vehicles : vehiclesDisponibles).map(v => (
                  <option key={getId(v)} value={getId(v)}>
                    {v.marque} {v.modele} - {v.tarifJour} TND/jour 
                    {!isEditing && v.statut !== 'disponible' ? ' (Indisponible)' : ''}
                  </option>
                ))}
              </select>
              
              {selectedVehicle && (
                <div style={{ marginTop: 12, padding: 10, background: 'var(--bg-section)', borderRadius: 8, fontSize: 12, color: 'var(--text-body)' }}>
                  <strong style={{ color: 'var(--text-dark)' }}>{selectedVehicle.marque} {selectedVehicle.modele}</strong><br />
                  Catégorie: {selectedVehicle.categorie} | Carburant: {selectedVehicle.carburant}
                </div>
              )}
            </div>
            
            <div>
              <h4 style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-dark)', marginBottom: 12 }}>
                Client *
              </h4>
              <select 
                className="form-input" 
                value={form.clientId} 
                onChange={e => set('clientId', e.target.value)}
                style={{ fontSize: 14, padding: '10px 12px', width: '100%' }}
              >
                <option value="">-- Sélectionner un client --</option>
                {clients.map(c => (
                  <option key={getId(c)} value={getId(c)}>
                    {c.prenom} {c.nom} - {c.email}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Section: Période */}
          <h4 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-dark)', marginBottom: 16, paddingBottom: 8, borderBottom: '1px solid var(--border-lt)' }}>
            Période de location
          </h4>
          <div className="form-grid" style={{ marginBottom: 24 }}>
            <div className="fg">
              <label>Date début *</label>
              <input type="date" className="form-input" value={form.dateDeb} onChange={e => set('dateDeb', e.target.value)} />
            </div>
            <div className="fg">
              <label>Date fin *</label>
              <input type="date" className="form-input" value={form.dateFin} onChange={e => set('dateFin', e.target.value)} />
            </div>
          </div>

          {/* Section: Options */}
          <h4 style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-dark)', marginBottom: 16, paddingBottom: 8, borderBottom: '1px solid var(--border-lt)' }}>
            Options supplémentaires
          </h4>
          <div style={{ marginBottom: 24, background: 'var(--bg-section)', padding: 16, borderRadius: 12 }}>
            <div className="form-grid">
              <div className="fg">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.gps} onChange={e => set('gps', e.target.checked)} />
                  GPS (5 TND/jour)
                </label>
              </div>
              <div className="fg">
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                  <input type="checkbox" checked={form.siegeBebe} onChange={e => set('siegeBebe', e.target.checked)} />
                  Siège bébé (3 TND/jour)
                </label>
              </div>
              <div className="fg">
                <label>Conducteurs supplémentaires</label>
                <input type="number" min="1" max="5" value={form.conducteursSupplementaires} 
                  onChange={e => set('conducteursSupplementaires', parseInt(e.target.value) || 1)} />
                <small>+8 TND/jour par conducteur</small>
              </div>
            </div>
          </div>

          {/* Section: Statut et Prix */}
          <div className="form-grid" style={{ marginBottom: 24 }}>
            <div className="fg">
              <label>Statut</label>
              <select value={form.statut} onChange={e => set('statut', e.target.value)}>
                {Object.entries(STATUS_MAP).map(([k, { label }]) => (
                  <option key={k} value={k}>{label}</option>
                ))}
              </select>
            </div>
            <div className="fg">
              <label>Prix total (TND)</label>
              <input type="number" min="0" step="0.01" value={form.prixTotal} 
                onChange={e => set('prixTotal', e.target.value)}
                style={{ fontWeight: 'bold', fontSize: 16, color: '#059669' }} />
            </div>
          </div>
          
          <div className="fg fg-full">
            <label>Commentaire</label>
            <textarea rows={3} value={form.commentaire} onChange={e => set('commentaire', e.target.value)} 
              placeholder="Informations complémentaires..." />
          </div>
          
          {prixEstime > 0 && form.prixTotal !== prixEstime && !isEditing && (
            <div style={{ marginTop: 16, padding: 16, background: 'var(--bg-section)', borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ color: 'var(--text-body)' }}><strong>Prix estimé</strong> (incluant options)</span>
              <span style={{ fontSize: 20, fontWeight: 'bold', color: 'var(--primary)' }}>{fmtMoney(prixEstime)} TND</span>
            </div>
          )}
        </div>
        
        <div className="modal-ft" style={{ padding: '16px 24px', gap: 12 }}>
          <button className="btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Sauvegarde...' : (isEditing ? 'Mettre à jour' : 'Créer')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MODAL VEHICULE
// ═══════════════════════════════════════════════════════════════

/**
 * Modale pour l'ajout ou la modification d'un véhicule.
 * @param {Object} props
 * @param {Object|null} props.vehicle - Le véhicule à éditer
 * @param {Function} props.onClose - Callback de fermeture
 * @param {Function} props.onSave - Callback de sauvegarde
 */
function VehicleModal({ vehicle, onClose, onSave }) {
  const isEditing = !!vehicle;
  const [form, setForm] = useState(vehicle || {
    marque: '', modele: '', annee: 2024, immatriculation: '',
    categorie: 'economique', statut: 'disponible', tarifJour: '',
    agence: '', ville: '', kilometrage: '', carburant: 'Essence',
    transmission: 'Manuelle', proprietaire: 'First', typeVendeur: 'Individual',
    couleur: '', etat: 'Bon', description: '', photoUrl: '',
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.marque || !form.modele || !form.tarifJour) {
      alert('Marque, modèle et tarif sont obligatoires');
      return;
    }
    setSaving(true);
    try {
      let result;
      if (isEditing && getId(vehicle)) {
        result = await vehicleService.update(getId(vehicle), form);
      } else {
        result = await vehicleService.create(form);
      }
      if (onSave) onSave(result);
      onClose();
    } catch (err) {
      console.error('Erreur:', err);
      alert(err?.message || 'Erreur lors de l\'enregistrement');
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 900 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <div className="modal-hd-icon"><Car size={16} /></div>
          <h2>{isEditing ? 'Modifier le véhicule' : 'Nouveau véhicule'}</h2>
          <button className="modal-x" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-bd" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
          <h4>Informations de base</h4>
          <div className="form-grid">
            <div className="fg"><label>Marque *</label><input value={form.marque} onChange={e => set('marque', e.target.value)} /></div>
            <div className="fg"><label>Modèle *</label><input value={form.modele} onChange={e => set('modele', e.target.value)} /></div>
            <div className="fg"><label>Année *</label><input type="number" value={form.annee} onChange={e => set('annee', e.target.value)} /></div>
            <div className="fg"><label>Immatriculation</label><input value={form.immatriculation} onChange={e => set('immatriculation', e.target.value)} /></div>
            <div className="fg"><label>Catégorie *</label>
              <select value={form.categorie} onChange={e => set('categorie', e.target.value)}>
                <option value="economique">Économique</option>
                <option value="compacte">Compacte</option>
                <option value="SUV">SUV</option>
                <option value="luxe">Luxe</option>
                <option value="utilitaire">Utilitaire</option>
              </select>
            </div>
            <div className="fg"><label>Couleur</label><input value={form.couleur} onChange={e => set('couleur', e.target.value)} /></div>
          </div>

          <h4>Localisation & Agence</h4>
          <div className="form-grid">
            <div className="fg"><label>Agence</label><input value={form.agence} onChange={e => set('agence', e.target.value)} /></div>
            <div className="fg"><label>Ville</label><input value={form.ville} onChange={e => set('ville', e.target.value)} /></div>
          </div>

          <h4>Caractéristiques techniques</h4>
          <div className="form-grid">
            <div className="fg"><label>Kilométrage</label><input type="number" value={form.kilometrage} onChange={e => set('kilometrage', e.target.value)} /></div>
            <div className="fg"><label>Carburant</label>
              <select value={form.carburant} onChange={e => set('carburant', e.target.value)}>
                <option>Essence</option><option>Diesel</option><option>Hybride</option><option>Électrique</option>
              </select>
            </div>
            <div className="fg"><label>Transmission</label>
              <select value={form.transmission} onChange={e => set('transmission', e.target.value)}>
                <option>Manuelle</option><option>Automatique</option>
              </select>
            </div>
            <div className="fg"><label>État</label>
              <select value={form.etat} onChange={e => set('etat', e.target.value)}>
                <option>Excellent</option><option>Très bon</option><option>Bon</option><option>Moyen</option>
              </select>
            </div>
          </div>

          <h4>Propriété & Tarification</h4>
          <div className="form-grid">
            <div className="fg"><label>Tarif/jour (TND) *</label><input type="number" value={form.tarifJour} onChange={e => set('tarifJour', e.target.value)} /></div>
            <div className="fg"><label>Statut *</label>
              <select value={form.statut} onChange={e => set('statut', e.target.value)}>
                {Object.entries(VEHICLE_STATUS_MAP).map(([k, { label }]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </div>
          </div>

          <h4>Médias & Description</h4>
          <div className="form-grid">
            <div className="fg fg-full">
              <label>URL Photo</label>
              <input value={form.photoUrl} onChange={e => set('photoUrl', e.target.value)} placeholder="https://..." />
            </div>
            <div className="fg fg-full">
              <label>Description</label>
              <textarea rows={3} value={form.description} onChange={e => set('description', e.target.value)} />
            </div>
          </div>

          {form.photoUrl && (
            <img src={form.photoUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: 150, borderRadius: 8, marginTop: 16 }}
              onError={(e) => e.target.style.display = 'none'} />
          )}
        </div>
        <div className="modal-ft">
          <button className="btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Sauvegarde...' : (isEditing ? 'Modifier' : 'Ajouter')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MODAL CLIENT
// ═══════════════════════════════════════════════════════════════

/**
 * Modale de gestion des informations d'un client.
 * @param {Object} props
 * @param {Object|null} props.client - Le client à éditer
 * @param {Function} props.onClose - Callback de fermeture
 * @param {Function} props.onSave - Callback de sauvegarde
 */
function ClientModal({ client, onClose, onSave }) {
  const [form, setForm] = useState(client || {
    nom: '', prenom: '', email: '', telephone: '', adresse: '', permis: '', password: ''
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.nom || !form.prenom || !form.email) {
      alert('Nom, prénom et email sont obligatoires');
      return;
    }
    if (!client && (!form.password || form.password.length < 6)) {
      alert('Le mot de passe doit contenir au moins 6 caracteres');
      return;
    }
    setSaving(true);
    try {
      let result;
      if (client && getId(client)) {
        result = await clientService.update(getId(client), form);
      } else {
        result = await clientService.create(form);
      }
      if (onSave) onSave(result);
      onClose();
    } catch (err) {
      console.error('Erreur:', err);
      alert(err?.message || 'Erreur lors de l\'enregistrement');
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <div className="modal-hd-icon"><User size={16} /></div>
          <h2>{client ? 'Modifier le client' : 'Nouveau client'}</h2>
          <button className="modal-x" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-bd">
          <div className="form-grid">
            <div className="fg"><label>Prénom *</label><input value={form.prenom} onChange={e => set('prenom', e.target.value)} /></div>
            <div className="fg"><label>Nom *</label><input value={form.nom} onChange={e => set('nom', e.target.value)} /></div>
            <div className="fg"><label>Email *</label><input type="email" value={form.email} onChange={e => set('email', e.target.value)} /></div>
            <div className="fg"><label>Téléphone</label><input value={form.telephone} onChange={e => set('telephone', e.target.value)} /></div>
            <div className="fg fg-full"><label>Adresse</label><input value={form.adresse} onChange={e => set('adresse', e.target.value)} /></div>
            <div className="fg"><label>N° Permis</label><input value={form.permis} onChange={e => set('permis', e.target.value)} /></div>
            {!client && (
              <div className="fg"><label>Mot de passe *</label><input type="password" value={form.password} onChange={e => set('password', e.target.value)} /></div>
            )}
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MODAL HISTORIQUE CLIENT
// ═══════════════════════════════════════════════════════════════

function ClientHistoriqueModal({ client, reservations, onClose }) {
  const clientId = String(getId(client));
  
  const clientRes = reservations.filter(r => {
    const rClientId = String(
      r.client?._id || r.client?.id || getId(r.client) ||
      r.clientId?._id || r.clientId?.id || getId(r.clientId) ||
      r.clientId || r.user?._id || r.user?.id || ''
    );
    return rClientId === clientId;
  });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 700 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <div className="modal-hd-icon"><History size={16} /></div>
          <h2>Historique — {client.prenom} {client.nom}</h2>
          <button className="modal-x" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-bd">
          {clientRes.length === 0 ? (
            <EmptyState icon={History} message="Aucune réservation" />
          ) : (
            <table className="data-table">
              <thead><tr><th>Réf.</th><th>Véhicule</th><th>Période</th><th>Montant</th><th>Statut</th></tr></thead>
              <tbody>
                {clientRes.map(r => (
                  <tr key={getId(r)}>
                    <td className="td-ref">#{String(getId(r)).slice(-6)}</td>
                    <td>{getVehicleName(r)}</td>
                    <td>{fmtDate(r.dateDeb)} → {fmtDate(r.dateFin)}</td>
                    <td className="td-money">{fmtMoney(r.prixTotal)} TND</td>
                    <td><StatusBadge map={STATUS_MAP} statut={r.statut} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="modal-ft">
          <button className="btn-secondary" onClick={onClose}>Fermer</button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// MODAL CONFIGURATION
// ═══════════════════════════════════════════════════════════════

function ConfigModal({ onClose, onSave, currentConfig }) {
  const [config, setConfig] = useState(currentConfig || {
    tarifBase: 80, tarifPremium: 150, tarifLuxe: 250, tarifSUV: 120,
    remiseLongueDuree: 10, remiseFidelite: 5, fraisAnnulation: 50, caution: 500,
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setConfig(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await configService.save(config);
      window.appConfig = config;
      localStorage.setItem('appConfig', JSON.stringify(config));
      if (onSave) onSave(config);
      onClose();
    } catch {
      alert('Erreur lors de la sauvegarde');
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" style={{ maxWidth: 550 }} onClick={e => e.stopPropagation()}>
        <div className="modal-hd">
          <div className="modal-hd-icon"><SettingsIcon size={16} /></div>
          <h2>Configuration des prix</h2>
          <button className="modal-x" onClick={onClose}><X size={16} /></button>
        </div>
        <div className="modal-bd">
          <h4>Tarifs par catégorie (TND/jour)</h4>
          <div className="form-grid">
            <div className="fg"><label>Économique</label><input type="number" value={config.tarifBase} onChange={e => set('tarifBase', e.target.value)} /></div>
            <div className="fg"><label>SUV</label><input type="number" value={config.tarifSUV} onChange={e => set('tarifSUV', e.target.value)} /></div>
            <div className="fg"><label>Premium</label><input type="number" value={config.tarifPremium} onChange={e => set('tarifPremium', e.target.value)} /></div>
            <div className="fg"><label>Luxe</label><input type="number" value={config.tarifLuxe} onChange={e => set('tarifLuxe', e.target.value)} /></div>
          </div>
          <h4>Remises (%)</h4>
          <div className="form-grid">
            <div className="fg"><label>Longue durée (7+ jours)</label><input type="number" value={config.remiseLongueDuree} onChange={e => set('remiseLongueDuree', e.target.value)} /></div>
            <div className="fg"><label>Fidélité (3+ locations)</label><input type="number" value={config.remiseFidelite} onChange={e => set('remiseFidelite', e.target.value)} /></div>
          </div>
          <h4>Frais & Caution (TND)</h4>
          <div className="form-grid">
            <div className="fg"><label>Frais d'annulation</label><input type="number" value={config.fraisAnnulation} onChange={e => set('fraisAnnulation', e.target.value)} /></div>
            <div className="fg"><label>Caution</label><input type="number" value={config.caution} onChange={e => set('caution', e.target.value)} /></div>
          </div>
        </div>
        <div className="modal-ft">
          <button className="btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Sauvegarde...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════
// DASHBOARD PRINCIPAL
// ═══════════════════════════════════════════════════════════════

/**
 * Composant principal du tableau de bord administrateur.
 * Centralise la gestion des véhicules, réservations, clients, paiements, incidents et la configuration.
 * @returns {JSX.Element}
 */
export default function AdminDashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const location = useLocation();
  const pathPart = location.pathname.split('/').pop();
  const tab = ['vehicles', 'reservations', 'clients', 'historique', 'paiements', 'incidents', 'flotte', 'config', 'analytique'].includes(pathPart) ? pathPart : 'overview';
  const [vehicles, setVehicles] = useState([]);
  const [reservations, setRes] = useState([]);
  const [clients, setClients] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [paiements, setPaiements] = useState([]);
  const [fleetStats, setFleet] = useState([]);
  const [config, setConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    setSearch('');
  }, [tab]);

  // Modals state
  const [editVehicle, setEditV] = useState(null);
  const [showVehicleModal, setShowVehicleModal] = useState(false);
  const [showClientModal, setShowClientModal] = useState(false);
  const [selectedClient, setSelectedClient] = useState(null);
  const [showClientHistorique, setShowClientHistorique] = useState(false);
  const [clientHistoriqueTarget, setClientHistoriqueTarget] = useState(null);
  const [showConfigModal, setShowConfigModal] = useState(false);
  
  // États pour les réservations
  const [showReservationModal, setShowReservationModal] = useState(false);
  const [editReservation, setEditReservation] = useState(null);

  const [search, setSearch] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [v, r, c, i, p] = await Promise.all([
        vehicleService.getAll().catch(e => { console.error('Véhicules:', e); return []; }),
        reservationService.getAll().catch(e => { console.error('Réservations:', e); return []; }),
        clientService.getAll().catch(e => { console.error('Clients:', e); return []; }),
        incidentService.getAll().catch(e => { console.error('Incidents:', e); return []; }),
        paymentService.getAll().catch(e => { console.error('Paiements:', e); return []; }),
      ]);
      setVehicles(Array.isArray(v) ? v : []);
      setRes(Array.isArray(r) ? r : []);
      setClients(Array.isArray(c) ? c : []);
      setIncidents(Array.isArray(i) ? i : []);
      setPaiements(Array.isArray(p) ? p : []);

      try {
        const stats = await villeService.getStats();
        setFleet(Array.isArray(stats) ? stats : []);
      } catch {
        setFleet([]);
      }

      try {
        const conf = await configService.get();
        setConfig(conf);
        window.appConfig = conf;
        localStorage.setItem('appConfig', JSON.stringify(conf));
      } catch {
        setConfig(null);
      }
    } catch (err) {
      setError(err?.message || 'Erreur de chargement');
    } finally {
      setLoading(false);
    }
  }, []);

  const { isConnected, updateCount } = useRealTimeData({
    'reservation:created': (res) => {
      setRes(p => [res, ...p]);
    },
    'reservation:updated': (res) => {
      setRes(p => p.map(x => getId(x) === getId(res) ? res : x));
    },
    'reservation:cancelled': (res) => {
      setRes(p => p.map(x => getId(x) === getId(res) ? { ...x, statut: 'annulee' } : x));
    },
    'vehicle:updated': (veh) => {
      if (veh.deleted) {
        setVehicles(p => p.filter(v => getId(v) !== veh._id));
      } else {
        setVehicles(p => {
          const exists = p.find(v => getId(v) === getId(veh));
          return exists ? p.map(v => getId(v) === getId(veh) ? veh : v) : [veh, ...p];
        });
      }
    },
    'incident:created': (inc) => {
      setIncidents(p => [inc, ...p]);
    },
    'incident:updated': (inc) => {
      setIncidents(p => p.map(x => getId(x) === getId(inc) ? inc : x));
    }
  });

  useEffect(() => { 
    loadData(); 
    const timer = setInterval(() => { loadData(); }, 120000);
    return () => clearInterval(timer);
  }, [loadData]);

  // KPIs
  const kpi = {
    vehicles: vehicles.length,
    available: vehicles.filter(v => v.statut === 'disponible').length,
    maintenance: vehicles.filter(v => v.statut === 'en_maintenance').length,
    reservations: reservations.length,
    pending: reservations.filter(r => r.statut === 'en_attente').length,
    revenue: paiements.filter(p => p.statut === 'paye' || p.statut === 'confirme').reduce((s, p) => s + (Number(p.montant) || 0), 0),
    incidents: incidents.filter(i => ['declare', 'en_cours'].includes(i.statut)).length,
    clients: clients.length,
    paiementsEnAttente: paiements.filter(p => p.statut === 'en_attente').length,
  };

  const historiqueReservations = reservations.filter(
    r => r.statut === 'terminee' || r.statut === 'annulee'
  );

  // Handlers réservations
  const handleConfirmRes = async (r) => {
    try {
      await reservationService.confirm(getId(r));
      setRes(p => p.map(x => getId(x) === getId(r) ? { ...x, statut: 'confirmee' } : x));
      const vehicleId = r.vehicleId || r.vehicule?._id;
      if (vehicleId) {
        setVehicles(p => p.map(v => getId(v) === vehicleId ? { ...v, statut: 'reserve' } : v));
      }
      alert('Réservation confirmée');
    } catch { 
      alert('Erreur lors de la confirmation'); 
    }
  };

  const handleCancelRes = async (r) => {
    if (!confirm('Annuler cette réservation ?')) return;
    try {
      await reservationService.cancel(getId(r));
      setRes(p => p.map(x => getId(x) === getId(r) ? { ...x, statut: 'annulee' } : x));
      const vehicleId = r.vehicleId || r.vehicule?._id;
      if (vehicleId) {
        setVehicles(p => p.map(v => getId(v) === vehicleId ? { ...v, statut: 'disponible' } : v));
      }
      alert('Réservation annulée');
    } catch { 
      alert('Erreur lors de l\'annulation'); 
    }
  };

  const handleValiderRetour = async (r) => {
    if (!confirm('Valider le retour de ce véhicule ?')) return;
    try {
      await reservationService.validerRetour(getId(r));
      setRes(p => p.map(x => getId(x) === getId(r) ? { ...x, statut: 'terminee' } : x));
      const vId = r.vehicleId || r.vehicule?._id;
      if (vId) {
        setVehicles(p => p.map(v => getId(v) === vId ? { ...v, statut: 'disponible' } : v));
      }
      alert('Retour validé');
    } catch { 
      alert('Erreur lors du retour'); 
    }
  };

  // Handlers véhicules
  const handleDeleteVehicle = async (v) => {
    if (!confirm(`Supprimer ${v.marque} ${v.modele} ?`)) return;
    try {
      await vehicleService.delete(getId(v));
      setVehicles(p => p.filter(x => getId(x) !== getId(v)));
    } catch { 
      alert('Erreur lors de la suppression'); 
    }
  };

  // Handlers clients
  const handleDeleteClient = async (c) => {
    if (!confirm(`Supprimer ${c.prenom} ${c.nom} ?`)) return;
    try {
      await clientService.delete(getId(c));
      setClients(p => p.filter(x => getId(x) !== getId(c)));
    } catch { 
      alert('Erreur lors de la suppression'); 
    }
  };

  const handleViewClientHistorique = (c) => {
    setClientHistoriqueTarget(c);
    setShowClientHistorique(true);
  };

  // Handlers paiements
  const handleConfirmerPaiement = async (p) => {
    try {
      await paymentService.confirmer(getId(p));
      setPaiements(prev =>
        prev.map(pmt =>
          getId(pmt) === getId(p) ? { ...pmt, statut: 'paye' } : pmt
        )
      );
    } catch { 
      alert('Erreur lors de la confirmation'); 
    }
  };

  const handleRembourserPaiement = async (p) => {
    if (!confirm('Rembourser ce paiement ?')) return;
    try {
      if (typeof paymentService.rembourser === 'function') {
        await paymentService.rembourser(getId(p));
      }
      setPaiements(prev => prev.map(pmt => getId(pmt) === getId(p) ? { ...pmt, statut: 'rembourse' } : pmt));
    } catch { 
      alert('Erreur lors du remboursement'); 
    }
  };

  // Logout
  const handleLogout = async () => {
    if (confirm('Voulez-vous vous déconnecter ?')) {
      await logout();
    }
  };

  // Filtrage
  const filteredVehicles = vehicles.filter(v =>
    !search || `${v.marque} ${v.modele}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredRes = reservations.filter(r =>
    !search || `${getVehicleName(r)} ${getClientName(r)}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredClients = clients.filter(c =>
    !search || `${c.prenom} ${c.nom} ${c.email}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredPaiements = paiements.filter(p =>
    !search || `${p.client?.prenom || ''} ${p.client?.nom || ''}`.toLowerCase().includes(search.toLowerCase())
  );
  const filteredHistorique = historiqueReservations.filter(r =>
    !search || `${getVehicleName(r)} ${getClientName(r)}`.toLowerCase().includes(search.toLowerCase())
  );

  // Loading / Error
  if (loading) return (
    <div className="dash-loading" style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <LoadingSpinner text="Chargement..." />
    </div>
  );

  if (error) return (
    <div className="dash-error">
      <AlertCircle size={36} />
      <p>{error}</p>
      <button className="btn-primary" onClick={loadData}>Réessayer</button>
    </div>
  );

  // Render
  return (
    <div className="dash-root">
      {/* Topbar supprimée pour éviter les doublons avec la Navbar principale */}
      <div className="dash-body">
        {/* Main */}
        <main className="dash-main">
          {/* Page Header */}
          <div className="page-hd">
            <div className="page-hd-left">
              <h1>{TABS.find(t => t.key === tab)?.label}</h1>
              <p className="page-hd-sub">
                {tab === 'overview' && 'Tableau de bord — Vue d\'ensemble'}
                {tab === 'vehicles' && `${kpi.vehicles} véhicules · ${kpi.available} disponibles`}
                {tab === 'reservations' && `${kpi.reservations} réservations · ${kpi.pending} en attente`}
                {tab === 'clients' && `${kpi.clients} clients enregistrés`}
                {tab === 'historique' && `${historiqueReservations.length} locations terminées`}
                {tab === 'paiements' && `${paiements.length} paiements`}
                {tab === 'incidents' && `${kpi.incidents} incidents à traiter`}
                {tab === 'flotte' && 'Répartition par ville'}
                {tab === 'config' && 'Tarifs et paramètres'}
                {tab === 'analytique' && 'Analyse de performance et indicateurs clés'}
              </p>
            </div>
            <div className="page-hd-actions">
              {['vehicles', 'reservations', 'clients', 'paiements', 'historique'].includes(tab) && (
                <div className="search-wrap">
                  <Search size={14} />
                  <input placeholder="Rechercher..." value={search} onChange={e => setSearch(e.target.value)} />
                  {search && <button className="search-clear" onClick={() => setSearch('')}><X size={12} /></button>}
                </div>
              )}
              {tab === 'vehicles' && (
                <button className="btn-primary" onClick={() => { setEditV(null); setShowVehicleModal(true); }}>
                  <Plus size={14} /> Ajouter
                </button>
              )}
              {tab === 'reservations' && (
                <button className="btn-primary" onClick={() => { setEditReservation(null); setShowReservationModal(true); }}>
                  <Plus size={14} /> Réservation
                </button>
              )}
              {tab === 'clients' && (
                <button className="btn-primary" onClick={() => { setSelectedClient(null); setShowClientModal(true); }}>
                  <Plus size={14} /> Client
                </button>
              )}
              {tab === 'config' && (
                <button className="btn-primary" onClick={() => setShowConfigModal(true)}>
                  <SettingsIcon size={14} /> Modifier
                </button>
              )}
              <button className="btn-icon" onClick={loadData} title="Actualiser">
                <RefreshCw size={15} />
              </button>
            </div>
          </div>

          {/* TAB: OVERVIEW */}
          {tab === 'overview' && (
            <div className="kpi-grid">
              <KpiCard icon={Car} label="Véhicules" value={kpi.vehicles} sub={`${kpi.available} disponibles`} accent="#2563EB" index={0} />
              <KpiCard icon={Calendar} label="Réservations" value={kpi.reservations} sub={`${kpi.pending} en attente`} accent="#7C3AED" index={1} />
              <KpiCard icon={Users} label="Clients" value={kpi.clients} sub="Inscrits" accent="#0891B2" index={2} />
              <KpiCard icon={CreditCard} label="Revenus" value={fmtMoney(kpi.revenue) + ' TND'} sub="Paiements confirmés" accent="#059669" index={3} />
              <KpiCard icon={AlertTriangle} label="Incidents" value={kpi.incidents} sub="À traiter" accent="#DC2626" index={4} />
              <KpiCard icon={History} label="Historique" value={historiqueReservations.length} sub="Locations terminées" accent="#D97706" index={5} />
            </div>
          )}

          {/* TAB: VEHICULES */}
          {tab === 'vehicles' && (
            <div className="data-card">
              <SectionHeader title="Véhicules" count={Math.min(filteredVehicles.length, 93)} />
              {filteredVehicles.length === 0 ? (
                <EmptyState icon={Car} message="Aucun véhicule trouvé" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Véhicule</th><th>Catégorie</th><th>Immatriculation</th><th>Tarif/jour</th><th>Statut</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredVehicles.slice(0, 93).map(v => (
                      <tr key={getId(v)}>
                        <td><b>{v.marque} {v.modele}</b><br /><small>{v.annee}</small></td>
                        <td>{v.categorie}</td>
                        <td>{v.immatriculation || '—'}</td>
                        <td>{fmtMoney(v.tarifJour)} TND</td>
                        <td><StatusBadge map={VEHICLE_STATUS_MAP} statut={v.statut} /></td>
                        <td>
                          <button className="ra-btn ra-edit" onClick={() => { setEditV(v); setShowVehicleModal(true); }}><Pencil size={13} /></button>
                          <button className="ra-btn ra-delete" onClick={() => handleDeleteVehicle(v)}><Trash2 size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: RESERVATIONS */}
          {tab === 'reservations' && (
            <div className="data-card">
              {filteredRes.length === 0 ? (
                <EmptyState icon={Calendar} message="Aucune réservation" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Réf.</th><th>Véhicule</th><th>Client</th><th>Dates</th><th>Montant</th><th>Statut</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredRes.map(r => (
                      <tr key={getId(r)}>
                        <td className="td-ref">#{String(getId(r)).slice(-6)}</td>
                        <td>{getVehicleName(r)}</td>
                        <td>{getClientName(r)}</td>
                        <td>{fmtDate(r.dateDeb)} → {fmtDate(r.dateFin)}</td>
                        <td className="td-money">{fmtMoney(r.prixTotal)} TND</td>
                        <td><StatusBadge map={STATUS_MAP} statut={r.statut} /></td>
                        <td>
                          {r.statut === 'en_attente' && (
                            <>
                              <button className="ra-btn ra-confirm" onClick={() => handleConfirmRes(r)}><Check size={13} /></button>
                              <button className="ra-btn ra-cancel" onClick={() => handleCancelRes(r)}><X size={13} /></button>
                            </>
                          )}
                          {['confirmee', 'en_cours'].includes(r.statut) && (
                            <button className="ra-btn ra-return" onClick={() => handleValiderRetour(r)}><History size={13} /></button>
                          )}
                          <button className="ra-btn ra-edit" onClick={() => { setEditReservation(r); setShowReservationModal(true); }}><Pencil size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: CLIENTS */}
          {tab === 'clients' && (
            <div className="data-card">
              {filteredClients.length === 0 ? (
                <EmptyState icon={Users} message="Aucun client trouvé" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Client</th><th>Email</th><th>Téléphone</th><th>Permis</th><th>Adresse</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredClients.map(c => (
                      <tr key={getId(c)}>
                        <td><b>{c.prenom} {c.nom}</b></td>
                        <td>{c.email}</td>
                        <td>{c.telephone || '—'}</td>
                        <td>{c.permis || '—'}</td>
                        <td>{c.adresse || '—'}</td>
                        <td>
                          <button className="ra-btn ra-edit" onClick={() => { setSelectedClient(c); setShowClientModal(true); }}><Pencil size={13} /></button>
                          <button className="ra-btn ra-delete" onClick={() => handleDeleteClient(c)}><Trash2 size={13} /></button>
                          <button className="ra-btn ra-view" onClick={() => handleViewClientHistorique(c)}><Eye size={13} /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: HISTORIQUE */}
          {tab === 'historique' && (
            <div className="data-card">
              <SectionHeader title="Historique" count={filteredHistorique.length} />
              {filteredHistorique.length === 0 ? (
                <EmptyState icon={History} message="Aucun historique" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Réf.</th><th>Véhicule</th><th>Client</th><th>Période</th><th>Montant</th><th>Statut</th><th>Date retour</th></tr></thead>
                  <tbody>
                    {filteredHistorique.map(r => (
                      <tr key={getId(r)}>
                        <td className="td-ref">#{String(getId(r)).slice(-6)}</td>
                        <td>{getVehicleName(r)}</td>
                        <td>{getClientName(r)}</td>
                        <td>{fmtDate(r.dateDeb)} → {fmtDate(r.dateFin)}</td>
                        <td className="td-money">{fmtMoney(r.prixTotal)} TND</td>
                        <td><span className={`status-pill ${r.statut === 'terminee' ? 'status-green' : 'status-red'}`}>
                          {r.statut === 'terminee' ? 'Terminée' : 'Annulée'}
                        </span></td>
                        <td>{r.dateRetour ? fmtDate(r.dateRetour) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: PAIEMENTS */}
          {tab === 'paiements' && (
            <div className="data-card">
              <SectionHeader title="Paiements" count={filteredPaiements.length} />
              {filteredPaiements.length === 0 ? (
                <EmptyState icon={CreditCard} message="Aucun paiement" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Réf.</th><th>Client</th><th>Réservation</th><th>Montant</th><th>Date</th><th>Méthode</th><th>Statut</th><th>Actions</th></tr></thead>
                  <tbody>
                    {filteredPaiements.map(p => (
                      <tr key={getId(p)}>
                        <td className="td-ref">#{String(getId(p)).slice(-6)}</td>
                        <td>{p.client?.prenom} {p.client?.nom}</td>
                        <td>#{String(p.reservationId || '').slice(-6)}</td>
                        <td className="td-money">{fmtMoney(p.montant)} TND</td>
                        <td>{fmtDate(p.date)}</td>
                        <td>{p.methode || 'Carte'}</td>
                        <td><StatusBadge map={PAIEMENT_STATUS_MAP} statut={p.statut} /></td>
                        <td>
                          {p.statut === 'en_attente' && (
                            <button className="ra-btn ra-confirm" onClick={() => handleConfirmerPaiement(p)}><Check size={13} /></button>
                          )}
                          {(p.statut === 'paye' || p.statut === 'confirme') && (
                            <button className="ra-btn ra-return" onClick={() => handleRembourserPaiement(p)}><Undo size={13} /></button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: INCIDENTS */}
          {tab === 'incidents' && (
            <div className="data-card">
              {incidents.length === 0 ? (
                <EmptyState icon={AlertTriangle} message="Aucun incident" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Réf.</th><th>Véhicule</th><th>Client</th><th>Type</th><th>Description</th><th>Date</th><th>Statut</th></tr></thead>
                  <tbody>
                    {incidents.map(inc => (
                      <tr key={getId(inc)}>
                        <td className="td-ref">#{String(getId(inc)).slice(-6)}</td>
                        <td>{inc.vehicule?.marque || '—'} {inc.vehicule?.modele || ''}</td>
                        <td>{inc.client?.prenom || '—'} {inc.client?.nom || ''}</td>
                        <td>{inc.type || '—'}</td>
                        <td>{inc.description || '—'}</td>
                        <td>{fmtDate(inc.date || inc.createdAt)}</td>
                        <td><StatusBadge map={INCIDENT_STATUS_MAP} statut={inc.statut} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: FLOTTE */}
          {tab === 'flotte' && (
            <div className="data-card">
              {fleetStats.length === 0 ? (
                <EmptyState icon={MapPin} message="Aucune donnée" />
              ) : (
                <table className="data-table">
                  <thead><tr><th>Ville</th><th>Total</th><th>Disponibles</th><th>Réservés</th><th>Maintenance</th><th>Taux disponibilité</th></tr></thead>
                  <tbody>
                    {fleetStats.map(row => (
                      <tr key={row.ville}>
                        <td><MapPin size={12} /> {row.ville}</td>
                        <td>{row.total}</td>
                        <td className="td-green">{row.disponibles || row.disponible || 0}</td>
                        <td>{row.reserves ?? row.reserve ?? 0}</td>
                        <td>{row.maintenance ?? 0}</td>
                        <td>
                          <div className="pct-bar-wrap">
                            <div className="pct-bar-bg">
                              <div className="pct-bar-fill" style={{ width: `${row.tauxDispo || row.tauxDisponibilite || 0}%` }} />
                            </div>
                            <span>{row.tauxDispo || row.tauxDisponibilite || 0}%</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB: CONFIGURATION */}
          {tab === 'config' && (
            <div className="data-card">
              <SectionHeader title="Configuration" action={() => setShowConfigModal(true)} actionLabel="Modifier" />
              <div className="config-grid">
                <div className="config-section">
                  <h4>Tarifs (TND/jour)</h4>
                  <div className="config-item"><label>Économique</label><span>{fmtMoney(config?.tarifBase || 80)} TND</span></div>
                  <div className="config-item"><label>SUV</label><span>{fmtMoney(config?.tarifSUV || 120)} TND</span></div>
                  <div className="config-item"><label>Premium</label><span>{fmtMoney(config?.tarifPremium || 150)} TND</span></div>
                  <div className="config-item"><label>Luxe</label><span>{fmtMoney(config?.tarifLuxe || 250)} TND</span></div>
                </div>
                <div className="config-section">
                  <h4>Remises</h4>
                  <div className="config-item"><label>Longue durée (7+ j)</label><span>{config?.remiseLongueDuree || 10}%</span></div>
                  <div className="config-item"><label>Fidélité (3+ loc)</label><span>{config?.remiseFidelite || 5}%</span></div>
                </div>
                <div className="config-section">
                  <h4>Frais & Caution</h4>
                  <div className="config-item"><label>Frais d'annulation</label><span>{fmtMoney(config?.fraisAnnulation || 50)} TND</span></div>
                  <div className="config-item"><label>Caution</label><span>{fmtMoney(config?.caution || 500)} TND</span></div>
                </div>
              </div>
            </div>
          )}

          {/* TAB: ANALYTIQUE */}
          {tab === 'analytique' && (
            <AnalyticsDashboard
              vehicles={vehicles}
              reservations={reservations}
              paiements={paiements}
              incidents={incidents}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {showVehicleModal && (
        <VehicleModal vehicle={editVehicle} onClose={() => { setShowVehicleModal(false); setEditV(null); }} onSave={() => loadData()} />
      )}

      {showClientModal && (
        <ClientModal client={selectedClient} onClose={() => { setShowClientModal(false); setSelectedClient(null); }} onSave={() => loadData()} />
      )}

      {showReservationModal && (
        <ReservationModal
          reservation={editReservation}
          vehicles={vehicles}
          clients={clients}
          onClose={() => { setShowReservationModal(false); setEditReservation(null); }}
          onSave={() => loadData()}
        />
      )}

      {showClientHistorique && clientHistoriqueTarget && (
        <ClientHistoriqueModal client={clientHistoriqueTarget} reservations={reservations} onClose={() => { setShowClientHistorique(false); setClientHistoriqueTarget(null); }} />
      )}

      {showConfigModal && (
        <ConfigModal onClose={() => setShowConfigModal(false)} onSave={(newConfig) => { setConfig(newConfig); loadData(); }} currentConfig={config} />
      )}
    </div>
  );
}
