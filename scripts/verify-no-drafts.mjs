import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const CONTENT_DIR = path.join(ROOT_DIR, 'src', 'content');
const SITE_DIR = path.join(ROOT_DIR, '_site');
const COLLECTIONS = ['posts', 'projects', 'learning'];

function walkContentFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '_drafts') continue;
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...walkContentFiles(fullPath));
    } else if (entry.isFile() && /\.(md|mdx)$/i.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function hasDraftFrontmatter(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return false;
  return /^draft:\s*true\s*$/m.test(match[1]);
}

function deriveSlug(collectionDir, filePath) {
  const rel = path.relative(collectionDir, filePath).split(path.sep).join('/');
  return rel.replace(/\.(md|mdx)$/i, '').replace(/\/index$/, '');
}

const sitemapPath = path.join(SITE_DIR, 'sitemap-0.xml');
const sitemapXml = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, 'utf8') : '';
const llmsPath = path.join(SITE_DIR, 'llms.txt');
const llmsTxt = fs.existsSync(llmsPath) ? fs.readFileSync(llmsPath, 'utf8') : '';
const llmsFullPath = path.join(SITE_DIR, 'llms-full.txt');
const llmsFullTxt = fs.existsSync(llmsFullPath) ? fs.readFileSync(llmsFullPath, 'utf8') : '';

const leaked = [];

for (const collection of COLLECTIONS) {
  const collectionDir = path.join(CONTENT_DIR, collection);
  for (const filePath of walkContentFiles(collectionDir)) {
    if (!hasDraftFrontmatter(filePath)) continue;
    const slug = deriveSlug(collectionDir, filePath);
    const htmlPath = path.join(SITE_DIR, collection, slug, 'index.html');
    const mdPath = path.join(SITE_DIR, collection, `${slug}.md`);
    const urlSegment = `/${collection}/${slug}/`;

    if (fs.existsSync(htmlPath)) {
      leaked.push(`HTML emitted for draft ${collection}/${slug} at ${path.relative(ROOT_DIR, htmlPath)}`);
    }
    if (fs.existsSync(mdPath)) {
      leaked.push(`Markdown emitted for draft ${collection}/${slug} at ${path.relative(ROOT_DIR, mdPath)}`);
    }
    if (sitemapXml.includes(urlSegment)) {
      leaked.push(`Sitemap contains draft URL ${urlSegment}`);
    }
    if (llmsTxt.includes(urlSegment)) {
      leaked.push(`llms.txt contains draft URL ${urlSegment}`);
    }
    if (llmsFullTxt.includes(urlSegment)) {
      leaked.push(`llms-full.txt contains draft URL ${urlSegment}`);
    }
  }
}

if (leaked.length > 0) {
  console.error('Draft leakage check failed:');
  for (const item of leaked) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log('Draft leakage check passed: 0 draft pages in _site, sitemap-0.xml, llms.txt, or llms-full.txt.');
