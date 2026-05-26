# RAPPORT TECHNIQUE DE PROJET DE FIN D'Ã‰TUDES (PFE)
**Titre du Projet :** FleetIQ - Plateforme Intelligente de Gestion et de Location de Flotte Automobile
**Technologies :** Stack MERN (MongoDB, Express, React, Node.js)
**Domaine :** IngÃ©nierie Logicielle, Intelligence Artificielle Symbolique, Optimisation Logistique

---

## RÃ‰SUMÃ‰ EXÃ‰CUTIF

**FleetIQ** est une solution SaaS (Software as a Service) de nouvelle gÃ©nÃ©ration destinÃ©e Ã  la gestion multi-agences de flottes de vÃ©hicules. ConÃ§ue pour rÃ©soudre les problÃ©matiques de logistique complexe (dÃ©sÃ©quilibres de stock, transferts inter-agences) et d'expÃ©rience utilisateur (difficultÃ© de choix, tarifs non dynamiques), la plateforme se distingue par l'intÃ©gration de deux modules algorithmiques avancÃ©s : 
1. **Un Moteur de Recommandation (IA Symbolique)** pour orienter les clients.
2. **Un SystÃ¨me de "Smart Fleet Rebalancing" (Aide Ã  la DÃ©cision)** pour optimiser la logistique interne.

---

## 1. INTRODUCTION GÃ‰NÃ‰RALE

### 1.1 Contexte du Projet
Dans un marchÃ© de la location de voitures hautement concurrentiel, la diffÃ©renciation passe par l'optimisation des ressources et la personnalisation de l'expÃ©rience client. Les agences traditionnelles souffrent de processus manuels menant Ã  des dÃ©ficits locaux de vÃ©hicules ou, inversement, Ã  des surplus dormants qui coÃ»tent cher en maintenance et en dÃ©prÃ©ciation.

### 1.2 ProblÃ©matique
Comment concevoir une plateforme centralisÃ©e capable de gÃ©rer dynamiquement un rÃ©seau de location automobile tout en (1) maximisant le taux d'utilisation de la flotte via l'intelligence artificielle et (2) offrant un parcours utilisateur ultra-personnalisÃ© ?

### 1.3 Objectifs
- **Digitalisation complÃ¨te :** RÃ©servation, paiements, gestion de rÃ©seau.
- **RÃ©duction des coÃ»ts logistiques :** Identifier mathÃ©matiquement les besoins de transfert de vÃ©hicules (Relocation).
- **Aide Ã  la dÃ©cision client :** Guider l'utilisateur vers le vÃ©hicule parfait grÃ¢ce Ã  un scoring multicritÃ¨res transparent (Explainable AI).

---

## 2. Ã‰TUDE DE L'EXISTANT ET ANALYSE DES BESOINS

### 2.1 Limites des solutions actuelles
Les systÃ¨mes classiques (systÃ¨mes d'information hÃ©ritÃ©s ou simples applications CRUD) prÃ©sentent plusieurs dÃ©fauts :
- Absence de vision prÃ©dictive sur l'Ã©tat de la flotte.
- ExpÃ©rience utilisateur statique (simples filtres de recherche).
- IncapacitÃ© Ã  valoriser l'historique client (absence de programme de fidÃ©litÃ© automatisÃ©).

### 2.2 Besoins Fonctionnels
- **Espace Client :** Recherche de vÃ©hicules, RÃ©servation classique et One-Way (retour dans une autre ville), simulation de paiement, consultation des points de fidÃ©litÃ©.
- **Espace Administrateur d'Agence :** Suivi des vÃ©hicules locaux, validation des rÃ©servations, gestion des incidents.
- **Espace Super-Administrateur :** Vue macroscopique, tableau de bord des rÃ©Ã©quilibrages de la flotte, gestion globale.

### 2.3 Besoins Non-Fonctionnels
- **ScalabilitÃ© :** Architecture capable d'absorber une hausse des requÃªtes.
- **SÃ©curitÃ© :** Authentification robuste, isolation des donnÃ©es par agence (Multi-tenant logic).
- **Performance :** Calculs algorithmiques rapides et requÃªtes gÃ©ospatiales optimisÃ©es.

---

## 3. CONCEPTION ET ARCHITECTURE SYSTÃˆME

### 3.1 Choix Technologiques
Le choix de la **Stack MERN** s'est imposÃ© pour sa flexibilitÃ© et sa vÃ©locitÃ© :
- **MongoDB (Base de donnÃ©es NoSQL) :** IdÃ©al pour modÃ©liser des objets polymorphes (vÃ©hicules avec options variables) et stocker l'historique gÃ©ospatial complexe (GPS des agences).
- **Node.js & Express.js (Backend) :** Architecture non-bloquante (Event Loop) parfaite pour la gestion simultanÃ©e des Schedulers (CRON) et des algorithmes.
- **React.js & TailwindCSS (Frontend) :** CrÃ©ation d'une Single Page Application (SPA) ultra-rÃ©active, offrant une expÃ©rience "App-like" moderne.

### 3.2 Architecture MVC Ã‰tendue
Le backend est organisÃ© de maniÃ¨re hautement dÃ©couplÃ©e :
- `routes/` : Points d'entrÃ©e de l'API (Endpoints).
- `controllers/` : Traitement des requÃªtes HTTP (Req/Res) et dÃ©lÃ©gation.
- `services/` : **Le cÅ“ur du mÃ©tier**. Isolation complÃ¨te de la logique complexe (`scoringService.js`, `fleetBalanceService.js`).
- `models/` : SchÃ©mas Mongoose stricts avec validation des donnÃ©es.

### 3.3 ModÃ©lisation UML (AperÃ§u)
L'entitÃ© centrale est la **RÃ©servation**, qui lie un `Utilisateur` (Client) Ã  un `Vehicule`. Le systÃ¨me gÃ¨re la notion de `Agence` de dÃ©part et d'arrivÃ©e, permettant de dÃ©clencher la logique complexe du mode **One-Way** (calcul de distance et modification asynchrone des localisations de vÃ©hicules).

---

## 4. L'INTELLIGENCE DU SYSTÃˆME (VALEUR AJOUTÃ‰E PFE)

L'aspect innovant de FleetIQ repose sur ses deux moteurs algorithmiques qui agissent en synergie.

### 4.1 Moteur de Recommandation par IA Symbolique (Scoring)
Au lieu d'utiliser un modÃ¨le de Machine Learning type "boÃ®te noire", FleetIQ utilise un **SystÃ¨me d'InfÃ©rence MulticritÃ¨res (IA Symbolique)**. Cela rÃ©sout le problÃ¨me du "Cold Start" (plateforme jeune sans Big Data) et garantit une explicabilitÃ© totale (XAI - Explainable AI).

Chaque vÃ©hicule disponible est Ã©valuÃ© sur un score normalisÃ© entre 0 et 1 (100%), calculÃ© dynamiquement :
1. **Note de qualitÃ© (30%) :** BasÃ©e sur le rating global du vÃ©hicule.
2. **AdÃ©quation BudgÃ©taire (25%) :** Calcul de l'Ã©cart entre le prix rÃ©el et le budget maximal fixÃ© par l'utilisateur.
3. **ProximitÃ© GÃ©ographique (15%) :** Favorise les vÃ©hicules situÃ©s prÃ¨s du client.
4. **Surplus Logistique (10%) :** *CritÃ¨re innovant*. Si le vÃ©hicule se trouve dans une agence en "Surplus", son score augmente pour inciter le client Ã  le louer et ainsi aider l'entreprise Ã  vider le parc engorgÃ©.
5. **DisponibilitÃ© & FidÃ©litÃ© (20%) :** Correspondance avec la catÃ©gorie prÃ©fÃ©rÃ©e du client.

**ExplicabilitÃ© :** Le frontend reÃ§oit non seulement le score, mais un tableau de `badges` (ex: *"Aide au rÃ©Ã©quilibrage"*, *"Meilleur rapport qualitÃ©/prix"*) pour justifier le choix.

### 4.2 Module de Smart Fleet Rebalancing (Aide Ã  la dÃ©cision)
Ce module assiste les Super-Administrateurs. Il calcule si une intervention logistique est nÃ©cessaire.

**A. Calcul du Besoin (Need)**
`Besoin = Demande EstimÃ©e - Stock (VÃ©hicules disponibles)`
- La demande estimÃ©e mixe l'historique des rÃ©servations (30 jours) et les rÃ©servations futures confirmÃ©es (7 jours).
- Si Besoin > 0 = **Manque** (Risque de rupture).
- Si Besoin < 0 = **Surplus** (Immobilisation financiÃ¨re).

**B. ModÃ¨le de PÃ©nalitÃ© et de CoÃ»t**
Le systÃ¨me propose des relocalisations de la ville A vers la ville B. Il calcule un "Score Composite" qui dÃ©duit le coÃ»t de transport mathÃ©matique (Distance * Taux) et la baisse de la pÃ©nalitÃ© d'imbalancement globale.

**C. Simulation Stochastique (Monte Carlo)**
Afin d'anticiper l'incertitude du marchÃ©, une mÃ©thode de Monte Carlo lÃ©gÃ¨re gÃ©nÃ¨re des milliers de scÃ©narios de "chocs de demande" alÃ©atoires pour identifier les agences structurellement Ã  risque.

---

## 5. SÃ‰CURITÃ‰, FIABILITÃ‰ ET DÃ‰PLOIEMENT

### 5.1 SÃ©curitÃ© de l'API
- **Authentification Stateless :** Utilisation de JWT. Chaque requÃªte passe par un middleware `auth.js` qui dÃ©code le token.
- **Isolation des RÃ´les (RBAC) :** Le middleware `authorize('admin', 'superadmin')` empÃªche l'accÃ¨s aux routes sensibles. Un admin local ne peut interroger que la base de donnÃ©es liÃ©e Ã  son propre `agenceId`.
- **Protection des donnÃ©es :** Mot de passe hachÃ© par algorithme robuste (bcrypt) avant insertion en base.

### 5.2 TÃ¢ches AutomatisÃ©es (Schedulers)
Node-cron exÃ©cute des boucles en arriÃ¨re-plan :
- Mise Ã  jour automatique des statuts de rÃ©servation (`en_cours` â†’ `terminee`).
- Notifications automatiques aux agences en cas de dÃ©sÃ©quilibre prolongÃ© de la flotte.

---

## 6. CONCLUSION ET PERSPECTIVES

### 6.1 Bilan
Le projet FleetIQ rÃ©pond entiÃ¨rement Ã  sa problÃ©matique initiale. En remplaÃ§ant une gestion de flotte rÃ©active par une **approche proactive et algorithmique**, la plateforme s'impose comme un outil "Business-to-Business-to-Consumer" (B2B2C) de haute qualitÃ©. Le code modulaire, l'architecture propre et l'intÃ©gration de scoring d'IA symbolique prouvent la maturitÃ© technique du produit.

### 6.2 Perspectives d'Ã‰volution
- IntÃ©gration d'un modÃ¨le prÃ©dictif de sÃ©ries temporelles (ex: ARIMA ou rÃ©seaux LSTM) pour l'estimation de demande lorsque le Big Data sera suffisant.
- ImplÃ©mentation rÃ©elle d'une Gateway de paiement (ex: Stripe, Konnect) en production.
- Refonte de la carte Leaflet avec suivi GPS rÃ©el des vÃ©hicules (IoT).

