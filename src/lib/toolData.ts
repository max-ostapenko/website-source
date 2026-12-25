import fs from 'node:fs';
import path from 'node:path';

export type RegionStatus = 'operational' | 'construction' | 'planned';

export interface GcpRegion {
  id: string;
  locationName: string;
  lat: number;
  lng: number;
  approximate?: boolean;
  status?: RegionStatus;
}

export function getRegionStatus(region: GcpRegion): RegionStatus {
  return region.status ?? 'operational';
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

  return CONTINENT_ORDER.filter((c) => grouped[c]?.length).map((continent) => ({
    continent,
    regions: [...grouped[continent]].sort((a, b) => a.id.localeCompare(b.id)),
  }));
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
