/**
 * ==============================================================================
 * FICHIER : controllers/adminController.js
 * RÔLE    : Contrôleur gérant les opérations d'administration globale de la plateforme
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const Utilisateur = require('../models/Utilisateur');
const Agence = require('../models/Agence');
const socketManager = require('../config/socketManager');

function emitToDashboards(event, payload) {
  try {
    const io = socketManager.getIO();
    if (io) {
      io.to('dashboard:superadmin').emit(event, payload);
    }
  } catch (err) {
    console.error(`Failed to emit socket event: ${err.message}`);
  }
}

/**
 * Récupère tous les utilisateurs filtrés par rôle ou agence (SuperAdmin).
 * @route GET /api/admin/users
 * @param {Object} req - Objet de la requête Express (query: role, agence)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des utilisateurs
 */
exports.getAllUsers = async (req, res) => {
  try {
    const { role, agence } = req.query;
    const filter = {};
    
    if (role) filter.role = role;
    if (agence) filter.agence = agence;

    const users = await Utilisateur.find(filter)
      .select('-motDePasse')
      .populate('agence', 'nom ville')
      .sort({ createdAt: -1 });

    res.json({ 
      success: true, 
      count: users.length, 
      data: users 
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les détails d'un utilisateur spécifique.
 * @route GET /api/admin/users/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Détails de l'utilisateur
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.getUser = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.params.id)
      .select('-motDePasse')
      .populate('agence', 'nom ville adresse');

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'Utilisateur non trouvé' 
      });
    }

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Crée un nouvel administrateur et l'assigne éventuellement à une agence (SuperAdmin).
 * @route POST /api/admin/users
 * @param {Object} req - Objet de la requête Express (body: nom, prenom, email, motDePasse, role, agenceId)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 201 - Administrateur créé
 * @returns {Object} 400 - Champs manquants ou erreur validation
 */
exports.createAdmin = async (req, res) => {
  try {
    const { nom, prenom, email, motDePasse, role, agenceId } = req.body;

    // Validate required fields
    if (!nom || !prenom || !email || !motDePasse) {
      return res.status(400).json({ 
        success: false, 
        message: 'Tous les champs requis: nom, prenom, email, motDePasse' 
      });
    }

    // Check if email exists
    const exists = await Utilisateur.findOne({ email });
    if (exists) {
      return res.status(400).json({ 
        success: false, 
        message: 'Email déjà utilisé' 
      });
    }

    // If creating admin, agence is required
    if (role === 'admin' && !agenceId) {
      return res.status(400).json({ 
        success: false, 
        message: 'agenceId requis pour créer un admin' 
      });
    }

    // Validate agence exists
    if (agenceId) {
      const agence = await Agence.findById(agenceId);
      if (!agence) {
        return res.status(404).json({ 
          success: false, 
          message: 'Agence non trouvée' 
        });
      }
    }

    // Create user
    const userData = {
      nom,
      prenom,
      email,
      motDePasse,
      role: role || 'admin',
      status: 'approved'
    };

    if (agenceId) {
      userData.agence = agenceId;
    }

    const user = await Utilisateur.create(userData);

    // Update agence with admin reference
    if (agenceId) {
      await Agence.findByIdAndUpdate(agenceId, { admin: user._id });
    }

    // Return user without password
    const userResponse = await Utilisateur.findById(user._id)
      .select('-motDePasse')
      .populate('agence', 'nom ville');

    res.status(201).json({ 
      success: true, 
      data: userResponse 
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Assigne un administrateur existant à une agence (SuperAdmin).
 * @route PUT /api/admin/users/:id/assign-agence
 * @param {Object} req - Objet de la requête Express (body: agenceId)
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Utilisateur mis à jour
 * @returns {Object} 404 - Agence ou Utilisateur non trouvé
 */
exports.assignAgence = async (req, res) => {
  try {
    const { agenceId } = req.body;

    if (!agenceId) {
      return res.status(400).json({ 
        success: false, 
        message: 'agenceId requis' 
      });
    }

    // Validate agence exists
    const agence = await Agence.findById(agenceId);
    if (!agence) {
      return res.status(404).json({ 
        success: false, 
        message: 'Agence non trouvée' 
      });
    }

    // Get user
    const user = await Utilisateur.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'Utilisateur non trouvé' 
      });
    }

    // Only admin role can be assigned to agence
    if (user.role !== 'admin') {
      return res.status(400).json({ 
        success: false, 
        message: 'Seul un admin peut être assigné à une agence' 
      });
    }

    // Remove old admin reference if exists
    if (user.agence) {
      await Agence.findByIdAndUpdate(user.agence, { $unset: { admin: 1 } });
    }

    // Update user
    user.agence = agenceId;
    await user.save();

    // Update agence
    agence.admin = user._id;
    await agence.save();

    const updatedUser = await Utilisateur.findById(user._id)
      .select('-motDePasse')
      .populate('agence', 'nom ville');

    res.json({ 
      success: true, 
      data: updatedUser,
      message: `Admin assigné à l'agence ${agence.nom}` 
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Met à jour les informations d'un utilisateur (SuperAdmin).
 * @route PUT /api/admin/users/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Utilisateur mis à jour
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.updateUser = async (req, res) => {
  try {
    const { nom, prenom, email, role, telephone } = req.body;

    // Whitelist de rôles modifiables pour éviter l'escalade de privilèges.
    const reqRole = req.user?.role;
    const allowedRoles = reqRole === 'superadmin' ? ['admin', 'client'] : [];

    if (role !== undefined && role !== null) {
      if (!allowedRoles.includes(role)) {
        return res.status(403).json({
          success: false,
          message: 'Modification de rôle non autorisée'
        });
      }
    }

    const update = { nom, prenom, email, telephone };
    if (role !== undefined && role !== null) update.role = role;

    const user = await Utilisateur.findByIdAndUpdate(
      req.params.id,
      update,
      { new: true, runValidators: true }
    ).select('-motDePasse').populate('agence', 'nom ville');

    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'Utilisateur non trouvé' 
      });
    }

    res.json({ success: true, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Supprime un utilisateur (SuperAdmin).
 * Retire également la référence admin de l'agence associée si applicable.
 * @route DELETE /api/admin/users/:id
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Message de succès
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.deleteUser = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.params.id);
    
    if (!user) {
      return res.status(404).json({ 
        success: false, 
        message: 'Utilisateur non trouvé' 
      });
    }

    // Remove admin reference from agence if exists
    if (user.role === 'admin' && user.agence) {
      await Agence.findByIdAndUpdate(user.agence, { $unset: { admin: 1 } });
    }

    await Utilisateur.findByIdAndDelete(req.params.id);

    res.json({ 
      success: true, 
      message: 'Utilisateur supprimé avec succès' 
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère un aperçu global des statistiques du système (SuperAdmin).
 * @route GET /api/admin/stats/overview
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Statistiques globales (utilisateurs, agences, véhicules, réservations)
 */
exports.getSystemOverview = async (req, res) => {
  try {
    const Reservation = require('../models/Reservation');
    const Vehicule = require('../models/Vehicule');

    const stats = {
      users: {
        total: await Utilisateur.countDocuments(),
        clients: await Utilisateur.countDocuments({ role: 'client' }),
        admins: await Utilisateur.countDocuments({ role: 'admin' }),
        superadmins: await Utilisateur.countDocuments({ role: 'superadmin' })
      },
      agences: {
        total: await Agence.countDocuments(),
        withAdmin: await Agence.countDocuments({ admin: { $exists: true, $ne: null } }),
        withoutAdmin: await Agence.countDocuments({ admin: { $exists: false } })
      },
      vehicules: {
        total: await Vehicule.countDocuments(),
        disponibles: await Vehicule.countDocuments({ statut: 'disponible' }),
        reserves: await Vehicule.countDocuments({
          statut: 'reserve'
        }),
        loues: await Vehicule.countDocuments({ statut: 'louee' })
      },
      reservations: {
        total: await Reservation.countDocuments(),
        enAttente: await Reservation.countDocuments({ statut: 'en_attente' }),
        confirmees: await Reservation.countDocuments({ statut: 'confirmee' }),
        terminees: await Reservation.countDocuments({ statut: 'terminee' })
      }
    };

    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Récupère les demandes de compte administrateur en attente de validation.
 * @route GET /api/admin/requests
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Liste des demandes en attente
 */
exports.getPendingRequests = async (req, res) => {
  try {
    const requests = await Utilisateur.find({ role: 'admin', status: 'pending' })
      .select('-motDePasse')
      .populate('adminRequest.agenceId', 'nom ville')
      .sort({ createdAt: -1 });
    res.json({ success: true, count: requests.length, data: requests });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Approuve une demande de compte administrateur.
 * Assigne l'agence et envoie un email de notification (SuperAdmin).
 * @route PUT /api/admin/requests/:id/approve
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Utilisateur approuvé
 * @returns {Object} 400 - Demande déjà traitée
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.approveRequest = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.params.id).populate('adminRequest.agenceId', 'nom');
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    if (user.status !== 'pending') return res.status(400).json({ success: false, message: 'Demande déjà traitée' });

    user.status = 'approved';
    user.agence = user.adminRequest?.agenceId?._id || user.adminRequest?.agenceId;
    user.adminRequest.reviewedAt = new Date();
    user.adminRequest.reviewedBy = req.user._id;
    await user.save();

    // Send approval email
    try {
      const NotificationService = require('../services/notificationService');
      const agenceNom = user.adminRequest?.agenceId?.nom || user.adminRequest?.agenceNom || '—';
      await NotificationService.sendAdminApprovedEmail(user, agenceNom);
    } catch (_) {}

    emitToDashboards('admin:request-updated', user);

    res.json({ success: true, message: `Admin ${user.email} approuvé avec succès`, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Rejette une demande de compte administrateur.
 * Envoie un email de notification de rejet (SuperAdmin).
 * @route PUT /api/admin/requests/:id/reject
 * @param {Object} req - Objet de la requête Express
 * @param {Object} res - Objet de la réponse Express
 * @returns {Object} 200 - Utilisateur rejeté
 * @returns {Object} 400 - Demande déjà traitée
 * @returns {Object} 404 - Utilisateur non trouvé
 */
exports.rejectRequest = async (req, res) => {
  try {
    const user = await Utilisateur.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Utilisateur non trouvé' });
    if (user.status !== 'pending') return res.status(400).json({ success: false, message: 'Demande déjà traitée' });

    user.status = 'rejected';
    user.adminRequest.reviewedAt = new Date();
    user.adminRequest.reviewedBy = req.user._id;
    await user.save();

    // Send rejection email
    try {
      const NotificationService = require('../services/notificationService');
      await NotificationService.sendAdminRejectedEmail(user);
    } catch (_) {}

    emitToDashboards('admin:request-updated', user);

    res.json({ success: true, message: `Demande de ${user.email} rejetée`, data: user });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
