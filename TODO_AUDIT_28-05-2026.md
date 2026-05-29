# TODO — FleetIQ — Rapport d’Audit de Code (28 mai 2026)

## Étapes (toutes résolues)
1. ✅ Masquer les stack traces côté client dans `backend/controllers/statsController.js` (getAIDashboard) et garantir message générique en prod.
2. ⏳ Corriger la race condition de réservation : sécuriser `createReservation` avec transaction MongoDB + chevauchement vérifié dans la même transaction.
3. ✅ Corriger la race condition de paiement : anti-double-payment appliqué (check + index partiel unique + gestion 11000).
4. ✅ Ajouter contrainte/index partiel unique pour paiements payés : `Paiement` sur `(reservation, statut='paye')`.

5. ✅ Bloquer l’escalade de privilèges : whitelist des rôles autorisés dans `backend/controllers/adminController.js` (updateUser).
6. ✅ Validation minimale mot de passe : `backend/controllers/authController.js` — au moins 8 caractères dans `updatePassword`.
7. ⏳ Refresh tokens révocables : stocker refresh tokens en base, vérifier à refresh, supprimer au logout (si route existante) sinon ajouter.
8. ⏳ Rate limiter multi-instance : remplacer l’implémentation Map par `express-rate-limit` avec store Redis si possible, sinon implémentation store externe.
9. ⏳ Ajouter CSP : `backend/middleware/security.js`.
10. ✅ Validation ObjectId + dates passées dans `createReservation`.

11. ✅ Corriger doublon champ `État/état` dans `backend/models/Vehicule.js` (garder un seul champ et maintenir compat).



## Test & vérification
- Lancer `npm test` (backend) et vérifier les tests ciblés (reservations/paiements/auth/admin).
- Lancer `npm run lint` si configuré.

