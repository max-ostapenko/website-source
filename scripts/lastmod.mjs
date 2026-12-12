// Sets the sitemap's lastmod for every page to the date its content last changed in production.
// Run after `astro build` (and before deploy):
//   node scripts/lastmod.mjs [--summary=<file>]
// Writes the URLs of changed and new pages to changed-urls.txt.
// Each page is fingerprinted by its <main> HTML without Astro scoped-style attributes, so layout,
// header, footer, or asset-hash changes don't bump every page. The fingerprints and dates of the
// live site are published with it at /sitemap-lastmod.json: a page whose fingerprint matches keeps
// its live date, and a changed or new page gets today's. --summary writes a Markdown list of those pages.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const OUT_DIR = path.join(ROOT_DIR, '_site');
const SITE = 'https://maxostapenko.com';
// Fetch live state directly from Firebase Hosting origin so Cloudflare WAF does not 403 GitHub Actions runners.
const STATE_ORIGIN = 'https://max-ostapenko.web.app';
const STATE = 'sitemap-lastmod.json';
// Used only while production has no /sitemap-lastmod.json yet (before the first deploy that runs this script).
const SEED = path.join(ROOT_DIR, 'scripts', 'lastmod-seed.json');
const summaryFile = process.argv.find((a) => a.startsWith('--summary='))?.split('=')[1];
const today = new Date().toISOString().slice(0, 10);

/** @returns {Promise<Record<string, { hash: string, lastmod: string }>>} */
async function liveState() {
  const res = await fetch(`${STATE_ORIGIN}/${STATE}?t=${Date.now()}`);
  if (res.ok) return res.json();
  if (res.status === 404 && existsSync(SEED)) return JSON.parse(readFileSync(SEED, 'utf8'));
  // Never fall back to "everything changed today": that would make every lastmod meaningless.
  throw new Error(`${STATE_ORIGIN}/${STATE}: HTTP ${res.status}`);
}

const sha = (text) => createHash('sha256').update(text).digest('hex').slice(0, 16);

function fingerprint(pathname) {
  const rel = pathname === '/' ? 'index.html' : path.join(pathname.slice(1), 'index.html');
  const html = readFileSync(path.join(OUT_DIR, rel), 'utf8');
  const mainMatch = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i);
  const content = mainMatch ? mainMatch[1] : html;
  const normalized = content
    .replace(/\s*data-astro-cid-[a-z0-9]+(?:="[^"]*")?/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return sha(normalized);
}

const live = await liveState();
const sitemaps = readdirSync(OUT_DIR).filter((f) => /^sitemap-\d+\.xml$/.test(f));
const paths = sitemaps
  .flatMap((f) => [...readFileSync(path.join(OUT_DIR, f), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)])
  .map(([, loc]) => new URL(loc).pathname)
  .sort();

const changed = [];
const state = Object.fromEntries(
  paths.map((pathname) => {
    const hash = fingerprint(pathname);
    const unchanged = live[pathname] && live[pathname].hash === hash;
    if (live[pathname] && !unchanged) changed.push(pathname);
    return [pathname, unchanged ? { hash, lastmod: live[pathname].lastmod } : { hash, lastmod: today }];
  }),
);
changed.sort();
writeFileSync(path.join(OUT_DIR, STATE), `${JSON.stringify(state, null, 2)}\n`);

for (const f of sitemaps) {
  const filePath = path.join(OUT_DIR, f);
  const xml = readFileSync(filePath, 'utf8').replace(
    /<url><loc>([^<]+)<\/loc>(?:<lastmod>[^<]*<\/lastmod>)?/g,
    (_, loc) => `<url><loc>${loc}</loc><lastmod>${state[new URL(loc).pathname].lastmod}</lastmod>`,
  );
  writeFileSync(filePath, xml);
}

const added = paths.filter((p) => !live[p]);
const removed = Object.keys(live).filter((p) => !(p in state));
writeFileSync(path.join(ROOT_DIR, 'changed-urls.txt'), [...changed, ...added].map((p) => `${SITE}${p}\n`).join(''));
console.log(`Sitemap lastmod: ${changed.length} changed, ${added.length} new, ${removed.length} removed of ${paths.length} pages.`);

if (summaryFile) {
  const list = (title, ps, base = '') =>
    ps.length ? [`**${title}**`, '', ...ps.map((p) => `- [${p}](${base}${p})`), ''] : [];
  const total = changed.length + added.length;
  const body = total + removed.length
    ? [
        `**Sitemap lastmod:** ${total === 1 ? '1 page gets' : `${total} pages get`} a new date when this is deployed` +
          `${removed.length ? `, ${removed.length} leave the sitemap` : ''}.`,
        '',
        '<details><summary>Pages</summary>',
        '',
        ...list('Changed', changed),
        ...list('New', added),
        ...list('Removed', removed, SITE),
        '</details>',
      ]
    : ['**Sitemap lastmod:** no page content changed; every lastmod stays as it is.'];
  writeFileSync(path.resolve(ROOT_DIR, summaryFile), `${body.join('\n')}\n`);
}
