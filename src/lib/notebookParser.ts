import fs from 'node:fs';
import path from 'node:path';
import { marked } from 'marked';

export interface NotebookCellOutput {
  type: 'stream' | 'html' | 'image' | 'text';
  content: string;
}

export interface ParsedNotebookCell {
  id: string;
  tags?: string[];
  type: 'code' | 'markdown';
  source: string;
  htmlContent?: string;
  outputs?: NotebookCellOutput[];
}

const CONTENT_ROOT = path.resolve(process.cwd(), 'src/content');
const MAX_STREAM_CHARS = 16_000;
const notebookCache = new Map<string, ParsedNotebookCell[]>();

function sanitizeNotebookHtml(html: string): string {
  let prev = '';
  let out = html;
  while (out !== prev) {
    prev = out;
    out = out
      .replace(/<\s*(script|iframe|object|embed|style|link|meta|base|form)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
      .replace(/<\s*(script|iframe|object|embed|style|link|meta|base|form)\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(href|src|action)\s*=\s*(["'])\s*(?:javascript|vbscript|data:text\/html):[^"']*\2/gi, '$1=$2#$2');
  }
  return out;
}

function filterNotebookCells(cells: ParsedNotebookCell[], targetCellId?: string): ParsedNotebookCell[] {
  if (!targetCellId) return cells;
  return cells.filter((c) => c.id === targetCellId || c.tags?.includes(targetCellId));
}

export function parseNotebook(filePath: string, targetCellId?: string): ParsedNotebookCell[] {
  try {
    const resolvedPath = path.isAbsolute(filePath)
      ? path.resolve(filePath)
      : path.resolve(process.cwd(), filePath);

    const rel = path.relative(CONTENT_ROOT, resolvedPath);
    if (rel.startsWith('..') || path.isAbsolute(rel) || path.extname(resolvedPath) !== '.ipynb') {
      console.warn(`Blocked notebook path outside src/content: ${filePath}`);
      return [];
    }

    const cached = notebookCache.get(resolvedPath);
    if (cached) {
      return filterNotebookCells(cached, targetCellId);
    }

    if (!fs.existsSync(resolvedPath)) {
      console.warn(`Notebook file not found at: ${resolvedPath}`);
      return [];
    }

    const raw = fs.readFileSync(resolvedPath, 'utf-8');
    const data = JSON.parse(raw);
    if (!data.cells || !Array.isArray(data.cells)) return [];

    const cells: ParsedNotebookCell[] = [];

    for (const cell of data.cells) {
      const tags = Array.isArray(cell.metadata?.tags) ? cell.metadata.tags : undefined;
      const cellId = cell.id || (tags && tags[0]) || '';

      const sourceLines = Array.isArray(cell.source) ? cell.source.join('') : (cell.source || '');

      if (cell.cell_type === 'markdown') {
        const html = marked.parse(sourceLines) as string;
        cells.push({
          id: cellId,
          tags,
          type: 'markdown',
          source: sourceLines,
          htmlContent: html,
        });
      } else if (cell.cell_type === 'code') {
        const outputs: NotebookCellOutput[] = [];

        if (cell.outputs && Array.isArray(cell.outputs)) {
          for (const out of cell.outputs) {
            if (out.output_type === 'stream') {
              const text = Array.isArray(out.text) ? out.text.join('') : (out.text || '');
              if (text.trim()) {
                const boundedText = text.length > MAX_STREAM_CHARS
                  ? `${text.slice(0, MAX_STREAM_CHARS)}\n... [truncated ${text.length - MAX_STREAM_CHARS} chars]`
                  : text;
                outputs.push({ type: 'stream', content: boundedText });
              }
            } else if (out.output_type === 'display_data' || out.output_type === 'execute_result') {
              if (out.data?.['text/html']) {
                const html = Array.isArray(out.data['text/html'])
                  ? out.data['text/html'].join('')
                  : out.data['text/html'];
                outputs.push({ type: 'html', content: sanitizeNotebookHtml(html) });
              } else if (out.data?.['image/png']) {
                const b64 = Array.isArray(out.data['image/png'])
                  ? out.data['image/png'].join('')
                  : out.data['image/png'];
                const safeAltId = String(cellId).replace(/[^a-zA-Z0-9_-]/g, '');
                const altText = safeAltId
                  ? `Notebook cell ${safeAltId} chart output`
                  : 'Notebook cell chart output';
                outputs.push({
                  type: 'image',
                  content: `<img src="data:image/png;base64,${b64}" alt="${altText}" style="max-width:100%; border-radius: 8px; margin: 0.5rem 0;" />`,
                });
              } else if (out.data?.['text/plain']) {
                const text = Array.isArray(out.data['text/plain'])
                  ? out.data['text/plain'].join('')
                  : out.data['text/plain'];
                // Ignore generic widget model IDs
                if (!text.includes('application/vnd.jupyter.widget-view')) {
                  outputs.push({ type: 'text', content: text });
                }
              }
            }
          }
        }

        cells.push({
          id: cellId,
          tags,
          type: 'code',
          source: sourceLines,
          outputs,
        });
      }
    }

    notebookCache.set(resolvedPath, cells);
    return filterNotebookCells(cells, targetCellId);
  } catch (err) {
    console.error(`Error parsing notebook at ${filePath}:`, err);
    return [];
  }
}
