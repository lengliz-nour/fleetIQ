/**
 * ==============================================================================
 * FICHIER : services/notificationService.js
 * RÔLE    : Service d'envoi de notifications multicanal (In-App, SMS, Email)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const nodemailer = require('nodemailer');
const logger = require('../config/logger');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASSWORD }
});

const BRAND_COLOR = '#0047CC';
const baseStyle = `font-family: 'Segoe UI', Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #f8fafc;`;
const header = (title) => `
  <div style="background:${BRAND_COLOR};padding:28px 32px;border-radius:12px 12px 0 0;">
    <h1 style="color:#fff;margin:0;font-size:22px;font-weight:700;">🚗 FleetIQ</h1>
    <p style="color:rgba(255,255,255,0.8);margin:6px 0 0;font-size:14px;">${title}</p>
  </div>`;
const footer = () => `
  <div style="background:#f1f5f9;padding:20px 32px;border-radius:0 0 12px 12px;border-top:1px solid #e2e8f0;text-align:center;">
    <p style="color:#94a3b8;font-size:12px;margin:0;">© ${new Date().getFullYear()} FleetIQ — Tous droits réservés</p>
  </div>`;
const card = (content) => `<div style="background:#fff;padding:28px 32px;">${content}</div>`;

const send = async (to, subject, html) => {
  if (!process.env.EMAIL_USER) return;
  try {
    await transporter.sendMail({ from: `"FleetIQ" <${process.env.EMAIL_USER}>`, to, subject, html });
    logger.info(`Email sent to ${to}`);
  } catch (err) {
    logger.error(`Email error for ${to}: ${err.message}`);
  }
};

class NotificationService {

  // ── Admin request: notify superadmin ────────────────────────────────────
  static async sendAdminRequestNotification(superadmin, request) {
    const html = `<div style="${baseStyle}">
      ${header('Nouvelle demande d\'accès Admin')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${superadmin.prenom}</strong>,</p>
        <p style="color:#374151;">Une nouvelle demande d'accès administrateur vient d'être soumise.</p>
        <div style="background:#f0f9ff;border:1px solid# bae6fd;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#0369a1;"><strong>Candidat:</strong> ${request.prenom} ${request.nom}</p>
          <p style="margin:4px 0;color:#0369a1;"><strong> Email:</strong> ${request.email}</p>
          <p style="margin:4px 0;color:#0369a1;"><strong> Agence demandée:</strong> ${request.agenceNom || '—'}</p>
        </div>
        <p style="color:#374151;">Connectez-vous au dashboard pour approuver ou rejeter cette demande.</p>
        <div style="text-align:center;margin-top:24px;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/superadmin" 
             style="background:${BRAND_COLOR};color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">
            Voir la demande →
          </a>
        </div>
      `)}
      ${footer()}
    </div>`;
    await send(superadmin.email, ` Nouvelle demande admin — ${request.prenom} ${request.nom}`, html);
  }

  // ── Admin approved: notify the new admin ────────────────────────────────
  static async sendAdminApprovedEmail(adminUser, agenceNom) {
    const html = `<div style="${baseStyle}">
      ${header('Votre accès Admin a été approuvé !')}
      ${card(`
        <div style="text-align:center;margin-bottom:24px;">
          <div style="width:64px;height:64px;background:#d1fae5;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;font-size:28px;">✅</div>
        </div>
        <p style="color:#374151;">Bonjour <strong>${adminUser.prenom} ${adminUser.nom}</strong>,</p>
        <p style="color:#374151;">Félicitations ! Votre demande d'accès administrateur a été <strong style="color:#10b981;">approuvée</strong>.</p>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#15803d;"><strong> Agence assignée:</strong> ${agenceNom || '—'}</p>
          <p style="margin:4px 0;color:#15803d;"><strong>Votre email:</strong> ${adminUser.email}</p>
        </div>
        <p style="color:#374151;">Vous pouvez maintenant vous connecter et gérer votre agence.</p>
        <div style="text-align:center;margin-top:24px;">
          <a href="${process.env.FRONTEND_URL || 'http://localhost:5173'}/login"
             style="background:${BRAND_COLOR};color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;display:inline-block;">
            Se connecter →
          </a>
        </div>
      `)}
      ${footer()}
    </div>`;
    await send(adminUser.email, ' Accès Admin approuvé — FleetIQ', html);
  }

  // ── Admin rejected: notify the candidate ────────────────────────────────
  static async sendAdminRejectedEmail(adminUser) {
    const html = `<div style="${baseStyle}">
      ${header('Votre demande d\'accès Admin')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${adminUser.prenom} ${adminUser.nom}</strong>,</p>
        <p style="color:#374151;">Nous avons examiné votre demande d'accès administrateur.</p>
        <div style="background:#fef2f2;border:1px solid #fecaca;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:0;color:#dc2626;">Malheureusement, votre demande n'a pas pu être approuvée pour le moment.</p>
        </div>
        <p style="color:#374151;">Pour plus d'informations, veuillez contacter notre équipe.</p>
      `)}
      ${footer()}
    </div>`;
    await send(adminUser.email, ' Demande Admin — FleetIQ', html);
  }

  // ── Reservation confirmed & Loyalty Points credited ──────────────────────
  static async sendConfirmationEmail(reservation, user, pointsGagnes) {
    const pts = typeof pointsGagnes === 'number' ? pointsGagnes : Math.floor(reservation.prixTotal * 0.1);
    const totalPts = user.fidelite?.points || 0;
    const level = user.fidelite?.niveau || 'Bronze';
    const html = `<div style="${baseStyle}">
      ${header('Votre réservation est confirmée !')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${user.prenom}</strong>,</p>
        <p style="color:#374151;">Votre réservation a été <strong style="color:#10b981;">confirmée</strong> avec succès.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#374151;"><strong> Véhicule:</strong> ${reservation.vehicule?.marque || ''} ${reservation.vehicule?.modele || ''}</p>
          <p style="margin:4px 0;color:#374151;"><strong> Départ:</strong> ${new Date(reservation.dateDeb).toLocaleDateString('fr-FR')}</p>
          <p style="margin:4px 0;color:#374151;"><strong> Retour:</strong> ${new Date(reservation.dateFin).toLocaleDateString('fr-FR')}</p>
          <p style="margin:4px 0;color:#374151;"><strong> Montant:</strong> ${reservation.prixTotal} TND</p>
          <p style="margin:4px 0;color:#374151;"><strong> Référence:</strong> #${reservation._id}</p>
        </div>
        <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#15803d;"><strong>✨ Points de fidélité gagnés :</strong> +${pts} points</p>
          <p style="margin:4px 0;color:#15803d;"><strong>📊 Nouveau solde :</strong> ${totalPts} points (Niveau ${level})</p>
        </div>
        <p style="color:#374151;">Merci de votre confiance. À bientôt !</p>
      `)}
      ${footer()}
    </div>`;
    await send(user.email, ` Réservation confirmée & Points Fidélité — FleetIQ #${reservation._id}`, html);
  }

  // ── Return validated ─────────────────────────────────────────────────────
  static async sendReturnValidationEmail(reservation, user) {
    const html = `<div style="${baseStyle}">
      ${header('Restitution de votre véhicule validée')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${user.prenom}</strong>,</p>
        <p style="color:#374151;">La restitution de votre véhicule pour la réservation <strong>#${reservation._id}</strong> a été validée par notre agent.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#374151;"><strong> Véhicule:</strong> ${reservation.vehicule?.marque || ''} ${reservation.vehicule?.modele || ''}</p>
          <p style="margin:4px 0;color:#374151;"><strong> Date de retour effective:</strong> ${new Date().toLocaleDateString('fr-FR')} ${new Date().toLocaleTimeString('fr-FR', {hour: '2-digit', minute:'2-digit'})}</p>
          <p style="margin:4px 0;color:#374151;"><strong> Agence de restitution:</strong> ${reservation.agenceRetour?.nom || ''}</p>
        </div>
        <p style="color:#374151;">Nous espérons que votre voyage s'est bien déroulé. Merci d'avoir choisi FleetIQ !</p>
      `)}
      ${footer()}
    </div>`;
    await send(user.email, ` Restitution validée — FleetIQ #${reservation._id}`, html);
  }

  // ── Reminder ─────────────────────────────────────────────────────────────
  static async sendReminderEmail(reservation, user) {
    const html = `<div style="${baseStyle}">
      ${header('Votre location commence demain !')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${user.prenom}</strong>,</p>
        <p style="color:#374151;">Rappel : votre location <strong>commence demain</strong> !</p>
        <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#92400e;"><strong></strong> ${reservation.vehicule?.marque || ''} ${reservation.vehicule?.modele || ''}</p>
          <p style="margin:4px 0;color:#92400e;"><strong><Agence:</strong> ${reservation.agenceDepart?.nom || ''}</p>
        </div>
        <p style="color:#374151;"><strong>N'oubliez pas :</strong> Permis de conduire · Carte d'identité · Confirmation</p>
      `)}
      ${footer()}
    </div>`;
    await send(user.email, 'Rappel — Votre location commence demain', html);
  }

  // ── Cancellation ─────────────────────────────────────────────────────────
  static async sendCancellationEmail(reservation, user, tauxRemboursement) {
    const montantRembourse = (reservation.prixTotal * tauxRemboursement).toFixed(2);
    const html = `<div style="${baseStyle}">
      ${header('Annulation de réservation')}
      ${card(`
        <p style="color:#374151;">Bonjour <strong>${user.prenom}</strong>,</p>
        <p style="color:#374151;">Votre réservation <strong>#${reservation._id}</strong> a été annulée.</p>
        <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:16px;margin:16px 0;">
          <p style="margin:4px 0;color:#374151;"><strong> Montant original:</strong> ${reservation.prixTotal} TND</p>
          <p style="margin:4px 0;color:#374151;"><strong> Remboursement:</strong> ${Math.round(tauxRemboursement * 100)}%</p>
          <p style="margin:4px 0;color:#10b981;"><strong> Montant remboursé:</strong> ${montantRembourse} TND</p>
          <p style="margin:4px 0;color:#374151;"><strong>Délai:</strong> 3-5 jours ouvrables</p>
        </div>
      `)}
      ${footer()}
    </div>`;
    await send(user.email, ` Annulation — Remboursement ${Math.round(tauxRemboursement * 100)}% — FleetIQ`, html);
  }
}

module.exports = NotificationService;
