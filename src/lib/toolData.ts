import fs from 'node:fs';
import path from 'node:path';

export type RegionPhase = 'operational' | 'construction' | 'planned';
export type RegionOwnership = 'self-built' | 'colocation' | 'partner';
export type GcpRole = 'public-region' | 'specialized-region' | 'announced-region' | 'google-dc';

export interface GcpRegion {
  id: string;
  locationName: string;
  lat: number;
  lng: number;
  approximate?: boolean;
  phase?: RegionPhase;
  ownership?: RegionOwnership;
  gcpRole?: GcpRole;
  parentRegion?: string;
  zones?: number;
  aiZones?: number;
  ipv4Prefixes?: number;
  ipv6Prefixes?: number;
  cfePct?: number;
  carbonIntensity?: number;
  accelerators?: string[];
  codename?: string;
  capacityMW?: number;
  verifiedAt?: string;
}

export function getRegionPhase(region: GcpRegion): RegionPhase {
  return region.phase ?? 'operational';
}

export function getRegionOwnership(region: GcpRegion): RegionOwnership {
  return region.ownership ?? 'self-built';
}

export function getGcpRole(region: GcpRegion): GcpRole {
  return region.gcpRole ?? 'google-dc';
}

export function formatGcpRole(role: GcpRole): string {
  switch (role) {
    case 'public-region':
      return 'GCP Region';
    case 'specialized-region':
      return 'GCP AI / Specialized';
    case 'announced-region':
      return 'Announced GCP Region';
    case 'google-dc':
      return 'Google Data Center';
  }
}

export function getRegionGroupKey(region: GcpRegion): string {
  return region.parentRegion ?? region.id;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export function formatVerifiedAt(ym?: string): string | null {
  if (!ym) return null;
  const match = /^(\d{4})-(\d{2})$/.exec(ym);
  if (!match) return null;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  if (monthIdx < 0 || monthIdx > 11) return null;
  return `${MONTH_NAMES[monthIdx]} ${year}`;
}

export type RadarQuadrant = (typeof QUADRANT_ORDER)[number];
export type RadarRing = (typeof RING_ORDER)[number];
export type RadarNewFlag = 'TRUE' | 'MOVED' | 'FALSE';

export interface RadarBlip {
  name: string;
  ring: RadarRing;
  quadrant: RadarQuadrant;
  isNew: RadarNewFlag;
  description: string;
}

export interface IndexedRadarBlip extends RadarBlip {
  index: number;
  slug: string;
}

export const RADAR_REVIEW_CATEGORY = 'tech-radar';

export const RADAR_PIPELINE_ITEMS = [
  'SLI and SLO Engineering Practices',
  'Continuous Deployment & Verification Pipelines (canary deployments & preview environments)',
  'Domain Storytelling & Domain-Driven Design (DDD)',
  'TypeScript',
  'OpenAPI',
] as const;

export const CONTINENT_ORDER = [
  'Africa',
  'Asia',
  'Australia & Oceania',
  'Europe',
  'Middle East',
  'North America',
  'South America',
  'Other',
] as const;

export const QUADRANT_ORDER = [
  'Techniques',
  'Platforms',
  'Tools',
  'Languages & Frameworks',
] as const;

export const RING_ORDER = ['Adopt', 'Trial', 'Assess', 'Hold'] as const;

export function getContinent(regionId: string): string {
  if (regionId.startsWith('asia-')) return 'Asia';
  if (regionId.startsWith('europe-')) return 'Europe';
  if (regionId.startsWith('us-') || regionId.startsWith('northamerica-')) return 'North America';
  if (regionId.startsWith('southamerica-')) return 'South America';
  if (regionId.startsWith('australia-')) return 'Australia & Oceania';
  if (regionId.startsWith('me-')) return 'Middle East';
  if (regionId.startsWith('africa-')) return 'Africa';
  return 'Other';
}

export function loadGcpRegions(): GcpRegion[] {
  const filePath = path.resolve(process.cwd(), 'public/static/data/gcp-regions.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as GcpRegion[];
}

export function groupRegionsByContinent(
  regions: GcpRegion[],
): { continent: string; regions: GcpRegion[] }[] {
  const grouped: Record<string, GcpRegion[]> = {};
  for (const r of regions) {
    const c = getContinent(r.id);
    if (!grouped[c]) grouped[c] = [];
    grouped[c].push(r);
  }

  return CONTINENT_ORDER.filter((c) => grouped[c]?.length)
    .map((continent) => ({
      continent,
      regions: [...grouped[continent]].sort((a, b) => a.id.localeCompare(b.id)),
    }))
    .sort((a, b) => b.regions.length - a.regions.length || a.continent.localeCompare(b.continent));
}

export function slugifyBlip(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function loadRadarBlips(): RadarBlip[] {
  const filePath = path.resolve(process.cwd(), 'public/tech-radar/data.json');
  const raw = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  if (!Array.isArray(raw)) {
    throw new Error('public/tech-radar/data.json must be an array of radar blips');
  }
  const validQuadrants = new Set<string>(QUADRANT_ORDER);
  const validRings = new Set<string>(RING_ORDER);
  const validFlags = new Set<string>(['TRUE', 'MOVED', 'FALSE']);

  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid radar blip at index ${idx}: expected an object`);
    }
    const { name, ring, quadrant, isNew, description } = item as Record<string, unknown>;
    if (typeof name !== 'string' || !name.trim()) {
      throw new Error(`Invalid radar blip at index ${idx}: missing or empty name`);
    }
    if (typeof description !== 'string' || !description.trim()) {
      throw new Error(`Invalid radar blip "${name}": missing or empty description`);
    }
    if (typeof quadrant !== 'string' || !validQuadrants.has(quadrant)) {
      throw new Error(`Invalid quadrant "${String(quadrant)}" on radar blip "${name}"`);
    }
    if (typeof ring !== 'string' || !validRings.has(ring)) {
      throw new Error(`Invalid ring "${String(ring)}" on radar blip "${name}"`);
    }
    if (typeof isNew !== 'string' || !validFlags.has(isNew)) {
      throw new Error(`Invalid isNew flag "${String(isNew)}" on radar blip "${name}"`);
    }
    return {
      name,
      ring: ring as RadarRing,
      quadrant: quadrant as RadarQuadrant,
      isNew: isNew as RadarNewFlag,
      description,
    };
  });
}

export function groupAndIndexRadarBlips(rawBlips: RadarBlip[] = loadRadarBlips()): {
  quadrantGroups: { quadrant: RadarQuadrant; items: IndexedRadarBlip[] }[];
  indexedBlips: IndexedRadarBlip[];
} {
  const seenSlugs = new Set<string>();
  let nextIndex = 1;
  const quadrantGroups = QUADRANT_ORDER.map((quadrant) => {
    const items: IndexedRadarBlip[] = rawBlips
      .filter((b) => b.quadrant === quadrant)
      .sort(
        (a, b) =>
          RING_ORDER.indexOf(a.ring) - RING_ORDER.indexOf(b.ring) ||
          a.name.localeCompare(b.name),
      )
      .map((b) => {
        const slug = slugifyBlip(b.name);
        if (seenSlugs.has(slug)) {
          throw new Error(`Duplicate radar blip slug "${slug}" generated for "${b.name}"`);
        }
        seenSlugs.add(slug);
        return {
          ...b,
          index: nextIndex++,
          slug,
        };
      });
    return { quadrant, items };
  }).filter((g) => g.items.length > 0);

  return {
    quadrantGroups,
    indexedBlips: quadrantGroups.flatMap((g) => g.items),
  };
}

export function sanitizeBlipHtml(html: string): string {
  return html.replace(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g, (full, tag: string, attrs: string) => {
    const lower = tag.toLowerCase();
    const isClose = full.startsWith('</');
    if (lower === 'p' || lower === 'strong' || lower === 'em') {
      return isClose ? `</${lower}>` : `<${lower}>`;
    }
    if (lower === 'a') {
      if (isClose) return '</a>';
      const hrefMatch = attrs.match(/\bhref\s*=\s*(?:"(https?:\/\/[^"]+)"|'(https?:\/\/[^']+)')/i);
      const href = hrefMatch?.[1] || hrefMatch?.[2];
      if (!href) return '';
      return `<a href="${href}" target="_blank" rel="noopener noreferrer">`;
    }
    return '';
  });
}

export function stripHtml(html: string): string {
  let out = html.replace(/<\/p>\s*<p>/gi, '\n\n');
  let prev = '';
  while (out !== prev) {
    prev = out;
    out = out.replace(/<[^>]+>/g, '');
  }
  return out
    .replace(/[<>]/g, '')
    .replace(/\s+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
