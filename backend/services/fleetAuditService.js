/**
 * ==============================================================================
 * FICHIER : services/fleetAuditService.js
 * RÔLE    : Service gérant la traçabilité et l'enregistrement d'audit des transferts de véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const FleetAuditLog = require('../models/FleetAuditLog');

class FleetAuditService {
  static async log(entry) {
    return FleetAuditLog.create(entry);
  }

  static async list({ type, limit = 100, since } = {}) {
    const filter = {};
    if (type) filter.type = type;
    if (since) filter.createdAt = { $gte: new Date(since) };
    return FleetAuditLog.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
  }
}

module.exports = FleetAuditService;
