# 🧠 Guide d'Explication des Algorithmes — FleetIQ (PFE)

Ce document explique de manière claire, rigoureuse et structurée les trois concepts phares de ton PFE : **le Moteur de Recommandation (IA Symbolique)**, **le Smart Fleet Rebalancing (Rééquilibrage de flotte)**, et **la Relocation Intelligente (Smart Relocation)**. 

Pour chaque concept, tu trouveras :
1. **L'explication technique** (comment ça marche dans ton code backend).
2. **Les formules mathématiques** réelles de ton projet.
3. **Le "Script de Soutenance"** (en français professionnel et en **Tunisian Derja** fluide) pour que tu puisses l'expliquer brillamment devant les membres du jury.

---

## 1. Le Moteur de Recommandation (IA Symbolique & Scoring)

### ⚙️ Comment ça fonctionne dans le code ?
Au lieu d'utiliser une "boîte noire" de Machine Learning (qui nécessite des millions de données historiques et souffre du problème de **Cold Start** — démarrage à froid), FleetIQ utilise de **l'IA Symbolique (un Système d'Inférence Multicritères)**. 

Le service `scoringService.js` calcule dynamiquement un **score de pertinence** entre $0$ et $1$ ($0\%$ à $100\%$) pour chaque véhicule disponible, basé sur 8 critères clés :

*   **1. Note globale (Rating) (30%) :** $\frac{\text{rating}}{5} \times 0.30$ (Qualité perçue).
*   **2. Budget Fit (25%) :** $(1 - \frac{\text{Tarif Jour}}{\text{Budget Max}}) \times 0.25$ (Adéquation avec les moyens du client).
*   **3. Proximité Géographique (15%) :** $\frac{1}{1 + \frac{\text{Distance Km}}{10}} \times 0.15$ (Plus l'agence est proche de l'utilisateur, plus le score monte).
*   **4. Disponibilité (10%) :** $+10\%$ si le véhicule est immédiatement libre (`disponible`).
*   **5. Surplus Flotte (10%) :** **(Synergie avec le Rebalancing)** Si le véhicule est garé dans une agence actuellement en surplus de stock, on ajoute $+10\%$ pour inciter le client à le louer (ce qui aide à vider naturellement le stock engorgé).
*   **6. Fidélité / Préférences (10%) :** $+10\%$ si la catégorie correspond à sa catégorie préférée enregistrée dans son historique.
*   **7. Bonus d'État de la voiture :** $+10\%$ si l'état est "Excellent", $+7\%$ si "Très bon".
*   **8. Bonus de Type de Voyage :** Bonus contextuel selon le but du voyage (ex: voyage en Famille $\rightarrow$ bonus pour SUV/Utilitaire ; Business $\rightarrow$ bonus pour Luxe/Berline).

### 🔍 XAI (Explainable AI - IA Explicable)
Le moteur renvoie également des **Badges** (ex: `💰 Meilleur rapport qualité/prix`, `⚖️ Aide au rééquilibrage flotte`) et des **raisons textuelles** (ex: `📍 Agence à moins de 5 km`). C'est de l'IA **100% transparente et explicable** pour l'utilisateur.

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "Pour guider nos clients vers le véhicule idéal sans souffrir du problème de 'Cold Start' inhérent aux jeunes plateformes, nous avons développé un moteur de recommandation basé sur l'IA Symbolique. Notre système évalue chaque véhicule disponible via un scoring multicritères pondéré (budget, rating, proximité, préférences). L'innovation majeure réside dans la synergie avec la logistique : si un véhicule se trouve dans une agence saturée en stock, son score de recommandation augmente automatiquement de 10% pour inciter le client à le louer. C'est un modèle d'IA Explicable (XAI) qui affiche en temps réel des badges justificatifs à l'utilisateur."

#### 🇹🇳 En Derja (Pour les questions/réponses ou discussions) :
> "Fel partie recommandation, fi blasset ma na3mlou Model Machine Learning 'boîte noire' yest7aq barcha data w mayfassarch 3leh ekhtar l'karhba hadi, khdemna b **IA Symbolique (Système d'Inférence Multicritères)**. 
> Kol karhba ta7dhar fiha **Score** men 0 l 100% 3la 8 criteria: el budget mta3 el client, el rating mta3 el karhba, el proximity (qadeh b3ida el agence), w ken el karhba fi agence fiha **surplus** (stock zayed), nzidouha +10% fil score bech el client yakhtarha w y3awenna nra7louha 3la triq el kré. 
> Hada ytsama **Explainable AI (XAI)** khater el systeme ya3ti badges lel client kima 'Aide au rééquilibrage' bech yefhem 3leh el IA rekommandiha."

---

## 2. Le Smart Fleet Rebalancing (Rééquilibrage de Flotte)

### ⚙️ Comment ça fonctionne dans le code ?
C'est le cerveau logistique destiné aux Super-Administrateurs (`fleetBalanceService.js`). Il permet d'anticiper et de corriger les déséquilibres de véhicules entre les agences d'une même ville ou de différentes villes.

Le rééquilibrage se décompose en 3 étapes :

### A. Calcul du Besoin Net d'une Agence
$$\text{Besoin (Need)} = \text{Demande Estimée} - \text{Stock Disponible}$$
*   **Demande Estimée (7 jours) :** Elle calcule le maximum entre les réservations déjà planifiées pour les 7 prochains jours et la moyenne glissante de la demande historique sur 30 jours ramenée à une semaine.
*   $\text{Besoin} > 0 \rightarrow$ **Manque (Shortage)** : Risque de rupture de stock.
*   $\text{Besoin} < 0 \rightarrow$ **Surplus** : Voitures immobilisées inutilement (perte d'argent).

### B. Modèle Mathématique de Pénalité d'Imbalancement
Pour évaluer la santé de la flotte, on utilise une fonction de coût basée sur la pénalité d'écart :
$$\text{Pénalité} = w \times (|\text{Besoin}_{\text{Source}}| + |\text{Besoin}_{\text{Destination}}|)$$
*(où $w$ est le poids de l'imbalancement, configuré à 3 par défaut)*

Quand on simule le transfert de $n$ véhicules de l'agence A (surplus) vers l'agence B (manque), on calcule la nouvelle pénalité projetée :
$$\text{Pénalité}_{\text{Après}} = w \times (|\text{Besoin}_{\text{Source}} + n| + |\text{Besoin}_{\text{Destination}} - n|)$$
Le transfert n'est proposé que si **$\text{Pénalité}_{\text{Après}} < \text{Pénalité}_{\text{Avant}}$** (ce qui prouve que l'action rééquilibre le réseau).

### C. Simulation Stochastique (Monte Carlo)
Le service intègre `runBulkScenarioSimulation` : il génère **2000 scénarios aléatoires** de chocs de demande (positifs ou négatifs) sur les villes pour identifier statistiquement les agences critiques qui ont la plus forte probabilité de se retrouver en rupture de stock.

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "Le module 'Smart Fleet Rebalancing' est un outil d'aide à la décision logistique. Il calcule en temps réel le besoin net de chaque agence en croisant la demande prévisionnelle à 7 jours et l'historique de consommation. En comparant ce besoin au stock disponible, le système identifie les agences en surplus et en manque. Grâce à un modèle de pénalité mathématique, l'algorithme calcule la viabilité de transférer $n$ véhicules d'un point A à un point B. Enfin, pour anticiper les fluctuations imprévisibles, nous avons intégré une simulation de Monte Carlo générant 2000 scénarios de demande afin de cartographier préventivement les agences à risque de rupture."

#### 🇹🇳 En Derja (Pour les questions/réponses) :
> "El 'Smart Fleet Rebalancing' houwa el vertical logistique mta3 el platforme. 
> El systeme ya7seb el **Besoin (Need)** mta3 kol agence: $\text{Demande prévue} - \text{Voitures disponibles}$. 
> Ken 3andna agence fiha stock zayed (Surplus) w agence okhra fiha stock naqes (Manque), l'algorithme ya7seb mathematical **Pénalité d'imbalancement** qbel w ba3d el transfert. Ken el transfert ynaqes fil pénalité, el systeme yproposih 3al Super-Admin.
> W zedna **Simulation Monte Carlo (2000 scenarios)** bech nsimuliw chocs de demande 3chouaiyin (random) w na3rfou anhi el agence li fiha el risq el kbir bech toq3od blech kraheb fil mostaqbal."

---

## 3. La Relocation Intelligente (Smart Relocation)

### ⚙️ Comment ça fonctionne dans le code ?
C'est la mise en action opérationnelle du rééquilibrage de flotte (`relocationService.js`). Une fois que l'algorithme de rééquilibrage détecte des opportunités de transfert viables, le système propose des **relocations intelligentes**.

1.  **Génération de Propositions :** 
    Le système associe les agences en surplus et en manque et calcule un **Score Composite** pour chaque transfert proposé :
    $$\text{Score Composite} = \text{Coût de Transport (Distance $\times$ Prix/km)} + \text{Pénalité}_{\text{Après Transfert}}$$
    Le système cherche à **minimiser** ce score composite pour garder les coûts de transfert les plus bas possible.
2.  **Création de Mission de Relocation :**
    Lorsque le Super-Admin clique sur "Approuver", l'algorithme :
    *   Sélectionne automatiquement les véhicules disponibles dans l'agence source.
    *   Verrouille leur statut en `en_transfert`.
    *   Génère un **Bonus de Relocation** (ex: bon de réduction substantiel).
3.  **La Relocation Collaborative (Le "One-Way Bonus") :**
    Pour éviter de payer des chauffeurs internes pour déplacer les voitures, FleetIQ propose aux clients des trajets **One-Way** (rendre la voiture dans une autre agence) à prix cassé en leur offrant le Bonus généré. Le client déplace lui-même la voiture, réalisant une auto-optimisation logistique ("collaborative self-healing network").
4.  **Finalisation :**
    Une fois la voiture arrivée à l'agence cible, la mission est marquée comme `terminee`, la localisation actuelle de la voiture est mise à jour, et son statut redevient `disponible`.

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "La 'Smart Relocation' est le bras opérationnel de notre moteur logistique. Dès qu'un besoin de rééquilibrage est approuvé, le système crée une mission de transfert en bloquant les véhicules concernés sous le statut 'en transfert'. Afin de minimiser les coûts logistiques liés aux chauffeurs, FleetIQ met en œuvre un modèle collaboratif : nous proposons aux clients grand public d'effectuer ces trajets sous forme de 'One-Way' (aller simple) associés à des réductions tarifaires attractives (Vouchers/Bonus). Le client bénéficie d'un tarif avantageux et la plateforme rééquilibre sa flotte à moindre coût."
#### 🇹🇳 En Derja (Pour les questions/réponses) :
> "El 'Smart Relocation' hiya el tatbiq el 3amali mta3 el rééquilibrage. 
> Ki yebda thamma transfert approuvé, el systeme ykhrej **Mission de Relocation** w y7ot el kraheb `en_transfert`. 
> Bech el charika matkhallasch transporteurs w chofara ynaqlou el kraheb w ykhasrouha flous, el platforme testa3mel **approche collaborative**: nproposiw 3al client trajet **One-Way** (yhezha men agence A w yrajja3ha fi B) w na3tiouh **Bonus / Coupon de réduction** kbir. 
> El client yakhlet 3la kré rkhiç, w el charika ta3mel rééquilibrage mta3 el flotte mte3ha blech flous."

---

## 4. L'API (Application Programming Interface)

### ⚙️ Comment ça fonctionne dans le code ?
Ton application suit une **architecture découplée en couches (MVC Étendu)** pour séparer les responsabilités :
*   **Les Routes (`routes/`)** : Définissent les points d'entrée (Endpoints) RESTful sécurisés (ex: `/api/stats/dashboard`, `/api/stats/simulate-scenarios`).
*   **Les Contrôleurs (`controllers/statsController.js`)** : Réceptionnent la requête HTTP (`req`), gèrent les vérifications de rôles (RBAC) et de cache, puis renvoient les données au format JSON (`res.json`).
*   **Les Services (`services/`)** : Portent toute la logique algorithmique brute (ex: `FleetBalanceService`).

#### ⚡ Optimisation par Cache (`statsController.js`) :
Pour éviter de surcharger MongoDB avec des calculs d'agrégation complexes à chaque rafraîchissement d'écran, le contrôleur utilise un **système de cache mémoire en interne** :
```javascript
const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // Cache de 5 minutes
```
Si les stats du Dashboard sont demandées deux fois de suite, elles sont servies instantanément depuis la RAM (`fromCache: true`).

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "Notre architecture backend repose sur une séparation claire des responsabilités à travers un pattern MVC étendu. L'API RESTful exposée par Express.js est hautement modulaire. Elle isole les points d'accès des contrôleurs, qui délèguent à leur tour les calculs lourds à des services dédiés. Afin de garantir des temps de réponse ultra-rapides et d'éviter les requêtes d'agrégation répétitives sur notre base MongoDB, nous avons mis en place une stratégie de cache applicatif mémoire (Memory Cache) avec une durée de vie (TTL) de 5 minutes."

#### 🇹🇳 En Derja (Pour les questions/réponses) :
> "L'API mta3na khdema b **Express.js (Node.js)** fi stack MERN. 
> El code clean w dÃ©couplÃ©: thamma **Routes** li houma el points d'entrÃ©e, **Controllers** li yastaqblou el requÃªtes, w **Services** fihom el algorithmes el s3ab.
> W bech ma ntiy7ouch el performanÃ§a mta3 el Base MongoDB b requÃªtes s3ab kol thnia, khdemna b **Systeme de Cache mÃ©moire (RAM)**. Na7fadh el stat fi Map fi el RAM l moddet 5 dqaieq. KÃ©n el Admin ya3mel refresh, el data tarja3lo fil waqt blech requÃªtes zayda."

---

## 5. Les KPIs (Key Performance Indicators) du Dashboard

### ⚙️ Comment ça fonctionne dans le code ?
Les indicateurs clés de performance (KPI) sont compilés par le contrôleur de statistiques (`statsController.js`) au niveau de la fonction `getDashboard` et `getAIDashboard` :

1.  **Revenu Total (`revenuTotal`) :** Calculé via un pipeline d'agrégation Mongoose qui fait la somme (`$sum`) de tous les paiements dont le statut est `paye`.
2.  **Réservations Actives (`reservationsActives`) :** Nombre total de réservations en statut `confirmee` ou `en_cours`.
3.  **Taux de Disponibilité Flotte (`disponibiliteFlotte`) :** Pourcentage de véhicules actuellement libres sur l'ensemble de la flotte :
    $$\text{Taux Dispo} = \frac{\text{Véhicules Disponibles}}{\text{Nombre Total de Véhicules}} \times 100$$
4.  **Taux d'Occupation Flotte (`tauxOccupation`) :** Pourcentage de voitures louées / réservées par rapport au stock total.
5.  **Alertes Logistiques de Stock Critique (`villesEnManque`) :** Le système déclenche des alertes colorées (Danger/Warning) si le stock d'une ville descend sous la valeur minimale définie dans la config métier (`SEUIL_MINIMUM = thresholds.MANQUE_MAX * -1`).

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "Le Dashboard Super-Administrateur centralise nos indicateurs clés de performance (KPIs) opérationnels et financiers. Nous y suivons le chiffre d'affaires cumulé en temps réel par agrégation des paiements validés, le taux d'occupation de la flotte, ainsi que le taux de disponibilité globale. De plus, un module d'alertes préventives surveille les seuils de stock critiques par ville : dès qu'une agence descend en dessous de son seuil d'alerte, un événement d'alerte est poussé sur le Dashboard pour suggérer une action corrective de relocation."

#### 🇹🇳 En Derja (Pour les questions/réponses) :
> "El Dashboard fih el **KPIs (Indicateurs ClÃ©s)** li y3awnou el gestionnaire bech yekhou qarar:
> * **Revenu Total** (el flous li dakhlet el kol mel kré).
> * **Taux de disponibilitÃ©** (qdeh men % kraheb ready lel kré).
> * **Taux d'occupation** (qdeh mahlouline fi kré tawa).
> * **Alertes de stock** (ken thamma agence stock mte3ha ta7t el **seuil minimum**, el Dashboard ykharrajlo alerte 7amra 'Stock Critique' w yqollo lazmek ta3mel relocation mel agences okhra)."

---

## 6. La Simulation de Monte Carlo (MC - Monte Carlo Simulation)

### ⚙️ Comment ça fonctionne dans le code ?
C'est le module algorithmique prédictif le plus avancé de ton PFE (`runBulkScenarioSimulation` dans `fleetBalanceService.js`). 

#### Le Principe :
La demande future réelle est incertaine. Pour simuler cette incertitude, l'algorithme génère **2000 scénarios aléatoires de chocs de demande** sur les différentes villes :

1.  **Générateur de Nombres Pseudo-Aléatoires Déterministe (RNG) :**
    Pour des raisons de reproductibilité, l'algorithme utilise un générateur congruentiel linéaire léger :
    $$\text{seed} = (\text{seed} \times 1103515245 + 12345) \ \& \ \text{0x7fffffff}$$
    $$\text{rnd} = \frac{\text{seed}}{\text{0x7fffffff}}$$
2.  **Modélisation du Choc de Demande :**
    Pour chaque scénario, on sélectionne une ville aléatoirement et on lui applique un choc de demande positif ou négatif :
    $$\text{choc} = \begin{cases} \text{Math.ceil}(\text{rnd} \times 5) & \text{si rnd} > 0.5 \ \text{(Choc positif jusqu'à +5 voitures)} \\ -\text{Math.ceil}(\text{rnd} \times 3) & \text{sinon (Choc négatif jusqu'à -3 voitures)} \end{cases}$$
3.  **Agrégation et Projection :**
    L'algorithme calcule la moyenne de la demande simulée pour chaque ville après 2000 passages (`demandeMoyenneSimuleeParVille`).
    Ensuite, il projette le **Besoin Simulé** :
    $$\text{Besoin Projeté} = \text{Demande Simulée Moyenne} - \text{Stock Actuel}$$
    *   Si $\text{Demande Simulée} > \text{Stock} + 2 \rightarrow$ **manque_simule** (Alerte de rupture prédictive !).
    *   Si $\text{Demande Simulée} < \text{Stock} - 3 \rightarrow$ **surplus_simule** (Alerte d'inactivité prédictive !).

---

### 🎙️ Comment l'expliquer au jury ?

#### 🇫🇷 En Français Professionnel :
> "Afin de rendre notre système de gestion prévisionnel et non pas seulement réactif, nous avons implémenté une simulation stochastique basée sur la méthode de Monte Carlo. L'algorithme simule 2000 scénarios en appliquant des perturbations ou 'chocs de demande' de manière aléatoire sur chaque zone géographique. En agrégeant ces milliers de trajectoires, le système calcule une demande simulée moyenne et identifie préventivement les agences dites 'critiques' qui présentent le plus fort risque structurel de rupture de stock face à la volatilité du marché."

#### 🇹🇳 En Derja (Pour les questions/réponses) :
> "El **Simulation Monte Carlo (MC)** hiya el partie prÃ©dictive el qwiya fil projet. 
> Khater el demande mostaqbaliya 7aja s3ib na3rfoha b dÃ©tail, nsimuliw **2000 trajectoires / scenarios 3chouaiyin** mta3 chocs de demande (marra ntzidou l demande b +5 kraheb w marra nnaqso b -3 kraheb) b RNG (Random Number Generator) dÃ©terministe li sna3nÃ©h.
> Fil ekher el systeme ya7seb el moyenne mta3 el chocs el kol w ya3tina **Demande SimulÃ©e Moyenne**. Ki nqarnouha bel stock li 3andna, nfiqou bel agences el structures li fihom risq kbir yefsdo mel stockout (**manque_simulÃ©**), bech el Super-Admin yekhou qarar mta3 relocation qbel ma tosra el mochkla fil waq3."

---

## 💡 Synthèse pour la Soutenance (Le mot de la fin)

Si le jury te demande : **"Quelle est la véritable valeur ajoutée de votre PFE par rapport à un site de location classique ?"**

> *"La valeur ajoutée de FleetIQ est d'avoir transformé un simple site de réservation CRUD en un outil d'aide à la décision bilatéral :*
> * * **Côté Client :** Une IA Symbolique transparente (XAI) qui le guide dans son choix.*
> * * **Côté Gestionnaire :** Un algorithme d'optimisation de flotte (Pénalité d'Imbalancement & Monte Carlo) couplé à un modèle de relocation collaborative (One-Way payé/réduit par le client) pour réduire drastiquement les coûts logistiques."*

