import type { APIRoute } from 'astro';
import { renderTechRadarMarkdown } from '../../lib/llmsContent';

export const GET: APIRoute = async () => {
  const markdown = await renderTechRadarMarkdown();
  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
