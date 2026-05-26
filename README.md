# ðŸš— FleetIQ â€” Plateforme Intelligente de Location de VÃ©hicules

> Projet de fin d'Ã©tudes (PFE) Â· Full-Stack React + Node.js + MongoDB + AI

---

## ðŸŽ¯ Description

**FleetIQ** est une plateforme SaaS complÃ¨te de location de vÃ©hicules conÃ§ue pour rÃ©soudre les dÃ©fis modernes des gestionnaires de flotte et des clients. Elle intÃ¨gre un **moteur de recommandation basÃ© sur l'IA (SystÃ¨me d'infÃ©rence)** pour les clients, un module de **Smart Fleet Rebalancing** pour l'optimisation des agences, la gestion des trajets One-Way, et un programme de **fidÃ©litÃ© gamifiÃ©**.

---

## ðŸ—ï¸ Stack Technique

| Couche | Technologie |
|---|---|
| Frontend | React 19 + Vite + React Router + TailwindCSS |
| Backend | Node.js + Express |
| Base de donnÃ©es | MongoDB + Mongoose |
| SÃ©curitÃ© / Auth | JWT (JSON Web Tokens) + Refresh Token + bcrypt |
| Architecture | MVC Ã‰tendu (Controllers, Services, Middlewares) |
| API Docs | Swagger (`swagger.yaml`) |

---

## ðŸ“ Structure du Projet

```
FleetIQ-FINAL/
â”œâ”€â”€ frontend/
â”‚   â””â”€â”€ src/
â”‚       â”œâ”€â”€ components/     # Composants rÃ©utilisables (VehicleCard, Toast, UI...)
â”‚       â”œâ”€â”€ pages/          # Pages principales (Home, VehicleDetail, AdminDashboard...)
â”‚       â”œâ”€â”€ services/       # Appels API (api.js, vehicleService.js, paymentService.js)
â”‚       â”œâ”€â”€ hooks/          # Hooks personnalisÃ©s
â”‚       â”œâ”€â”€ context/        # Contexte global (AuthContext.jsx)
â”‚       â””â”€â”€ routes/         # Gestion du routage et de la protection (ProtectedRoute)
â”œâ”€â”€ backend/
â”‚   â”œâ”€â”€ controllers/        # ContrÃ´leurs mÃ©tier (auth, reservations, agences...)
â”‚   â”œâ”€â”€ models/             # ModÃ¨les Mongoose (Utilisateur, Vehicule, Reservation...)
â”‚   â”œâ”€â”€ routes/             # DÃ©finition des endpoints REST
â”‚   â”œâ”€â”€ services/           # Logique complexe isolÃ©e (scoringService, fleetBalanceService)
â”‚   â”œâ”€â”€ middleware/         # SÃ©curitÃ©, validation, rÃ´les
â”‚   â””â”€â”€ scripts/            # Scripts de seed de la base de donnÃ©es
â””â”€â”€ README.md               # Ce fichier
```

---

## ðŸ¤– FonctionnalitÃ©s Intelligentes (AI & Optimisation)

### 1. Moteur de Recommandation (Symbolic AI)
Le systÃ¨me Ã©value chaque vÃ©hicule selon une sÃ©rie de critÃ¨res (Scoring sur 100) pour garantir la meilleure pertinence pour le client :
- **Note Globale** (30%)
- **AdÃ©quation Budget** (25%)
- **ProximitÃ© Agence** (15%)
- **Aide au rÃ©Ã©quilibrage de flotte** (10%)
- **DisponibilitÃ© ImmÃ©diate** (10%)
- **PrÃ©fÃ©rence client (FidÃ©litÃ©)** (10%)
- *Bonus contextuels (Ã©tat du vÃ©hicule, type de voyage).*

### 2. Smart Fleet Rebalancing (Decision Engine)
CÃ´tÃ© administrateur, le systÃ¨me analyse l'Ã©tat du rÃ©seau :
- Calcule le **Besoin EstimÃ©** (historique sur 30j vs rÃ©servations futures sur 7j).
- Identifie le statut d'une agence (**Surplus**, **Manque**, **Ã‰quilibre**).
- Propose des relocalisations optimisÃ©es via le calcul d'une **pÃ©nalitÃ© d'imbalancement**.
- IntÃ¨gre une **Simulation Monte Carlo** pour anticiper les pics de demande.

---

## ðŸ”‘ RÃ´les Utilisateur et Permissions

| RÃ´le | AccÃ¨s |
|---|---|
| `client` | Recherche, rÃ©servations One-Way, simulation de paiements, espace fidÃ©litÃ©. |
| `admin` | Gestionnaire local : vue sur son agence uniquement, validation vÃ©hicules/incidents. |
| `superadmin` | Vue rÃ©seau global : tableau de bord AI, gestion des admins, statistiques totales. |

---

## ðŸš€ Installation & Lancement

### 1. Configuration Backend
```bash
cd backend
npm install
# CrÃ©ez votre fichier .env basÃ© sur .env.example (MONGO_URI et JWT_SECRET)
npm run dev # Le serveur dÃ©marre sur le port 5000
```

### 2. Chargement des donnÃ©es (Seed)
Pour tester l'application avec des donnÃ©es complÃ¨tes :
```bash
cd backend
node scripts/seed-complet.js 
# InsÃ¨re des villes, agences, vÃ©hicules, et utilisateurs
```

### 3. Configuration Frontend
```bash
cd frontend
npm install
npm run dev # Le client dÃ©marre sur le port 5173
```

---

## ðŸ† FonctionnalitÃ©s Notables
- âœ… Recommandations par IA Symbolique avec gÃ©nÃ©ration d'explications (Badges).
- âœ… Smart Fleet Rebalancing et Simulation de trafic.
- âœ… Trajets One-Way (dÃ©part dans la ville A, retour dans la ville B) avec calcul de frais gÃ©ospatiaux.
- âœ… Programme de fidÃ©litÃ© Ã©volutif (Bronze â†’ Silver â†’ Gold â†’ Platinum).
- âœ… Simulation de passerelle de paiement.
- âœ… Tableaux de bord diffÃ©renciÃ©s et isolÃ©s par rÃ´le (Admin vs Superadmin).
- âœ… TÃ¢ches planifiÃ©es (CRON) pour la mise Ã  jour des rÃ©servations et des notifications.

---

## ðŸ“ Documents Utiles pour la Soutenance
- `PRESENTATION_JURY.md` â€” Le script complet et organisÃ© pour votre discours de soutenance.
- `backend/project-architecture-report.md` â€” Rapport technique de l'architecture.

