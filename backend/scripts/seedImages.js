const fs = require('fs');
const path = require('path');

function normalizeForPath(value) {
  return String(value || '')
    .trim()
    .replace(/[\\/]/g, '-')
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_\-\.]/g, '');
}

function getCategoryPlaceholder(category) {
  const cat = String(category || '').trim().toLowerCase();
  const map = {
    economique: 'placeholder_economique.svg',
    compacte: 'placeholder_compacte.svg',
    berline: 'placeholder_berline.svg',
    suv: 'placeholder_suv.svg',
    luxe: 'placeholder_luxe.svg',
    utilitaire: 'placeholder_utilitaire.svg',
  };

  return map[cat] || null;
}

function listImageFilesInDir(dirPath) {
  try {
    if (!fs.existsSync(dirPath)) return [];
    const entries = fs.readdirSync(dirPath, { withFileTypes: true });
    return entries
      .filter((e) => e.isFile())
      .map((e) => e.name)
      .filter((name) => /\.(png|jpe?g|webp|gif|svg)$/i.test(name))
      .slice(0, 6);
  } catch (_) {
    return [];
  }
}

/**
 * Renvoie des URL HTTP prêtes pour le frontend.
 * - Cherche d’abord dans: backend/public/images/exact/<Marque>_<Modele>_<Annee>/
 * - Sinon fallback placeholder par catégorie: backend/public/images/exact/PLACEHOLDERS/<fichier>
 */
function resolveVehicleImages({ marque, modele, annee, categorie }) {
  const baseDir = path.join(__dirname, '..', 'public', 'images');
  const exactBase = path.join(baseDir, 'exact');

  const m = normalizeForPath(marque);
  const mo = normalizeForPath(modele);
  const y = normalizeForPath(annee);

  // Directory exact attendue: Marque_Modele_Annee (comme demandé)
  const candidateDir = path.join(exactBase, `${m}_${mo}_${y}`);
  const files = listImageFilesInDir(candidateDir);

  if (files.length > 0) {
    // URL served by backend/app.js: /images -> backend/public/images
    return files.map((f) => `/images/exact/${encodeURIComponent(`${m}_${mo}_${y}`)}/${encodeURIComponent(f)}`);
  }

  // Fallback par catégorie
  const placeholderFile = getCategoryPlaceholder(categorie);
  if (!placeholderFile) return [];

  const placeholderDir = path.join(exactBase, 'PLACEHOLDERS');
  const placeholderPath = path.join(placeholderDir, placeholderFile);

  if (fs.existsSync(placeholderPath)) {
    return [`/images/exact/PLACEHOLDERS/${encodeURIComponent(placeholderFile)}`];
  }

  return [];
}

module.exports = { resolveVehicleImages };

