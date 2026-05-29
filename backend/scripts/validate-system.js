/**
 * validate-system.js
 *
 * Preflight checks before running categorisation scripts / seed flows.
 * Helps catch missing files/env before the dependency chain fails silently.
 *
 * Usage:
 *   node scripts/validate-system.js
 */

require('dotenv').config();

const fs = require('fs');
const path = require('path');

function fileExists(p) {
  try {
    return fs.existsSync(p);
  } catch {
    return false;
  }
}

function checkExports(obj, requiredKeys) {
  if (!obj || typeof obj !== 'object') return false;
  return requiredKeys.every((k) => Object.prototype.hasOwnProperty.call(obj, k));
}

function printSection(title) {
  console.log('====================================================');
  console.log(title);
  console.log('====================================================');
}

async function main() {
  printSection('FLEETIQ - VALIDATE SYSTEM (PRE-FLIGHT)');

  const backendDir = path.join(__dirname, '..');
  const dataDir = path.join(backendDir, 'data');
  const constantsDir = path.join(backendDir, 'constants');
  const scriptsDir = path.join(backendDir, 'scripts');
  const deprecatedDir = path.join(scriptsDir, 'deprecated');

  const failures = [];
  const warnings = [];

  // 1) Categorisation dependency chain files
  const requiredScripts = [
    path.join(deprecatedDir, 'analyzeVehicleCategories.js'),
    path.join(deprecatedDir, 'findUnknownVehicles.js'),
    path.join(deprecatedDir, 'generateCategorisationReport.js'),
  ];

  requiredScripts.forEach((p) => {
    if (!fileExists(p)) failures.push(`Missing script: ${path.relative(backendDir, p)}`);
  });

  // 2) Categorisation inputs/outputs
  const requiredInputJson = path.join(dataDir, 'voitures_tunisie.json');
  const expectedIntermediateJson = path.join(dataDir, 'voitures_tunisie_with_categories.json');
  const expectedSummaryJson = path.join(dataDir, 'vehicle_categories_summary.json');
  const expectedUnknownListJson = path.join(dataDir, 'unknown_vehicles_list.json');

  if (!fileExists(requiredInputJson)) {
    failures.push('Missing input JSON: backend/data/voitures_tunisie.json');
  }

  // These files are outputs of the chain; they may not exist yet.
  // We only warn (not fail) if they don't exist.
  if (!fileExists(expectedIntermediateJson)) warnings.push('Not found yet (expected output): data/voitures_tunisie_with_categories.json');
  if (!fileExists(expectedSummaryJson)) warnings.push('Not found yet (expected output): data/vehicle_categories_summary.json');
  if (!fileExists(expectedUnknownListJson)) warnings.push('Not found yet (expected output): data/unknown_vehicles_list.json');

  // 3) categoryMapping exports
  const categoryMappingPath = path.join(constantsDir, 'categoryMapping.js');
  if (!fileExists(categoryMappingPath)) {
    failures.push('Missing constants file: backend/constants/categoryMapping.js');
  } else {
    try {
      // eslint-disable-next-line import/no-dynamic-require
      const mapping = require('../constants/categoryMapping');
      const ok = checkExports(mapping, ['CATEGORY_MAPPING', 'VEHICLE_CATEGORIES', 'TARIF_HEURISTICS', 'PLACES_HEURISTICS']);
      if (!ok) {
        failures.push('categoryMapping.js does not export all required keys');
      }
    } catch (e) {
      failures.push(`Unable to require categoryMapping.js: ${e.message}`);
    }
  }

  // 4) DB env vars (optional for validation, but important for seeds)
  const mongoEnv = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoEnv) {
    warnings.push('Missing env var MONGODB_URI / MONGO_URI (seeding scripts will fail without it)');
  }

  // 5) Print results
  printSection('VALIDATION RESULTS');

  if (failures.length) {
    console.log(`❌ FAILURES: ${failures.length}`);
    failures.forEach((f) => console.log(`  - ${f}`));
  } else {
    console.log('✅ No hard failures detected.');
  }

  if (warnings.length) {
    console.log(`
⚠️ WARNINGS: ${warnings.length}`);
    warnings.forEach((w) => console.log(`  - ${w}`));
  }

  console.log('');
  console.log('Run order for categories chain:');
  console.log('  node scripts/deprecated/analyzeVehicleCategories.js');
  console.log('  node scripts/deprecated/findUnknownVehicles.js');
  console.log('  node scripts/deprecated/generateCategorisationReport.js');

  if (failures.length) {
    process.exit(1);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('❌ validate-system error:', err);
  process.exit(1);
});
