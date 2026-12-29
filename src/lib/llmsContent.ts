import fs from 'node:fs';
import path from 'node:path';
import { getCollection } from 'astro:content';
import { isPublishedPost } from './contentFilters';
import {
  QUADRANT_ORDER,
  formatGcpRole,
  getContinent,
  getGcpRole,
  getRegionPhase,
  groupRegionsByContinent,
  loadGcpRegions,
  loadRadarBlips,
  stripHtml,
} from './toolData';

const SITE = 'https://maxostapenko.com';
const HOME_DESCRIPTION =
  'Data product leadership, BigQuery architecture, AdTech monetization, and AI agent workflows by Max Ostapenko—builder at Masthead Data & HTTP Archive.';

interface CorePageEntry {
  title: string;
  url: string;
  description: string;
}

const CORE_PAGES: CorePageEntry[] = [
  {
    title: 'Home — Max Ostapenko',
    url: `${SITE}/`,
    description: HOME_DESCRIPTION,
  },
  {
    title: 'About — Max Ostapenko',
    url: `${SITE}/about/`,
    description:
      'Meet Max Ostapenko: data product leader building at Masthead Data and contributing to HTTP Archive Web Almanac Privacy, BigQuery, AdTech, and AI agents.',
  },
  {
    title: 'Book a Call',
    url: `${SITE}/appointments/`,
    description:
      'Schedule an advisory session with Max Ostapenko on BigQuery architecture, data product strategy, AdTech monetization, privacy, and AI agent workflows.',
  },
  {
    title: 'Data Products, Tools & Research',
    url: `${SITE}/projects/`,
    description:
      'Explore open-source tools, public BigQuery datasets, Google Cloud Radar, and HTTP Archive Web Almanac Privacy research built by Max Ostapenko.',
  },
  {
    title: 'Articles & Technical Writing',
    url: `${SITE}/posts/`,
    description:
      'Deep dives on BigQuery cost control, vector search, AdTech, and AI agents—practical architecture guides by Max Ostapenko for data and product leaders.',
  },
  {
    title: 'Learning',
    url: `${SITE}/learning/`,
    description:
      'Curated knowledge sources, reading lists, and technology radar by Max Ostapenko.',
  },
  {
    title: 'Google Cloud Regions Locator',
    url: `${SITE}/projects/google_cloud_region_locator/`,
    description:
      'Interactive map and directory showing Google Cloud data centers across the globe.',
  },
  {
    title: 'Technology Radar',
    url: `${SITE}/learning/tech_radar/`,
    description:
      'Personal technology radar tracking tools, platforms, and methodologies.',
  },
];

function toUrl(collection: 'posts' | 'projects' | 'learning', id: string): string {
  const slug = id.replace(/\/index$/, '');
  return `${SITE}/${collection}/${slug}/`;
}

function renderNotebookLlmSafe(notebookPath: string, targetCellId?: string): string {
  const resolved = path.isAbsolute(notebookPath)
    ? notebookPath
    : path.resolve(process.cwd(), notebookPath);
  if (!fs.existsSync(resolved)) return '';

  try {
    const data = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    if (!Array.isArray(data.cells)) return '';

    const parts: string[] = [];
    for (const cell of data.cells) {
      const cellId = cell.id || (cell.metadata?.tags && cell.metadata.tags[0]) || '';
      if (
        targetCellId &&
        cellId !== targetCellId &&
        (!cell.metadata?.tags || !cell.metadata.tags.includes(targetCellId))
      ) {
        continue;
      }

      const source = (Array.isArray(cell.source) ? cell.source.join('') : cell.source || '').trim();
      if (!source) continue;

      if (cell.cell_type === 'markdown') {
        parts.push(source);
      } else if (cell.cell_type === 'code') {
        parts.push(`\`\`\`python\n${source}\n\`\`\``);
        if (Array.isArray(cell.outputs)) {
          for (const out of cell.outputs) {
            if (out.output_type === 'display_data' || out.output_type === 'execute_result') {
              if (out.data?.['text/html'] || out.data?.['image/png']) continue;
              const rawText = out.data?.['text/plain'];
              if (!rawText) continue;
              const text = (Array.isArray(rawText) ? rawText.join('') : String(rawText)).trim();
              if (
                text &&
                text.length <= 500 &&
                !text.includes('application/vnd.jupyter.widget-view')
              ) {
                parts.push(`\`\`\`text\n${text}\n\`\`\``);
              }
            }
          }
        }
      }
    }
    return parts.join('\n\n');
  } catch {
    return '';
  }
}

export interface CleanMdxOptions {
  absoluteUrls?: boolean;
  siteUrl?: string;
}

export function cleanMdxBody(raw: string, opts: CleanMdxOptions = {}): string {
  const base = (opts.siteUrl || SITE).replace(/\/$/, '');
  const segments = raw.split(/(```[\s\S]*?```)/g);

  const cleanedSegments = segments.map((segment, index) => {
    // Preserve fenced code blocks verbatim so SQL angle-bracket tokens stay intact
    if (index % 2 === 1) return segment;

    let part = segment.replace(/^import\s+.*$/gm, '');
    part = part.replace(
      /<NotebookEmbed\b([^>]*?)(?:\/>|>[\s\S]*?<\/NotebookEmbed>)/g,
      (_match, attrs: string) => {
        const pathMatch = attrs.match(/\bpath=["']([^"']+)["']/);
        const cellMatch = attrs.match(/\bcell=["']([^"']+)["']/);
        if (!pathMatch) return '';
        return renderNotebookLlmSafe(pathMatch[1], cellMatch?.[1]);
      },
    );
    part = part.replace(/<\/?[A-Z][A-Za-z0-9]*[^>]*>/g, '');

    if (opts.absoluteUrls) {
      part = part.replace(/\]\(\/(?!\/)/g, `](${base}/`);
      part = part.replace(/\b(src|href)="\/(?!\/)/g, `$1="${base}/`);
      part = part.replace(/\b(src|href)='\/(?!\/)/g, `$1='${base}/`);
    }

    return part;
  });

  let text = cleanedSegments.join('');
  text = text.replace(/https?:\/\/[^\s)>\]]{500,}/g, (url) => {
    const cut = url.search(/[?;]/);
    return cut > 0 ? `${url.slice(0, cut)}?…` : url.slice(0, 500);
  });
  text = text.replace(/\n{3,}/g, '\n\n').trim();
  return text;
}

export interface EntryMarkdownOptions {
  title: string;
  url: string;
  description?: string;
  date?: Date | string;
  categories?: string[];
  body?: string;
}

export function renderEntryMarkdown(opts: EntryMarkdownOptions): string {
  const lines: string[] = [`# ${opts.title}`, ''];

  if (opts.description) {
    lines.push(`> ${opts.description}`, '');
  }

  lines.push(`URL: ${opts.url}`);
  if (opts.date) {
    const iso = new Date(opts.date).toISOString().slice(0, 10);
    lines.push(`Date: ${iso}`);
  }
  if (opts.categories && opts.categories.length > 0) {
    lines.push(`Tags: ${opts.categories.join(', ')}`);
  }

  const cleaned = cleanMdxBody(opts.body || '');
  if (cleaned) {
    lines.push('', cleaned);
  }

  return `${lines.join('\n')}\n`;
}

async function loadCollections() {
  const [posts, projects, learning] = await Promise.all([
    getCollection('posts', isPublishedPost),
    getCollection('projects', (entry) => !entry.data.draft),
    getCollection('learning', (entry) => !entry.data.draft),
  ]);

  posts.sort((a, b) => new Date(b.data.date!).getTime() - new Date(a.data.date!).getTime());
  return { posts, projects, learning };
}

export async function buildIndex(): Promise<string> {
  const { posts, projects, learning } = await loadCollections();

  const lines: string[] = [
    '# Max Ostapenko',
    '',
    `> ${HOME_DESCRIPTION}`,
    '',
    '## Core Pages',
    '',
    ...CORE_PAGES.map((p) => `- [${p.title}](${p.url}): ${p.description}`),
    '',
    '## Projects',
    '',
    ...projects.map(
      (p) => `- [${p.data.title}](${toUrl('projects', p.id)}): ${p.data.description || ''}`,
    ),
    '',
    '## Articles',
    '',
    ...posts.map(
      (p) => `- [${p.data.title}](${toUrl('posts', p.id)}): ${p.data.description || ''}`,
    ),
    '',
    '## Learning',
    '',
    ...learning.map(
      (l) => `- [${l.data.title}](${toUrl('learning', l.id)}): ${l.data.description || ''}`,
    ),
    '',
  ];

  return lines.join('\n');
}

export async function buildFull(): Promise<string> {
  const { posts, projects, learning } = await loadCollections();

  const sections: string[] = [
    '# Max Ostapenko',
    '',
    `> ${HOME_DESCRIPTION}`,
    '',
    '## Core Pages',
    '',
    ...CORE_PAGES.map((p) => `- [${p.title}](${p.url}): ${p.description}`),
    '',
  ];

  const entries = [
    ...projects.map((p) => ({
      title: p.data.title,
      url: toUrl('projects', p.id),
      description: p.data.description,
      body: p.body || '',
    })),
    ...posts.map((p) => ({
      title: p.data.title,
      url: toUrl('posts', p.id),
      description: p.data.description,
      body: p.body || '',
    })),
    ...learning.map((l) => ({
      title: l.data.title,
      url: toUrl('learning', l.id),
      description: l.data.description,
      body: l.body || '',
    })),
  ];

  for (const entry of entries) {
    sections.push(`## ${entry.title}`, '', `URL: ${entry.url}`, '');
    if (entry.description) {
      sections.push(entry.description, '');
    }
    const cleaned = cleanMdxBody(entry.body);
    if (cleaned) {
      sections.push(cleaned, '');
    }
  }

  const regions = loadGcpRegions();
  const regionGroups = groupRegionsByContinent(regions);
  sections.push(
    '## Google Cloud Regions Locator',
    '',
    `URL: ${SITE}/projects/google_cloud_region_locator/`,
    '',
    `Interactive map and directory of ${regions.length} Google Cloud regions and data center sites.`,
    '',
  );
  for (const group of regionGroups) {
    for (const r of group.regions) {
      const phaseValue = getRegionPhase(r);
      const phase =
        phaseValue === 'planned'
          ? 'Planned'
          : phaseValue === 'construction'
            ? 'Construction'
            : 'Operational';
      const precision = r.approximate ? 'Approximate' : 'Exact';
      const roleLabel = formatGcpRole(getGcpRole(r));
      sections.push(`- \`${r.id}\`: ${r.locationName} (${roleLabel}, ${getContinent(r.id)}, ${r.lat}, ${r.lng}, ${phase}, ${precision})`);
    }
  }
  sections.push('');

  const blips = loadRadarBlips();
  sections.push(
    '## Technology Radar',
    '',
    `URL: ${SITE}/learning/tech_radar/`,
    '',
    `Personal technology radar tracking ${blips.length} tools, platforms, and methodologies.`,
    '',
  );
  for (const quadrant of QUADRANT_ORDER) {
    const qBlips = blips.filter((b) => b.quadrant === quadrant);
    if (qBlips.length === 0) continue;
    sections.push(`### ${quadrant}`, '');
    for (const b of qBlips) {
      const newFlag = b.isNew === 'TRUE' ? ' [New]' : '';
      sections.push(`- **${b.name}** (${b.ring}${newFlag}): ${stripHtml(b.description)}`);
    }
    sections.push('');
  }

  return sections.join('\n').replace(/\n{3,}/g, '\n\n');
}
