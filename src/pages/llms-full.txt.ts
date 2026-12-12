import type { APIContext } from 'astro';
import { buildFull } from '../lib/llmsContent';

export async function GET(_context: APIContext) {
  const text = await buildFull();
  return new Response(text, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
    },
  });
}
