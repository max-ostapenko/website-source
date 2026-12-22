import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { isPublishedEntry } from '../../lib/contentFilters';
import { renderEntryMarkdown } from '../../lib/llmsContent';
import { SITE } from '../../lib/structuredData';

export async function getStaticPaths() {
  const items = await getCollection('learning', isPublishedEntry);
  return items.map((item) => {
    const cleanSlug = item.id.replace(/\/index$/, '');
    return {
      params: { slug: cleanSlug },
      props: { item, cleanSlug },
    };
  });
}

export const GET: APIRoute = ({ props }) => {
  const { item, cleanSlug } = props;
  const markdown = renderEntryMarkdown({
    title: item.data.title,
    url: `${SITE}/learning/${cleanSlug}/`,
    description: item.data.description,
    date: item.data.date,
    categories: item.data.categories,
    body: item.body,
  });

  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
