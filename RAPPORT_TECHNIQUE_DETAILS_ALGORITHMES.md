# 🎓 RAPPORT D'INGÉNIERIE ALGORITHMIQUE & TECHNIQUE (PFE)
## Sujet : Modules Décisionnels et Prédictifs de FleetIQ — IA Symbolique, Rééquilibrage Logistique, Simulation de Monte Carlo & Relocation Collaborative

---

## 📄 RÉSUMÉ EXÉCUTIF
Ce rapport technique complet a été rédigé à l'attention de l'encadrant(e) universitaire et du jury de soutenance. Il détaille de manière exhaustive l'architecture logicielle, les bases mathématiques et les choix de conception des moteurs algorithmiques avancés intégrés au projet **FleetIQ**.

L'innovation du projet repose sur le couplage entre :
1. **Un Moteur de Recommandation fondé sur l'IA Symbolique (Explainable AI - XAI)** pour guider l'utilisateur.
2. **Un Moteur Logistique d'Aide à la Décision ("Smart Fleet Rebalancing")** combinant des modèles de pénalités d'imbalancement et des simulations stochastiques de **Monte Carlo** pour anticiper les chocs de demande.
3. **Un workflow opérationnel de Relocation Intelligente** reposant sur un modèle collaboratif d'auto-optimisation réseau (**Trajets One-Way** récompensés par des bons de réduction).

---

## 1. CONCEPTION ARCHITECTURALE DU BACKEND

L'application FleetIQ est conçue selon une architecture **MVC Étendue (Model-View-Controller)** et repose sur la **Stack MERN** (MongoDB, Express, React, Node.js). 

```mermaid
graph TD
    Client[Navigateur Frontend / React SPA] -->|Requêtes HTTP REST| Router[Routes Express / routes/]
    Router -->|Filtrage & Rôles RBAC| Controller[Contrôleurs Express / controllers/]
    Controller -->|Interrogation Cache RAM| Cache{Cache Actif ?}
    Cache -->|Oui - Hit| ResponseCache[Retour Immédiat JSON]
    Cache -->|Non - Miss| Services[Services Métier Algorithmiques / services/]
    Services -->|Requêtes Mongoose / Agrégation| Models[Modèles MongoDB / models/]
    Models -->|Données Brutes| Database[(Base MongoDB)]
```

### 1.1 Découplage de la Logique Métier
Pour garantir la maintenabilité du système et respecter le principe de **responsabilité unique (Single Responsibility Principle)**, le backend sépare strictement la réception des flux réseau de l'exécution des algorithmes :
*   **Couche d'exposition (`routes/`)** : Configure les points d'entrée et applique les middlewares d'authentification (`auth.js`) et d'autorisation de rôles (`authorize('admin', 'superadmin')`).
*   **Couche de contrôle (`controllers/statsController.js`)** : Intercepte les paramètres de requête HTTP, gère le stockage en cache et prépare la structure des réponses HTTP JSON.
*   **Couche de service (`services/fleetBalanceService.js`, `services/relocationService.js`)** : Implémente la logique purement algorithmique, les calculs mathématiques complexes et les simulations stochastiques. Elle ne dépend d'aucune requête HTTP ou réponse Express directe.

### 1.2 Stratégie d'Optimisation par Cache Applicatif
Afin d'éviter d'exécuter des pipelines d'agrégation MongoDB coûteux en temps de calcul à chaque fois qu'un utilisateur rafraîchit son Dashboard, un système de cache mémoire de type **TTL (Time-To-Live)** a été intégré au niveau de `statsController.js`.

```javascript
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // Durée de vie du cache : 5 minutes

function getCached(key) {
  const cached = cache.get(key);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return cached.data;
  }
  return null;
}

function setCache(key, data) {
  cache.set(key, { data, timestamp: Date.now() });
}
```

*   **Avantage académique :** Cette implémentation garantit une complexité en temps de $O(1)$ pour l'accès aux données lors des lectures répétées, réduisant drastiquement les accès disque à la base MongoDB et allégeant le CPU du serveur applicatif Node.js.

---

## 2. DÉTAILS DE MODÉLISATION DE LA BASE DE DONNÉES (MONGOOSE SCHEMAS)

Pour orchestrer ce réseau décisionnel complexe, les schémas de la base de données doivent refléter à la fois l'historique transactionnel et l'état opérationnel des véhicules. Les relations ont été modélisées sous forme de références strictes indexées (`ObjectIds`).

### 2.1 Schéma `SmartRelocation` (Propositions de transferts)
Définit dans `models/SmartRelocation.js`, ce modèle stocke le calcul composite de rééquilibrage de flotte pour chaque paire d'agences :

```javascript
const smartRelocationSchema = new mongoose.Schema({
  agenceSurplus: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  agenceManque: { type: mongoose.Schema.Types.ObjectId, ref: 'Agence', required: true },
  nombreVehicules: { type: Number, required: true },
  scoreOptimisation: { type: Number, default: 0 },
  scoreComposite: { type: Number },
  transportCostDT: { type: Number },
  imbalancePenaltyBefore: { type: Number },
  imbalancePenaltyAfter: { type: Number },
  imbalancePenalty: { type: Number },
  statut: { 
    type: String, 
    enum: ['suggere', 'approuve', 'en_cours', 'termine', 'annule'], 
    default: 'suggere' 
  },
  vehicules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule' }],
  notes: { type: String }
}, { timestamps: true });
```

### 2.2 Schéma `RelocationMission` (Suivi logistique)
Ce schéma représente l'ordre de transfert concret initié par le gestionnaire. Il lie les véhicules concernés à un conducteur et à un bon de réduction (`bonus`) qui sera proposé à la communauté de clients :

```javascript
const relocationMissionSchema = new mongoose.Schema({
  smartRelocation: { type: mongoose.Schema.Types.ObjectId, ref: 'SmartRelocation' },
  villeDepart: { type: String, required: true },
  villeArrivee: { type: String, required: true },
  vehicules: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Vehicule' }],
  dateLimite: { type: Date },
  etatMission: { 
    type: String, 
    enum: ['en_attente', 'en_cours', 'terminee', 'annulee'], 
    default: 'en_attente' 
  },
  bonus: { type: mongoose.Schema.Types.ObjectId, ref: 'BonusRelocation' },
  conducteur: { type: mongoose.Schema.Types.ObjectId, ref: 'Utilisateur' }
}, { timestamps: true });
```

### 2.3 Schéma `BonusRelocation` (Mécanisme d'incitation collaborative)
Le coupon de réduction créé dynamiquement lors de l'activation d'une mission de rééquilibrage :

```javascript
const bonusRelocationSchema = new mongoose.Schema({
  typeBon: { type: String, enum: ['reduction', 'credit', 'gratuit'], required: true },
  valeur: { type: Number, required: true },
  description: { type: String },
  utilise: { type: Boolean, default: false }
}, { timestamps: true });
```

---

## 3. MOTEUR DE RECOMMANDATION PAR IA SYMBOLIQUE & IA EXPLICABLE (XAI)

### 3.1 Pourquoi avoir évité les modèles "boîte noire" de Machine Learning ?
La plupart des systèmes de recommandation actuels utilisent des réseaux de neurones (type filtrage collaboratif profond). Cependant, ces approches souffrent de deux limites majeures en production pour une startup de location :
1.  **Le problème de Cold Start (Démarrage à froid) :** Si la plateforme vient de démarrer ou si un nouveau véhicule est enregistré, les algorithmes de Machine Learning n'ont pas assez d'historique de clics/réservations pour faire des recommandations précises.
2.  **L'absence d'explicabilité (Boîte noire) :** Un réseau de neurones est incapable d'expliquer *pourquoi* il a choisi un véhicule plutôt qu'un autre. Les régulateurs européens et les comités scientifiques encouragent la transition vers la **XAI (Explainable Artificial Intelligence)** pour instaurer une relation de confiance avec l'utilisateur.

**La Solution FleetIQ :** Un moteur hybride basé sur **l'IA Symbolique (Inférence Multi-critères)**. Le score est calculé par une série de règles déterministes codifiées par l'expert métier.

### 3.2 Modèle Mathématique de Scoring du Véhicule
Pour chaque véhicule disponible $v$, le score global normalisé $S(v) \in [0, 1]$ est la somme pondérée de 8 critères distincts, calculé au niveau du service `recommendation/scoringService.js` :

$$S(v) = \min\left(1, \ w_1 \cdot R(v) + w_2 \cdot B(v) + w_3 \cdot P(v) + w_4 \cdot D(v) + w_5 \cdot L(v) + w_6 \cdot F(v) + \text{Bonus}_{\text{État}}(v) + \text{Bonus}_{\text{Voyage}}(v)\right)$$

Où les poids des critères principaux sont définis comme suit :
*   $w_1 = 0.30$ (Qualité / Note globale du véhicule).
*   $w_2 = 0.25$ (Adéquation budgétaire).
*   $w_3 = 0.15$ (Proximité géographique).
*   $w_4 = 0.10$ (Disponibilité opérationnelle).
*   $w_5 = 0.10$ (Aide au rééquilibrage de flotte).
*   $w_6 = 0.10$ (Fidélité et préférences historiques).

#### 1. Note de Qualité / Rating ($R(v)$)
Normalisation de la note sur 5 étoiles de la voiture :
$$R(v) = \frac{\text{Rating}(v)}{5}$$

#### 2. Adéquation Budgétaire ($B(v)$)
Calcule à quel point le tarif journalier du véhicule $T_v$ est inférieur au budget maximal $B_{\max}$ fixé par le filtre de l'utilisateur. Si la voiture est trop chère, le score budgétaire descend à 0 :
$$B(v) = \max\left(0, \ 1 - \frac{T_v}{B_{\max}}\right)$$

#### 3. Proximité Géographique ($P(v)$)
Plus la distance $d(v)$ (en km) calculée géospatialement par rapport aux coordonnées de l'utilisateur est élevée, plus le score de proximité diminue de manière non-linéaire (lissage hyperbolique) :
$$P(v) = \frac{1}{1 + \frac{d(v)}{10}}$$

#### 4. Surplus Flotte ($L(v)$) - Synergie Logistique / IA
Il s'agit de la véritable synergie de FleetIQ. Si le véhicule se trouve actuellement garé dans une agence identifiée comme en surplus par le rééquilibrage de flotte, nous appliquons un bonus direct de $+10\%$ au score de recommandation :
$$L(v) = \begin{cases} 1 & \text{si } \text{Agence}(v) \in \text{Agences en surplus} \\ 0 & \text{sinon} \end{cases}$$

#### 5. Bonus d'État de la voiture
Ajoute une prime de score selon l'état d'entretien de la carrosserie et du moteur :
$$\text{Bonus}_{\text{État}}(v) = \begin{cases} +0.10 & \text{si l'état est "Excellent"} \\ +0.07 & \text{si l'état est "Très bon"} \\ 0 & \text{sinon} \end{cases}$$

#### 6. Bonus d'Adéquation Voyage
Permet d'évaluer le but du voyage déclaré par l'utilisateur (Business, Famille, Tourisme, Weekend) et d'accorder des bonus selon la catégorie de véhicule appropriée :
$$\text{Bonus}_{\text{Voyage}}(v) = \text{BonusTypeVoyage}(\text{TypeVoyage}_{\text{Filtre}}, \ \text{Catégorie}_v)$$
*   Exemple : Un trajet en `Famille` accorde un bonus de $+0.20$ pour les SUV et Utilitaires. Un trajet `Business` offre $+0.20$ pour les catégories Luxe et $+0.15$ pour les Berlines.

---

## 4. LE MODÈLE DE SMART FLEET REBALANCING (RÉÉQUILIBRAGE DE FLOTTE)

Ce module est codé dans `services/fleetBalanceService.js` et permet de mesurer l'état de santé du réseau.

### 4.1 Calcul du Besoin Réel (Need) d'une Agence
Pour évaluer si une agence $A$ manque de voitures ou en a trop, nous calculons son besoin net sur une fenêtre de 7 jours :

$$\text{Besoin}(A) = \text{Demande Estimée}(A) - \text{Stock Disponible}(A)$$
$$\text{Surplus}(A) = \text{Stock Disponible}(A) - \text{Demande Estimée}(A) = - \text{Besoin}(A)$$

#### Calcul de la Demande Estimée prédictive
La demande estimée mélange deux sources de données :
1.  **Demande future certaine ($F_A$) :** Réservations déjà confirmées ou en attente pour les 7 prochains jours.
2.  **Demande historique lissée ($H_A$) :** Moyenne glissante du nombre de réservations sur les 30 derniers jours, proratisée à une fenêtre d'une semaine (7 jours).

$$\text{Demande Estimée}(A) = \max\left( F_A, \ \text{Math.round}\left(\frac{\text{Réservations}_{\text{30 derniers jours}}(A)}{30} \times 7\right) \right)$$

*   **Interprétation :** 
    *   Si $\text{Besoin}(A) > 0 \rightarrow$ L'agence est en **Manque (Shortage)** (Danger de ne pas pouvoir honorer les clients).
    *   Si $\text{Besoin}(A) < 0 \rightarrow$ L'agence est en **Surplus (Overstock)** (Voitures immobilisées générant des frais et de la dépréciation).

### 4.2 Modèle Mathématique de Pénalité d'Imbalancement
Pour évaluer mathématiquement la pertinence d'un transfert de $n$ véhicules entre deux agences (une agence source en surplus $\text{Src}$ et une agence cible déficitaire $\text{Dst}$), l'algorithme calcule la réduction d'une fonction de coût appelée **Pénalité d'Imbalancement** ($P_{\text{Imbalance}}$) :

$$P_{\text{Imbalance}}(\text{Src}, \text{Dst}) = w_{\text{imb}} \cdot \left( |\text{Besoin}(\text{Src})| + |\text{Besoin}(\text{Dst})| \right)$$
*(Où $w_{\text{imb}}$ est un poids d'imbalancement fixé à 3 dans la configuration globale du système).*

Si nous effectuons virtuellement le transfert de $n$ véhicules depuis $\text{Src}$ vers $\text{Dst}$, les nouveaux besoins virtuels deviennent :
$$\text{Besoin}_{\text{Nouveau}}(\text{Src}) = \text{Besoin}(\text{Src}) + n$$
$$\text{Besoin}_{\text{Nouveau}}(\text{Dst}) = \text{Besoin}(\text{Dst}) - n$$

La nouvelle pénalité projetée après le transfert est de :
$$P_{\text{Imbalance\_Après}}(\text{Src}, \text{Dst}) = w_{\text{imb}} \cdot \left( |\text{Besoin}(\text{Src}) + n| + |\text{Besoin}(\text{Dst}) - n| \right)$$

*   **Condition de Validation Métier :** Le transfert de véhicules n'est validé et proposé à l'administrateur que si :
$$P_{\text{Imbalance\_Après}} < P_{\text{Imbalance}}$$

---

## 5. SIMULATION STOCHASTIQUE DE MONTE CARLO (PRÉDICTION DES RISQUES)

Afin d'anticiper la volatilité imprévisible du marché de la location (pics soudains de demande lors d'événements, conditions météo, saisons), FleetIQ intègre un moteur de simulation stochastique basé sur la **méthode de Monte Carlo** (`runBulkScenarioSimulation`).

```mermaid
graph TD
    Start[Début : runBulkScenarioSimulation] --> GetFlux[Récupérer état actuel de la flotte]
    GetFlux --> Loop[Générer N = 2000 scénarios aléatoires]
    Loop --> SelectCity[Sélectionner une Ville aléatoire via RNG]
    SelectCity --> GenerateShock[Générer un choc stochastique de demande]
    GenerateShock --> CalcDemand[Demande Simulée = Demande de Base + Choc]
    CalcDemand --> CheckLoop{N = 2000 atteint ?}
    CheckLoop -->|Non| Loop
    CheckLoop -->|Oui| Aggregate[Calculer demande moyenne par Ville]
    Aggregate --> ProjectNeed[Besoin Projeté = Demande Simulée Moyenne - Stock Actuel]
    ProjectNeed --> Classify[Classifier le niveau de risque future : manque_simule / surplus_simule / equilibre_simule]
    Classify --> End[Fin : Retourner statistiques et agences critiques projetées]
```

### 5.1 Générateur Déterministe de Nombres Pseudo-Aléatoires (RNG)
Pour éviter de dépendre du générateur natif non reproductible de JavaScript (`Math.random()`), FleetIQ intègre un **générateur congruentiel linéaire (LCG)**. Cela garantit que la simulation peut être reproduite à l'identique d'une exécution à l'autre en figeant un "seed" initial :

$$X_{n+1} = (a \cdot X_n + c) \pmod m$$

Dans ton code, les constantes choisies sont celles du standard POSIX :
*   Le multiplicateur $a = 1103515245$
*   L'incrément $c = 12345$
*   Le module $m = 2^{31} = 2147483647$ (représenté par l'opération binaire `& 0x7fffffff`).

```javascript
let seed = seedShuffle ? Math.floor(Date.now() % 1e9) : 42;
const rnd = () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff; // Retourne un float entre 0 et 1
};
```

### 5.2 Algorithme de Génération de Choc de Demande
À chaque itération de la simulation (qui tourne par défaut $N = 2000$ fois), l'algorithme :
1.  Sélectionne une agence cible de manière aléatoire.
2.  Génère un choc de demande stochastique modélisant une incertitude :
    $$\text{Choc} = \begin{cases} \text{Math.ceil}(\text{rnd}() \times 5) & \text{si rnd}() > 0.5 \ \text{(Choc de demande positif allant de +1 à +5 voitures)} \\ -\text{Math.ceil}(\text{rnd}() \times 3) & \text{sinon (Choc de demande négatif allant de -1 à -3 voitures)} \end{cases}$$
3.  Calcule la demande simulée globale pour cette itération :
    $$\text{DemandeSimulée} = \max\left(0, \ \text{DemandeEstimée}_{\text{Base}} + \text{Choc}\right)$$

### 5.3 Analyse prédictive des risques de stockout
Après avoir cumulé les 2000 simulations, le service calcule la **Demande Simulée Moyenne** par ville et la compare au stock réel actuel (véhicules disponibles). Cela permet de projeter le **Niveau de Risque Futur Observé** :

$$\text{NiveauObservé} = \begin{cases} \text{"manque\_simule"} & \text{si DemandeSimuléeMoyenne} > \text{StockActuel} + 2 \\ \text{"surplus\_simule"} & \text{si DemandeSimuléeMoyenne} < \text{StockActuel} - 3 \\ \text{"equilibre\_simule"} & \text{sinon} \end{cases}$$

*   **Intérêt pour le mémoire de PFE :** Cet algorithme permet de cartographier à l'avance les agences dites **"critiques"** (`agencesCritiquesSimulees`). Même si une agence est à l'équilibre aujourd'hui, la simulation de Monte Carlo peut démontrer qu'elle présente un risque de 85% d'entrer en rupture de stock la semaine prochaine.

---

## 6. SMART RELOCATION & RÉSEAU COLLABORATIF "SELF-HEALING"

La **Smart Relocation** est la mise en action concrète des calculs du rééquilibrage de flotte.

### 6.1 Algorithme de Calcul du Score Composite
Lorsqu'un surplus est détecté en A et un manque en B, le système doit calculer la viabilité opérationnelle d'un déplacement. Pour cela, il calcule un **Score Composite de Relocalisation** qui comptabilise à la fois le coût du trajet physique et le gain d'équilibrage :

$$\text{ScoreComposite} = \text{Coût de Transport DT} + \text{Pénalité}_{\text{Imbalance\_Après}}$$

Où le coût de transport est proportionnel à la distance géospatialement calculée entre les agences :
$$\text{Coût de Transport} = \text{Nombre de voitures} \cdot \left(\text{Distance Km} \cdot \text{Tarif}_{\text{Relocation/km}}\right)$$

#### L'Indicateur d'Optimisation
Pour l'administrateur, le système cherche à maximiser le score d'optimisation :
$$\text{ScoreOptimisation} = -\text{ScoreComposite}$$

Un transfert est hautement prioritaire si la pénalité après transfert est très faible et la distance à parcourir est minimale.

### 6.2 Le Concept du Réseau d'Auto-équilibrage Collaboratif (Self-Healing Network)
Si la relocalisation doit être faite par des chauffeurs payés par la société de location, les coûts logistiques s'envolent. 

**L'innovation collaborative de FleetIQ :**
1.  Lorsqu'un transfert viable est validé par le superadmin, une mission de rééquilibrage est créée (`RelocationMission`).
2.  Les voitures de l'agence source requises sont bloquées sous le statut `en_transfert`.
3.  Le système calcule un **Bonus substantiel** (un code promo / voucher de réduction important).
4.  Sur le catalogue client du frontend, les véhicules correspondants à ce trajet s'affichent avec des **badges d'incitation** (`⚖️ Aide au rééquilibrage`).
5.  Si un client choisit d'effectuer une location en trajet simple (**Trajet One-Way** de l'agence surplus vers l'agence en manque), la plateforme lui applique le Bonus de réduction. 

```mermaid
sequenceDiagram
    participant Admin as Super-Admin (Dashboard)
    participant Engine as Algorithme FleetIQ
    participant DB as Base MongoDB
    participant Client as Client (React Frontend)

    Admin->>Engine: Lancer l'analyse de flotte
    Engine->>DB: Calcul du Besoin & Monte Carlo
    Engine-->>Admin: Affiche les suggestions logistiques optimales
    Admin->>Engine: Approuver le transfert A -> B
    Engine->>DB: Crée une Mission de Relocation + Verrouille voitures en_transfert + Génère un Bonus
    Client->>Engine: Recherche un trajet One-Way de A vers B
    Engine-->>Client: Recommande la voiture avec badge incitatif + applique le Bonus de réduction
    Client->>Engine: Loue le véhicule et effectue le trajet One-Way
    Client->>Admin: Rend le véhicule dans l'agence B (arrivée)
    Admin->>Engine: Terminer la mission
    Engine->>DB: Déverrouille la voiture, met à jour sa localisation définitive
```

*   **Résultat :** Le client effectue son trajet à un tarif ultra-compétitif, et la plateforme voit son stock se rééquilibrer automatiquement sans dépenser de frais opérationnels de logistique physique ! C'est ce qu'on appelle un réseau **"self-healing" collaboratif**.

---

## 7. INDIFICATEURS DE PERFORMANCE (KPIS) DU DASHBOARD

Les statistiques et données analytiques visualisées sur le Dashboard de l'application proviennent de requêtes d'agrégation MongoDB optimisées, structurées au niveau du contrôleur `statsController.js` :

*   **Le Taux de Disponibilité Flotte ($T_{\text{dispo}}$) :**
    $$T_{\text{dispo}} = \frac{\text{Véhicules Disponibles}}{\text{Véhicules Totaux}} \times 100$$
    *   *Seuil critique :* Si $T_{\text{dispo}} < 30\%$, le système génère automatiquement une alerte système warning sur le tableau de bord pour accélérer le traitement des maintenances de voitures.
*   **L'Alerte de Pénurie Localisée ($A_{\text{stock}}$) :**
    Si le stock d'agences disponibles à la location dans une ville $V$ descend sous le seuil critique :
    $$\text{StockDispo}(V) < \text{SEUIL\_MINIMUM}$$
    Le système lève une alerte critique (`STOCK_CRITIQUE`), bloque instantanément la possibilité pour les clients d'effectuer des trajets One-Way *depuis* cette ville (pour éviter d'empirer la situation) et invite les administrateurs à valider les suggestions de relocations entrantes.

---

## 💡 CONCLUSION : LA VÉRITABLE VALEUR AJOUTÉE DU PFE

Pour clore le rapport technique ou justifier le projet devant le jury de soutenance, voici comment résumer l'innovation de FleetIQ :

> *"La majorité des projets universitaires de fin d'études se limitent à la création de plateformes transactionnelles basiques de type CRUD (Create, Read, Update, Delete) où le client loue simplement une voiture dans un catalogue statique. Le projet FleetIQ transcende ce périmètre en implémentant un véritable **système décisionnel bilatéral intelligent** :*
> *1. **Côté Client :** Une IA Symbolique transparente, explicable et déterministe (Explainable AI) qui résout le problème classique du démarrage à froid et contextualise l'expérience client.*
> *2. **Côté Gestionnaire :** Un moteur d'optimisation mathématique (Calcul de pénalités d'imbalancement & Simulation de Monte Carlo à 2000 scénarios) qui s'associe à un réseau collaboratif d'auto-équilibrage (Self-healing One-Way) pour réduire à néant les coûts opérationnels de transfert logistique."*

---

## 8. STRATÉGIE DE RÉTENTION & PROGRAMME DE FIDÉLITÉ GAMIFIÉ

### 8.1 Programme de Fidélité et Niveaux de Gamification
Pour encourager la fidélisation des clients sur le long terme, FleetIQ met en œuvre un programme de fidélité dynamique articulé autour de 4 niveaux de récompenses automatiques :
1.  **Bronze (Niveau de départ) :** De 0 à 199 points. Remise de 0%.
2.  **Silver :** De 200 à 499 points. Remise de 5% sur le prix de base de chaque nouvelle réservation.
3.  **Gold :** De 500 à 999 points. Remise de 10% sur le prix de base de chaque nouvelle réservation.
4.  **Platinum :** À partir de 1 000 points. Remise de 15% sur le prix de base de chaque nouvelle réservation.

Lors de chaque transaction de paiement validée (`effectuerPaiement`), le système attribue automatiquement **10% du montant payé sous forme de points de fidélité** ($1 \text{ point} = 10 \text{ TND}$). Si le total cumulé de points dépasse les seuils définis, le profil client progresse instantanément vers le palier supérieur, débloquant sa nouvelle remise systématique.

### 8.2 Notifications Automatisées Multicanales
Afin de préserver l'engagement client et de l'informer en temps réel de ses avantages, la plateforme intègre un service de notifications automatisées (`notificationService.js`) qui envoie des e-mails transactionnels aux étapes clés :
*   **Confirmation & Crédit Fidélité :** Envoyé dès paiement réussi. Il contient les détails de la réservation, le nombre de points gagnés, et le nouveau solde/palier.
*   **Restitution validée :** Émis après l'inspection physique du véhicule au retour, pour clore le contrat en toute transparence.
*   **Rappels automatisés :** Envoyé 24 heures avant le début de la location.

---

## 9. SÉCURITÉ DES ACCÈS & CLOISONNEMENT DES DONNÉES (SANDBOXING ADMIN LOCAL)

### 9.1 Principe du Cloisonnement par Agence
Dans une architecture de flotte multi-agences comme **FleetIQ**, il est primordial de garantir l'étanchéité des données entre les agences concurrentes ou géographiquement distinctes. L'**Admin Local** d'une agence donnée ne doit jamais pouvoir lire, modifier, créer ou supprimer des ressources (véhicules, réservations) appartenant à une autre agence du réseau.

### 9.2 Implémentation du Cloisonnement au Niveau des Contrôleurs

#### 1. Isolation CRUD des Véhicules (`vehiculeController.js`)
*   **Création Forcée :** Si l'utilisateur a le rôle `admin`, l'agence du véhicule est automatiquement forcée à celle spécifiée dans son profil utilisateur (`req.user.agence`), empêchant l'enregistrement de voitures pour le compte de tiers.
*   **Visualisation Restreinte (`getVehicules`) :** Les listes de véhicules retournées en admin sont automatiquement filtrées sur l'agence de l'utilisateur :
    ```javascript
    if (req.user?.role === 'admin' && req.user.agence) {
      filter.agence = req.user.agence._id || req.user.agence;
    }
    ```
*   **Modification et Suppression Sécurisées (`updateVehicule` / `deleteVehicule`) :** Une vérification de concordance stricte est exécutée avant l'appel à la base. Si l'admin tente de manipuler un véhicule d'une autre agence, le système rejette la requête immédiatement avec une **erreur 403 Forbidden** :
    ```javascript
    if (req.user.role === 'admin') {
      const vehiculeAgenceId = vehicule.agence?._id?.toString() || vehicule.agence?.toString();
      const userAgenceId = req.user.agence?._id?.toString() || req.user.agence?.toString();
      
      if (vehiculeAgenceId !== userAgenceId) {
        return res.status(403).json({ 
          success: false, 
          message: 'Vous ne pouvez modifier/supprimer que les véhicules de votre agence' 
        });
      }
    }
    ```

#### 2. Isolation des Flux de Réservations (`reservationController.js`)
L'Admin Local ne doit consulter que les réservations entrantes (départ chez lui), sortantes (retour chez lui) ou relatives à ses voitures en propre. Ceci est implémenté via un filtre logique MongoDB complexe dans `getReservations` :
```javascript
if (req.user.role === 'admin') {
  const agenceId = req.user.agence?._id || req.user.agence;
  if (agenceId) {
    const vehiculesAgence = await Vehicule.find({ agence: agenceId }).select('_id');
    const vehiculeIds = vehiculesAgence.map(v => v._id);
    query.$or = [
      { agenceDepart: agenceId },
      { agenceRetour: agenceId },
      { vehicule: { $in: vehiculeIds } }
    ];
  }
}
```

### 9.3 Rôles et Responsabilités Architecturales
*   **Middleware d'Authentification (`middleware/auth.js`) :** Responsable de l'extraction et de la décodification du JWT. Il valide l'identité de l'utilisateur et lui associe ses attributs (`req.user.role`, `req.user.agence`).
*   **Contrôleurs Applicatifs (`controllers/`) :** Exécutent la logique fine d'autorisation (comparaison des ID d'agences) et retournent systématiquement des codes **`403 Forbidden`** en cas d'usurpation ou de tentative d'accès non autorisé.

---
*Rapport technique rédigé et structuré le 18 mai 2026 par Nour, élève ingénieur.*
