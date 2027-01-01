import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REPO_ROOT = path.resolve(import.meta.dirname, '..');
const REGIONS_PATH = path.join(REPO_ROOT, 'public/static/data/gcp-regions.json');
const TDC_API_BASE = 'https://trackdatacenters.com/api/data/data-centers';
const CLOUD_IP_RANGES_URL = 'https://www.gstatic.com/ipranges/cloud.json';
const GOOGLE_RE = /\b(google|alphabet)\b/i;
const IGNORE_STATUS_RE = /\b(withdrawn|rejected|cancelled|canceled)\b/i;
const ACTIVE_STATUS_RE = /\b(operational|active|live|construction|expansion|under construction)\b/i;
const MATCH_KM = 15;

const args = new Set(process.argv.slice(2));
const outputJson = args.has('--json');
const withGcloud = args.has('--with-gcloud');
const useExitCode = args.has('--exit-code');
const tdcOptional = args.has('--tdc-optional');
const skipTdc = args.has('--skip-tdc');

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeName(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getRecordCoords(rec) {
  const lat = Number(rec.lat ?? rec.latitude ?? rec.location?.lat ?? rec.coordinates?.lat);
  const lng = Number(rec.lng ?? rec.lon ?? rec.longitude ?? rec.location?.lng ?? rec.coordinates?.lng);
  if (Number.isFinite(lat) && Number.isFinite(lng)) return { lat, lng };
  return null;
}

function getRecordStatus(rec) {
  return String(rec.phase ?? rec.status ?? rec.projectStatus ?? rec.stage ?? 'unknown').toLowerCase();
}

function isGoogleRecord(rec) {
  const fields = [
    rec.name,
    rec.alternateNames,
    rec.company,
    rec.developer,
    rec.operator,
    rec.tenant,
    rec.owner,
    rec.companies,
    rec.stakeholders,
    rec.info,
  ];
  return GOOGLE_RE.test(JSON.stringify(fields));
}

const MD_CELL_ESCAPES = {
  '\\': '\\\\',
  '|': '\\|',
  '`': "'",
  '[': '\\[',
  ']': '\\]',
  '<': '&lt;',
  '>': '&gt;',
};

function sanitizeMdCell(value, maxLen = 120) {
  const normalized = String(value ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const clipped = normalized.length > maxLen ? `${normalized.slice(0, maxLen - 1)}…` : normalized;
  return clipped.replace(/[\\|`[\]<>]/g, (ch) => MD_CELL_ESCAPES[ch]);
}

async function fetchAllTdcRecords() {
  const records = [];
  let cursor = 0;
  const limit = 500;
  const maxPages = 20;

  for (let page = 0; page < maxPages; page += 1) {
    const url = `${TDC_API_BASE}?limit=${limit}&cursor=${encodeURIComponent(String(cursor))}&fields=complete`;
    const res = await fetch(url, {
      headers: {
        'X-App-Request': '1',
        Accept: 'application/json',
        'User-Agent': 'website-source-gcp-regions-drift/1.0',
      },
      signal: AbortSignal.timeout(20000),
    });

    if (!res.ok) {
      const details = [];
      const cfMitigated = res.headers.get('cf-mitigated');
      if (cfMitigated) details.push(`cf-mitigated=${cfMitigated}`);
      const contentType = res.headers.get('content-type') ?? '';
      if (contentType.includes('application/json')) {
        try {
          const errBody = await res.json();
          if (errBody?.code) details.push(`code=${errBody.code}`);
        } catch {
          // ignore invalid JSON error body
        }
      }
      const detail = details.length > 0 ? ` (${details.join(', ')})` : '';
      throw new Error(`TDC API returned HTTP ${res.status} for cursor=${cursor}${detail}`);
    }

    const payload = await res.json();
    const batch = Array.isArray(payload)
      ? payload
      : Array.isArray(payload.data)
        ? payload.data
        : Array.isArray(payload.items)
          ? payload.items
          : Array.isArray(payload.results)
            ? payload.results
            : [];

    if (batch.length === 0) break;
    records.push(...batch);

    const nextCursor = payload.nextCursor ?? payload.cursor?.next ?? null;
    if (nextCursor !== null && nextCursor !== undefined && nextCursor !== '' && nextCursor !== cursor) {
      cursor = nextCursor;
    } else if (batch.length < limit) {
      break;
    } else {
      cursor += batch.length;
    }
  }

  return records;
}

function findMatchingRegion(rec, usRegions) {
  const coords = getRecordCoords(rec);
  const recName = normalizeName(rec.name);
  let best = null;

  if (coords) {
    for (const region of usRegions) {
      const dist = haversineKm(coords.lat, coords.lng, region.lat, region.lng);
      if (dist <= MATCH_KM && (!best || dist < best.distanceKm)) {
        best = { region, distanceKm: Number(dist.toFixed(2)), matchBy: 'coords' };
      }
    }
  }

  if (!best && recName) {
    for (const region of usRegions) {
      const codename = normalizeName(region.codename);
      const loc = normalizeName(region.locationName);
      if ((codename && recName.includes(codename)) || (recName.length >= 6 && loc.includes(recName))) {
        best = { region, distanceKm: null, matchBy: 'name' };
        break;
      }
    }
  }

  return best;
}

function detectStatusDrift(tdcStatus, repoStatus) {
  if (repoStatus === 'planned' && /\b(operational|active|live)\b/.test(tdcStatus)) {
    return 'planned -> operational';
  }
  if (repoStatus === 'planned' && /\b(construction|expansion)\b/.test(tdcStatus)) {
    return 'planned -> construction';
  }
  if (repoStatus === 'construction' && /\b(operational|active|live)\b/.test(tdcStatus)) {
    return 'construction -> operational';
  }
  return null;
}

async function fetchCloudJsonScopes() {
  const res = await fetch(CLOUD_IP_RANGES_URL, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) {
    throw new Error(`cloud.json returned HTTP ${res.status}`);
  }
  const payload = await res.json();
  const byScope = {};
  for (const p of payload.prefixes || []) {
    if (!p.scope || p.scope === 'global') continue;
    if (!byScope[p.scope]) byScope[p.scope] = { ipv4: 0, ipv6: 0 };
    if (p.ipv4Prefix) byScope[p.scope].ipv4 += 1;
    if (p.ipv6Prefix) byScope[p.scope].ipv6 += 1;
  }
  return {
    creationTime: payload.creationTime ?? null,
    scopes: byScope,
  };
}

function checkGcloudRegions(regions) {
  const output = execFileSync(
    'gcloud',
    ['compute', 'regions', 'list', '--format=value(name)', '--quiet'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 30_000 }
  );
  const known = new Set();
  for (const r of regions) {
    known.add(r.id);
    if (r.parentRegion) known.add(r.parentRegion);
  }
  return output
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .filter((name) => !known.has(name))
    .sort();
}

function formatMarkdown(report) {
  const lines = [
    '# GCP Regions Drift Report',
    '',
    `- **Generated:** ${report.generatedAt}`,
    `- **Dataset entries:** ${report.datasetCount}`,
    `- **cloud.json snapshot:** ${report.cloudJsonCreationTime ?? 'unknown'} (${report.cloudJsonScopeCount} live scopes)`,
  ];

  if (report.tdcError) {
    lines.push(
      `- **TDC status:** Unavailable — ${sanitizeMdCell(report.tdcError, 200)} (run \`npm run check:regions-drift\` locally for US shell-entity & phase drift)`
    );
  } else {
    lines.push(`- **TDC records scanned:** ${report.tdcTotal}`);
    lines.push(`- **TDC Google/Alphabet candidates:** ${report.tdcGoogleCount}`);
  }
  lines.push('');

  if (report.tdcError) {
    lines.push('## US Shell-Entity & Phase Drift (TDC)');
    lines.push('Skipped because `trackdatacenters.com` was unavailable during this run.');
    lines.push('');
  } else {
    lines.push(`## Missing Active US Sites (${report.missingActive.length})`);
    if (report.missingActive.length === 0) {
      lines.push('None detected.');
    } else {
      lines.push('| TDC ID | Name | TDC Status | Coords |');
      lines.push('| ---: | :--- | :--- | :--- |');
      for (const item of report.missingActive) {
        const coordText = item.coords ? `\`${item.coords.lat}, ${item.coords.lng}\`` : '*(none)*';
        lines.push(`| ${sanitizeMdCell(item.id, 40)} | ${sanitizeMdCell(item.name)} | \`${sanitizeMdCell(item.status, 40)}\` | ${coordText} |`);
      }
    }
    lines.push('');

    lines.push(`## Phase Drift (${report.phaseDrift.length})`);
    if (report.phaseDrift.length === 0) {
      lines.push('None detected.');
    } else {
      lines.push('| Region ID | Repo Phase | TDC Name | TDC Phase | Signal |');
      lines.push('| :--- | :--- | :--- | :--- | :--- |');
      for (const item of report.phaseDrift) {
        lines.push(
          `| \`${sanitizeMdCell(item.regionId, 60)}\` | \`${sanitizeMdCell(item.repoPhase, 40)}\` | ${sanitizeMdCell(item.tdcName)} | \`${sanitizeMdCell(item.tdcPhase, 40)}\` | ${sanitizeMdCell(item.signal, 60)} |`
        );
      }
    }
    lines.push('');
  }

  if (report.missingCloudJsonScopes !== null) {
    lines.push(`## Missing cloud.json GCP Regions (${report.missingCloudJsonScopes.length})`);
    if (report.missingCloudJsonScopes.length === 0) {
      lines.push('None detected.');
    } else {
      for (const item of report.missingCloudJsonScopes) {
        lines.push(`- \`${sanitizeMdCell(item.scope, 60)}\` (${item.ipv4} IPv4 / ${item.ipv6} IPv6 ranges)`);
      }
    }
    lines.push('');
  }

  if (report.missingGcloudRegions !== null) {
    lines.push(`## Missing Official GCP Regions (${report.missingGcloudRegions.length})`);
    if (report.missingGcloudRegions.length === 0) {
      lines.push('None detected.');
    } else {
      for (const name of report.missingGcloudRegions) {
        lines.push(`- \`${sanitizeMdCell(name, 60)}\``);
      }
    }
    lines.push('');
  }

  return lines.join('\n');
}

async function main() {
  const regions = JSON.parse(fs.readFileSync(REGIONS_PATH, 'utf8'));
  const usRegions = regions.filter((r) => r.id.startsWith('us-'));

  const fetches = [fetchCloudJsonScopes()];
  if (!skipTdc) fetches.push(fetchAllTdcRecords());
  const [cloudResult, tdcResult] = await Promise.allSettled(fetches);

  if (cloudResult.status === 'rejected') {
    console.error(`Failed to fetch cloud.json: ${cloudResult.reason.message}`);
    process.exit(1);
  }
  const cloudInfo = cloudResult.value;

  let tdcRecords = null;
  let tdcError = null;
  if (skipTdc) {
    tdcError = 'Skipped (--skip-tdc)';
  } else if (tdcResult.status === 'rejected') {
    if (tdcOptional) {
      console.error(`Warning: TDC unavailable (${tdcResult.reason.message}); continuing with remaining sources.`);
      tdcError = tdcResult.reason.message;
    } else {
      console.error(`Failed to fetch drift sources: ${tdcResult.reason.message}`);
      process.exit(1);
    }
  } else {
    tdcRecords = tdcResult.value;
  }

  let tdcTotal = null;
  let tdcGoogleCount = null;
  let missingActive = null;
  let phaseDrift = null;

  if (tdcRecords !== null) {
    const googleRecords = tdcRecords.filter((rec) => isGoogleRecord(rec) && !IGNORE_STATUS_RE.test(getRecordStatus(rec)));
    tdcTotal = tdcRecords.length;
    tdcGoogleCount = googleRecords.length;
    missingActive = [];
    phaseDrift = [];

    for (const rec of googleRecords) {
      const phase = getRecordStatus(rec);
      const match = findMatchingRegion(rec, usRegions);
      if (!match) {
        if (ACTIVE_STATUS_RE.test(phase)) {
          missingActive.push({
            id: rec.id ?? '?',
            name: rec.name ?? '(unnamed)',
            status: phase,
            coords: getRecordCoords(rec),
          });
        }
        continue;
      }

      const repoPhase = match.region.phase ?? 'operational';
      const signal = detectStatusDrift(phase, repoPhase);
      if (signal) {
        phaseDrift.push({
          regionId: match.region.id,
          repoPhase,
          tdcId: rec.id ?? '?',
          tdcName: rec.name ?? '(unnamed)',
          tdcPhase: phase,
          distanceKm: match.distanceKm,
          signal,
        });
      }
    }
  }

  const cloudJsonCreationTime = cloudInfo.creationTime;
  const cloudJsonScopeCount = Object.keys(cloudInfo.scopes).length;
  const known = new Set();
  for (const r of regions) {
    known.add(r.id);
    if (r.parentRegion) known.add(r.parentRegion);
  }
  const missingCloudJsonScopes = Object.entries(cloudInfo.scopes)
    .filter(([scope]) => !known.has(scope))
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([scope, counts]) => ({ scope, ipv4: counts.ipv4, ipv6: counts.ipv6 }));

  let missingGcloudRegions = null;
  if (withGcloud) {
    try {
      missingGcloudRegions = checkGcloudRegions(regions);
    } catch (err) {
      console.error(`Failed to query gcloud compute regions: ${err.message}`);
      process.exit(1);
    }
  }

  const report = {
    generatedAt: new Date().toISOString(),
    datasetCount: regions.length,
    tdcTotal,
    tdcGoogleCount,
    tdcError,
    cloudJsonCreationTime,
    cloudJsonScopeCount,
    missingActive,
    phaseDrift,
    missingCloudJsonScopes,
    missingGcloudRegions,
  };

  if (outputJson) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(formatMarkdown(report));
  }

  const hasDrift =
    (Array.isArray(missingActive) && missingActive.length > 0) ||
    (Array.isArray(phaseDrift) && phaseDrift.length > 0) ||
    (Array.isArray(missingCloudJsonScopes) && missingCloudJsonScopes.length > 0) ||
    (Array.isArray(missingGcloudRegions) && missingGcloudRegions.length > 0);

  if (useExitCode && hasDrift) {
    process.exit(2);
  }
}

main();
