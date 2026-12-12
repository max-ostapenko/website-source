import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from 'astro/config';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

const ROOT_DIR = import.meta.dirname;
const CONTENT_DIR = path.join(ROOT_DIR, 'src', 'content');
const PAGES_DIR = path.join(ROOT_DIR, 'src', 'pages');

function walkFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '_drafts') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkFiles(fullPath));
    } else if (entry.isFile() && /\.(md|mdx|astro)$/i.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function buildSitemapMeta() {
  const postDates = new Map();
  const draftPaths = new Set();
  const fallbackMtimes = new Map();

  for (const collection of ['posts', 'projects', 'learning']) {
    const baseDir = path.join(CONTENT_DIR, collection);
    for (const filePath of walkFiles(baseDir)) {
      const rel = path.relative(baseDir, filePath).split(path.sep).join('/');
      const slug = rel.replace(/\.(md|mdx)$/i, '').replace(/\/index$/, '');
      const urlPath = `/${collection}/${slug}/`;
      fallbackMtimes.set(urlPath, fs.statSync(filePath).mtime.toISOString());

      const raw = fs.readFileSync(filePath, 'utf8');
      const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
      if (!fmMatch) continue;
      const fm = fmMatch[1];
      if (/^draft:\s*true\s*$/m.test(fm)) {
        draftPaths.add(urlPath);
      }
      const dateMatch = fm.match(/^date:\s*['"]?([0-9]{4}-[0-9]{2}-[0-9]{2})['"]?\s*$/m);
      if (dateMatch) {
        postDates.set(urlPath, new Date(`${dateMatch[1]}T00:00:00Z`).toISOString());
      }
    }
  }

  for (const filePath of walkFiles(PAGES_DIR)) {
    const rel = path.relative(PAGES_DIR, filePath).split(path.sep).join('/');
    if (rel.includes('[')) continue;
    const clean = rel.replace(/\.astro$/i, '').replace(/(^|\/)index$/, '');
    const urlPath = clean ? `/${clean}/` : '/';
    fallbackMtimes.set(urlPath, fs.statSync(filePath).mtime.toISOString());
  }

  return { postDates, draftPaths, fallbackMtimes };
}

const { postDates, draftPaths, fallbackMtimes } = buildSitemapMeta();
const buildFallbackIso = new Date().toISOString();

// https://astro.build/config
export default defineConfig({
  site: 'https://maxostapenko.com',
  outDir: '_site',
  trailingSlash: 'always',
  integrations: [
    mdx(),
    sitemap({
      filter: (page) => {
        if (page.includes('/_drafts/') || page.includes('/posts/category/')) return false;
        const pathname = new URL(page).pathname;
        return !draftPaths.has(pathname);
      },
      serialize(item) {
        const pathname = new URL(item.url).pathname;
        item.lastmod =
          postDates.get(pathname) || fallbackMtimes.get(pathname) || buildFallbackIso;
        return item;
      },
    }),
  ],
  markdown: {
    shikiConfig: {
      theme: 'github-dark-dimmed',
      wrap: true,
    },
  },
});
