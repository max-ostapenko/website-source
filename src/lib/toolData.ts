import fs from 'node:fs';
import path from 'node:path';

export type RegionStatus = 'operational' | 'construction' | 'planned';
export type RegionOwnership = 'self-built' | 'colocation' | 'partner';
export type GcpRole = 'public-region' | 'specialized-region' | 'announced-region' | 'google-dc';

export interface GcpRegion {
  id: string;
  locationName: string;
  lat: number;
  lng: number;
  approximate?: boolean;
  status?: RegionStatus;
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

export function getRegionStatus(region: GcpRegion): RegionStatus {
  return region.status ?? 'operational';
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
      return 'Google Fleet / AI';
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

export interface RadarBlip {
  name: string;
  ring: string;
  quadrant: string;
  isNew: string;
  description: string;
}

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

export function loadRadarBlips(): RadarBlip[] {
  const filePath = path.resolve(process.cwd(), 'public/tech-radar/data.json');
  const raw = fs.readFileSync(filePath, 'utf8');
  return JSON.parse(raw) as RadarBlip[];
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
