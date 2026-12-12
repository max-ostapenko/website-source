import fs from 'node:fs';
import path from 'node:path';

const SITE_DIR = path.resolve(import.meta.dirname, '..', '_site');

function collectHtmlFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const rel = path.relative(SITE_DIR, fullPath).replaceAll('\\', '/');
      if (rel === 'tech-radar' || rel === 'static/html') continue;
      results.push(...collectHtmlFiles(fullPath));
    } else if (entry.name.endsWith('.html')) {
      results.push(fullPath);
    }
  }
  return results;
}

function getAttr(tagSource, attrName) {
  const doubleQuoted = new RegExp(`\\b${attrName}\\s*=\\s*"([^"]*)"`, 'i').exec(tagSource);
  if (doubleQuoted) return doubleQuoted[1];
  const singleQuoted = new RegExp(`\\b${attrName}\\s*=\\s*'([^']*)'`, 'i').exec(tagSource);
  if (singleQuoted) return singleQuoted[1];
  const unquoted = new RegExp(`\\b${attrName}\\s*=\\s*([^\\s>]+)`, 'i').exec(tagSource);
  if (unquoted) return unquoted[1];
  return null;
}

function auditHtml(filePath) {
  const html = fs.readFileSync(filePath, 'utf-8');
  const violations = [];

  const htmlTag = /<html\b([^>]*)>/i.exec(html);
  const lang = htmlTag ? getAttr(htmlTag[1], 'lang') : null;
  if (!lang || !lang.trim()) {
    violations.push('Missing non-empty lang attribute on <html>');
  }

  const titleMatch = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  if (!titleMatch || !titleMatch[1].trim()) {
    violations.push('Missing non-empty <title>');
  }

  const mains = html.match(/<main\b[^>]*>/gi) || [];
  if (mains.length !== 1) {
    violations.push(`Expected 1 <main> landmark, found ${mains.length}`);
  } else if (getAttr(mains[0], 'id') !== 'main-content') {
    violations.push('<main> landmark is missing id="main-content"');
  }

  if (!/href\s*=\s*["']#main-content["']/i.test(html)) {
    violations.push('Missing skip link to #main-content');
  }

  const h1s = html.match(/<h1\b[^>]*>/gi) || [];
  if (h1s.length !== 1) {
    violations.push(`Expected 1 <h1> heading, found ${h1s.length}`);
  }

  const imgs = html.match(/<img\b[^>]*>/gi) || [];
  for (const img of imgs) {
    if (getAttr(img, 'alt') === null) {
      violations.push(`<img> missing alt attribute: ${img.slice(0, 80)}`);
    }
  }

  const iframes = html.match(/<iframe\b[^>]*>/gi) || [];
  for (const iframe of iframes) {
    const style = (getAttr(iframe, 'style') || '').replace(/\s+/g, '').toLowerCase();
    if (style.includes('display:none')) continue;
    const title = getAttr(iframe, 'title');
    if (!title || !title.trim()) {
      violations.push(`Visible <iframe> missing non-empty title: ${iframe.slice(0, 80)}`);
    }
  }

  const svgs = html.match(/<svg\b[^>]*>/gi) || [];
  for (const svg of svgs) {
    const ariaHidden = getAttr(svg, 'aria-hidden');
    const ariaLabel = getAttr(svg, 'aria-label');
    const ariaLabelledBy = getAttr(svg, 'aria-labelledby');
    if (ariaHidden !== 'true' && !(ariaLabel && ariaLabel.trim()) && !(ariaLabelledBy && ariaLabelledBy.trim())) {
      violations.push(`<svg> missing aria-hidden="true" or accessible label: ${svg.slice(0, 80)}`);
    }
  }

  return violations;
}

if (!fs.existsSync(SITE_DIR)) {
  console.error(`Build output directory not found: ${SITE_DIR}`);
  process.exit(1);
}

const files = collectHtmlFiles(SITE_DIR).sort();
let totalViolations = 0;

for (const file of files) {
  const violations = auditHtml(file);
  if (violations.length > 0) {
    totalViolations += violations.length;
    console.error(`\n[a11y] ${path.relative(SITE_DIR, file)}:`);
    for (const v of violations) {
      console.error(`  - ${v}`);
    }
  }
}

if (totalViolations > 0) {
  console.error(`\nAccessibility check failed with ${totalViolations} violation(s) across ${files.length} built pages.`);
  process.exit(1);
}

console.log(`Accessibility check passed across ${files.length} built pages with 0 violations.`);
