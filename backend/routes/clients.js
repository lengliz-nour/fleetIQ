/**
 * ==============================================================================
 * FICHIER : routes/clients.js
 * RÔLE    : Contient la logique applicative pour le module clients
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Utilisateur = require('../models/Utilisateur');
const Reservation = require('../models/Reservation');
const { protect, authorize } = require('../middleware/auth');

const clientSelect = '-motDePasse';

router.use(protect, authorize('admin', 'superadmin'));

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function serializeClient(client) {
  const raw = client.toObject ? client.toObject() : client;
  delete raw.motDePasse;
  return {
    ...raw,
    id: raw._id,
    permis: raw.numPermis,
  };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

function getClientPayload(body, { creating = false } = {}) {
  const payload = {};
  const allowedFields = ['nom', 'prenom', 'email', 'telephone', 'adresse'];

  allowedFields.forEach((field) => {
    if (body[field] !== undefined) payload[field] = body[field];
  });

  if (body.numPermis !== undefined || body.permis !== undefined) {
    payload.numPermis = body.numPermis ?? body.permis;
  }

  if (creating) {
    const password = body.motDePasse || body.password;
    if (!password || password.length < 6) {
      const err = new Error('Le mot de passe doit contenir au moins 6 caracteres');
      err.status = 400;
      throw err;
    }

    payload.motDePasse = password;
    payload.role = 'client';
    payload.status = 'approved';
  }

  return payload;
}

function handleClientError(err, res) {
  if (err.code === 11000) {
    return res.status(400).json({ success: false, message: 'Email deja utilise' });
  }

  return res.status(err.status || 500).json({ success: false, message: err.message });
}

router.get('/', async (req, res) => {
  try {
    const clients = await Utilisateur.find({ role: 'client' })
      .select(clientSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: clients.length,
      data: clients.map(serializeClient),
    });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.get('/search', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    const filter = { role: 'client' };

    if (q) {
      const regex = new RegExp(escapeRegex(q), 'i');
      filter.$or = [
        { nom: regex },
        { prenom: regex },
        { email: regex },
        { telephone: regex },
        { numPermis: regex },
      ];
    }

    const clients = await Utilisateur.find(filter)
      .select(clientSelect)
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: clients.length,
      data: clients.map(serializeClient),
    });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.get('/stats', async (req, res) => {
  try {
    const since = new Date();
    since.setDate(since.getDate() - 30);

    const [total, nouveaux, actifs] = await Promise.all([
      Utilisateur.countDocuments({ role: 'client' }),
      Utilisateur.countDocuments({ role: 'client', createdAt: { $gte: since } }),
      Reservation.distinct('client', { statut: { $in: ['confirmee', 'en_cours'] } }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        total,
        actifs: actifs.length,
        nouveaux,
      },
    });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.post('/', async (req, res) => {
  try {
    const payload = getClientPayload(req.body, { creating: true });
    const client = await Utilisateur.create(payload);

    res.status(201).json({
      success: true,
      data: serializeClient(client),
    });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.get('/:id/historique', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }

    const client = await Utilisateur.findOne({ _id: req.params.id, role: 'client' }).select('_id');
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client non trouve' });
    }

    const reservations = await Reservation.find({ client: client._id })
      .populate('vehicule', 'marque modele immatriculation')
      .populate('agenceDepart agenceRetour', 'nom ville')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: reservations.length,
      data: reservations,
    });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.get('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }

    const client = await Utilisateur.findOne({ _id: req.params.id, role: 'client' }).select(clientSelect);
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client non trouve' });
    }

    res.status(200).json({ success: true, data: serializeClient(client) });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.put('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }

    const payload = getClientPayload(req.body);
    delete payload.motDePasse;
    delete payload.role;
    delete payload.status;

    const client = await Utilisateur.findOneAndUpdate(
      { _id: req.params.id, role: 'client' },
      payload,
      { new: true, runValidators: true }
    ).select(clientSelect);

    if (!client) {
      return res.status(404).json({ success: false, message: 'Client non trouve' });
    }

    res.status(200).json({ success: true, data: serializeClient(client) });
  } catch (err) {
    handleClientError(err, res);
  }
});

router.delete('/:id', async (req, res) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'ID invalide' });
    }

    const client = await Utilisateur.findOneAndDelete({ _id: req.params.id, role: 'client' });
    if (!client) {
      return res.status(404).json({ success: false, message: 'Client non trouve' });
    }

    res.status(200).json({ success: true, message: 'Client supprime' });
  } catch (err) {
    handleClientError(err, res);
  }
});

module.exports = router;
