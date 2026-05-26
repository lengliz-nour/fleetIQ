/**
 * ==============================================================================
 * FICHIER : controllers/vehiculeController.js
 * RÔLE    : Contrôleur gérant le catalogue, la recherche filtrée et le CRUD des véhicules
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Vehicule = require('../models/Vehicule');
const Reservation = require('../models/Reservation');
const logger = require('../config/logger');
const socketManager = require('../config/socketManager');

function emitToDashboards(event, payload) {
  try {
    const io = socketManager.getIO();
    if (io) {
      io.to('dashboard:admin').to('dashboard:superadmin').emit(event, payload);
    }
  } catch (err) {
    logger.warn(`Failed to emit socket event: ${err.message}`);
  }
}

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function toPositiveNumber(value, fieldName, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) {
    const err = new Error(`${fieldName} invalide`);
    err.status = 400;
    throw err;
  }
  return num;
}

function pickAllowed(source, allowedFields) {
  return allowedFields.reduce((acc, field) => {
    if (source[field] !== undefined) acc[field] = source[field];
    return acc;
  }, {});
}
 
/**
 * Récupère tous les véhicules avec filtres (ville, catégorie, statut, prix, etc.).
 * @route GET /api/vehicules
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste filtrée des véhicules
 */
exports.getVehicules = async (req, res) => {
  try {
    const { ville, categorie, statut, agence, search, minPrice, maxPrice, transmission } = req.query;
    const filter = {};
    
    // Normalise les libelles de statut acceptes par le frontend.
    if (statut === 'disponible') {
      filter.statut = 'disponible';
    } else if (statut === 'reservee' || statut === 'reserve' || statut === 'louee' || statut === 'louée') {
      filter.statut = { $in: ['reserve', 'louee'] };
    } else if (statut === 'maintenance') {
      filter.statut = 'en_maintenance';
    } else if (statut === 'en_transfert' || statut === 'transfert') {
      filter.statut = 'en_transfert';
    }
    
    if (categorie) filter.categorie = { $regex: new RegExp(`^${escapeRegex(categorie)}$`, 'i') };
    
    if (agence) filter.agence = agence;
    
    if (req.query.marque) filter.marque = req.query.marque;
    
    if (minPrice || maxPrice) {
      filter.tarifJour = {};
      const parsedMinPrice = toPositiveNumber(minPrice, 'minPrice', { min: 0, max: 10000 });
      const parsedMaxPrice = toPositiveNumber(maxPrice, 'maxPrice', { min: 0, max: 10000 });
      if (parsedMinPrice != null) filter.tarifJour.$gte = parsedMinPrice;
      if (parsedMaxPrice != null) filter.tarifJour.$lte = parsedMaxPrice;
    }
    
    if (transmission) {
      filter.transmission = { $regex: transmission, $options: 'i' };
    }
    
    if (req.query.places) {
      filter.nombrePlaces = parseInt(req.query.places, 10);
    }
    
    if (search) {
      filter.$or = [
        { marque: { $regex: search, $options: 'i' } },
        { modele: { $regex: search, $options: 'i' } }
      ];
    }
 
    // Filter by agence for admin users
    if (req.user?.role === 'admin' && req.user.agence) {
      filter.agence = req.user.agence._id || req.user.agence;
    }
 
    // Filtrer par ville avant le populate evite de charger des agences inutiles.
    if (ville) {
      const Agence = require('../models/Agence');
      const agencesVille = await Agence.find({ ville: { $regex: new RegExp(`^${escapeRegex(ville)}$`, 'i') } }).select('_id');
      const agenceIds = agencesVille.map(a => a._id);
      
      if (filter.agence) {
        filter.$and = [{ agence: filter.agence }, { agence: { $in: agenceIds } }];
        delete filter.agence;
      } else {
        filter.agence = { $in: agenceIds };
      }
    }

    // Pagination parameters
    const pageNum = parseInt(req.query.page, 10) || 1;
    const limitNum = parseInt(req.query.limit, 10) || 0; // If 0, return all
    const skipNum = (pageNum - 1) * limitNum;

    // Get count and results, support optional deduplication by brand/model
    const unique = req.query.unique === 'true';
    let totalCount;
    let totalPhysicalCars;
    let vehicules;

    if (unique) {
      const pipeline = [
        { $match: filter },
        {
          $group: {
            _id: { marque: '$marque', modele: '$modele' },
            doc: { $first: '$$ROOT' }
          }
        },
        { $replaceRoot: { newRoot: '$doc' } }
      ];

      const countPipeline = [...pipeline, { $count: 'total' }];
      const countResult = await Vehicule.aggregate(countPipeline);
      totalCount = countResult[0]?.total || 0;
      
      // Also get the true number of physical vehicles matching the filter
      totalPhysicalCars = await Vehicule.countDocuments(filter);

      const paginatedPipeline = [...pipeline, { $sort: { marque: 1, modele: 1 } }];
      if (skipNum > 0) paginatedPipeline.push({ $skip: skipNum });
      if (limitNum > 0) paginatedPipeline.push({ $limit: limitNum });

      const results = await Vehicule.aggregate(paginatedPipeline);
      vehicules = await Vehicule.populate(results, { path: 'agence', select: 'nom ville adresse' });
    } else {
      totalCount = await Vehicule.countDocuments(filter);
      totalPhysicalCars = totalCount;
      let query = Vehicule.find(filter).populate('agence', 'nom ville adresse');
      if (limitNum > 0) {
        query = query.skip(skipNum).limit(limitNum);
      }
      vehicules = await query;
    }
 
    res.json({ 
      success: true, 
      count: totalCount, 
      totalPhysicalCars,
      totalPages: limitNum > 0 ? Math.ceil(totalCount / limitNum) : 1,
      currentPage: pageNum,
      data: vehicules 
    });
  } catch (err) {
    logger.error(`getVehicules error: ${err.message}`, { stack: err.stack });
    res.status(err.status || 500).json({ success: false, message: err.message });
  }
};
 
/**
 * Retourne une synthese de flotte par ville pour les tableaux admin.
 * @route GET /api/vehicules/stats/flotte
 */
exports.getFleetStats = async (req, res) => {
  try {
    const filter = {};

    if (req.user?.role === 'admin' && req.user.agence) {
      filter.agence = req.user.agence._id || req.user.agence;
    }

    const vehicules = await Vehicule.find(filter)
      .populate('agence', 'ville')
      .populate('agenceActuelle', 'ville');

    const byVille = new Map();

    vehicules.forEach((vehicule) => {
      const ville = vehicule.villeActuelle || vehicule.agenceActuelle?.ville || vehicule.agence?.ville || 'Inconnue';
      const row = byVille.get(ville) || {
        ville,
        total: 0,
        disponibles: 0,
        reserves: 0,
        maintenance: 0,
        tauxDispo: 0,
      };

      row.total += 1;
      if (vehicule.statut === 'disponible') row.disponibles += 1;
      if (vehicule.statut === 'reserve' || vehicule.statut === 'louee') row.reserves += 1;
      if (vehicule.statut === 'en_maintenance') row.maintenance += 1;

      byVille.set(ville, row);
    });

    const data = Array.from(byVille.values())
      .map((row) => ({
        ...row,
        tauxDispo: row.total ? Math.round((row.disponibles / row.total) * 100) : 0,
      }))
      .sort((a, b) => a.ville.localeCompare(b.ville));

    res.json({ success: true, count: data.length, data });
  } catch (err) {
    logger.error(`getFleetStats error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Liste les vehicules disponibles, avec filtres ville et dates optionnels.
 * @route GET /api/vehicules/disponibles
 */
exports.getDisponibles = async (req, res) => {
  try {
    const { ville, debut, fin, dateDebut, dateFin } = req.query;
    const filter = { statut: 'disponible' };

    if (ville) {
      const Agence = require('../models/Agence');
      const agencesVille = await Agence.find({
        ville: { $regex: new RegExp(`^${escapeRegex(ville)}$`, 'i') },
      }).select('_id');
      filter.agence = { $in: agencesVille.map((agence) => agence._id) };
    }

    const startRaw = debut || dateDebut;
    const endRaw = fin || dateFin;
    if (startRaw && endRaw) {
      const start = new Date(startRaw);
      const end = new Date(endRaw);

      if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
        return res.status(400).json({ success: false, message: 'Dates invalides' });
      }

      const reservedIds = await Reservation.distinct('vehicule', {
        statut: { $nin: ['annulee', 'terminee'] },
        dateDeb: { $lt: end },
        dateFin: { $gt: start },
      });

      filter._id = { $nin: reservedIds };
    }

    const vehicules = await Vehicule.find(filter).populate('agence', 'nom ville adresse');
    res.json({ success: true, count: vehicules.length, data: vehicules });
  } catch (err) {
    logger.error(`getDisponibles error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Liste les vehicules d'une categorie.
 * @route GET /api/vehicules/categorie/:categorie
 */
exports.getByCategorie = async (req, res) => {
  try {
    const categorie = String(req.params.categorie || '').trim();
    const filter = {
      categorie: { $regex: new RegExp(`^${escapeRegex(categorie)}$`, 'i') },
    };

    if (req.user?.role === 'admin' && req.user.agence) {
      filter.agence = req.user.agence._id || req.user.agence;
    }

    const vehicules = await Vehicule.find(filter).populate('agence', 'nom ville adresse');
    res.json({ success: true, count: vehicules.length, data: vehicules });
  } catch (err) {
    logger.error(`getByCategorie error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère un véhicule spécifique par son ID.
 * @route GET /api/vehicules/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails du véhicule
 * @returns {Object} 400 - ID invalide
 * @returns {Object} 404 - Véhicule non trouvé
 */
exports.getVehicule = async (req, res) => {
  try {
    const id = req.params.id;
    
    // Validate ObjectId format
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return res.status(400).json({ 
        success: false, 
        message: `ID invalide: ${id} (format MongoDB ObjectId requis)` 
      });
    }
    
    const vehicule = await Vehicule.findById(id).populate('agence');
    
    if (!vehicule) {
      return res.status(404).json({ success: false, message: 'Véhicule non trouvé' });
    }
    
    res.json({ success: true, data: vehicule });
  } catch (err) {
    logger.error(`getVehicule error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Crée un nouveau véhicule (Admin/SuperAdmin).
 * L'admin est forcé de créer le véhicule pour sa propre agence.
 * @route POST /api/vehicules
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Véhicule créé
 * @returns {Object} 403 - Admin non assigné à une agence
 */
exports.createVehicule = async (req, res) => {
  try {
    // If admin, force agence to be their own
    if (req.user.role === 'admin') {
      if (!req.user.agence) {
        return res.status(403).json({ 
          success: false, 
          message: 'Admin non assigné à une agence' 
        });
      }
      req.body.agence = req.user.agence._id || req.user.agence;
    }
 
    // Si aucun statut n'est fourni, le vehicule est disponible par defaut.
    if (!req.body.statut) {
      req.body.statut = 'disponible';
    }
 
    const vehicule = await Vehicule.create(req.body);
 
    // Initialiser villeActuelle depuis l'agence
    const Agence = require('../models/Agence');
    const agence = await Agence.findById(vehicule.agence);
    if (agence) {
      await vehicule.mettreAJourLocalisation(agence, 'initial');
    }
 
    emitToDashboards('vehicle:updated', vehicule);

    res.status(201).json({ success: true, data: vehicule });
  } catch (err) {
    logger.error(`createVehicule error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Met à jour un véhicule existant (Admin/SuperAdmin).
 * L'admin ne peut modifier que les véhicules de son agence.
 * @route PUT /api/vehicules/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Véhicule mis à jour
 * @returns {Object} 403 - Accès refusé (mauvaise agence)
 * @returns {Object} 404 - Véhicule non trouvé
 */
exports.updateVehicule = async (req, res) => {
  try {
    const vehicule = await Vehicule.findById(req.params.id);
    if (!vehicule) {
      return res.status(404).json({ success: false, message: 'Véhicule non trouvé' });
    }
 
    // Check if admin can modify this vehicle
    if (req.user.role === 'admin') {
      const vehiculeAgenceId = vehicule.agence?._id?.toString() || vehicule.agence?.toString();
      const userAgenceId = req.user.agence?._id?.toString() || req.user.agence?.toString();
      
      if (vehiculeAgenceId !== userAgenceId) {
        return res.status(403).json({ 
          success: false, 
          message: 'Vous ne pouvez modifier que les véhicules de votre agence' 
        });
      }
    }
 
    const allowedUpdates = [
      'immatriculation',
      'marque',
      'modele',
      'annee',
      'categorie',
      'tarifJour',
      'statut',
      'images',
      'image',
      'description',
      'nombrePlaces',
      'transmission',
      'carburant',
      'rating',
      'nombreAvis',
    ];
    Object.assign(vehicule, pickAllowed(req.body, allowedUpdates));
    await vehicule.save();
 
    emitToDashboards('vehicle:updated', vehicule);

    res.json({ success: true, data: vehicule });
  } catch (err) {
    logger.error(`updateVehicule error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Supprime un véhicule (Admin/SuperAdmin).
 * L'admin ne peut supprimer que les véhicules de son agence.
 * @route DELETE /api/vehicules/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Message de succès
 * @returns {Object} 403 - Accès refusé (mauvaise agence)
 * @returns {Object} 404 - Véhicule non trouvé
 */
exports.deleteVehicule = async (req, res) => {
  try {
    const vehicule = await Vehicule.findById(req.params.id);
    if (!vehicule) {
      return res.status(404).json({ success: false, message: 'Véhicule non trouvé' });
    }
 
    // Check if admin can delete this vehicle
    if (req.user.role === 'admin') {
      const vehiculeAgenceId = vehicule.agence?._id?.toString() || vehicule.agence?.toString();
      const userAgenceId = req.user.agence?._id?.toString() || req.user.agence?.toString();
      
      if (vehiculeAgenceId !== userAgenceId) {
        return res.status(403).json({ 
          success: false, 
          message: 'Vous ne pouvez supprimer que les véhicules de votre agence' 
        });
      }
    }
 
    await Vehicule.findByIdAndDelete(req.params.id);
    emitToDashboards('vehicle:updated', { _id: req.params.id, deleted: true });
    res.json({ success: true, message: 'Véhicule supprimé' });
  } catch (err) {
    logger.error(`deleteVehicule error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};
 
/**
 * Récupère l'historique complet d'un véhicule (Localisations + Réservations).
 * @route GET /api/vehicules/:id/historique
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Données d'historique (réservations, localisations, stats)
 * @returns {Object} 404 - Véhicule non trouvé
 */
exports.getHistorique = async (req, res) => {
  try {
    const vehicule = await Vehicule.findById(req.params.id)
      .populate('agence', 'nom ville')
      .populate('agenceActuelle', 'nom ville')
      .populate('historiqueLocalisations.agence', 'nom ville');
 
    if (!vehicule) {
      return res.status(404).json({ success: false, message: 'Véhicule non trouvé' });
    }
 
    const reservations = await Reservation.find({ vehicule: vehicule._id })
      .populate('client', 'nom prenom')
      .populate('agenceDepart agenceRetour', 'nom ville')
      .sort({ createdAt: -1 })
      .select('client agenceDepart agenceRetour dateDeb dateFin statut prixTotal isOneWay fraisOneWay createdAt');
 
    res.json({
      success: true,
      data: {
        vehicule: {
          _id: vehicule._id,
          marque: vehicule.marque,
          modele: vehicule.modele,
          immatriculation: vehicule.immatriculation,
          villeActuelle: vehicule.villeActuelle,
          agenceActuelle: vehicule.agenceActuelle,
        },
        localisations: vehicule.historiqueLocalisations.sort((a, b) => new Date(b.date) - new Date(a.date)),
        reservations,
        stats: {
          totalReservations: reservations.length,
          totalOneWay: reservations.filter(r => r.isOneWay).length,
          revenuTotal: reservations.filter(r => r.statut !== 'annulee').reduce((s, r) => s + (r.prixTotal || 0), 0),
          villesVisitees: [...new Set(vehicule.historiqueLocalisations.map(h => h.ville).filter(Boolean))]
        }
      }
    });
  } catch (err) {
    logger.error(`getHistorique error: ${err.message}`, { stack: err.stack });
    res.status(500).json({ success: false, message: err.message });
  }
};
