import type { APIContext } from 'astro';
import { buildIndex } from '../lib/llmsContent';

export async function GET(_context: APIContext) {
  const text = await buildIndex();
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}
