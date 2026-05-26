/**
 * ==============================================================================
 * FICHIER : services/recommendation/contextService.js
 * RÔLE    : Service extrayant les caractéristiques contextuelles (météo, saison, événements)
 * CRÉÉ LE : 15/05/2026
 * AUTEUR  : Nour
 * ==============================================================================
 */

function applyContextRules(filters) {
  const { passagers, typeVoyage, distanceKm } = filters;

  let categoryBoost = null;
  let comfortBoost = false;

  const mergeBoosts = (existing, additions) => {
    const all = [ ...(Array.isArray(existing) ? existing : []), ...(Array.isArray(additions) ? additions : []) ];
    return all.length > 0 ? [...new Set(all.map((cat) => String(cat).trim()))] : null;
  };

  // Règle 1 : Si plus de 4 passagers → SUV ou Utilitaire
  if (passagers > 4) {
    categoryBoost = mergeBoosts(categoryBoost, ['SUV', 'utilitaire']);
  }

  // Règle 2 : Selon le type de voyage
  const type = (typeVoyage || 'tourisme').toLowerCase().trim();
  if (type === 'famille') {
    categoryBoost = mergeBoosts(categoryBoost, ['SUV', 'compacte']);
    comfortBoost = true;
  } else if (type === 'business') {
    categoryBoost = mergeBoosts(categoryBoost, ['berline', 'luxe']);
    comfortBoost = true;
  } else if (type === 'weekend') {
    categoryBoost = mergeBoosts(categoryBoost, ['luxe', 'SUV', 'berline']);
    comfortBoost = true;
  } else if (type === 'tourisme') {
    categoryBoost = mergeBoosts(categoryBoost, ['economique', 'compacte']);
  }

  // Règle 3 : Longue distance → confort (transmission auto)
  if (distanceKm && Number(distanceKm) > 200) {
    comfortBoost = true;
  }

  return { categoryBoost, comfortBoost };
}

module.exports = { applyContextRules };
