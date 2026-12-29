import fs from 'node:fs';
import path from 'node:path';

const catalogPath = path.resolve(import.meta.dirname, '..', '_site', '.well-known', 'api-catalog');

if (!fs.existsSync(catalogPath)) {
  console.error(`ERROR: Missing API catalog at ${catalogPath}`);
  process.exit(1);
}

const raw = fs.readFileSync(catalogPath, 'utf8');
let parsed;
try {
  parsed = JSON.parse(raw);
} catch (err) {
  console.error(`ERROR: Invalid JSON in ${catalogPath}: ${err.message}`);
  process.exit(1);
}

if (!parsed || !Array.isArray(parsed.linkset) || parsed.linkset.length === 0) {
  console.error(`ERROR: ${catalogPath} must contain a non-empty "linkset" array.`);
  process.exit(1);
}

console.log(`OK: Verified API catalog (${parsed.linkset.length} linkset entr${parsed.linkset.length === 1 ? 'y' : 'ies'}) at ${path.relative(process.cwd(), catalogPath)}`);
