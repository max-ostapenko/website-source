import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { isPublishedEntry } from '../../lib/contentFilters';
import { renderEntryMarkdown } from '../../lib/llmsContent';
import { SITE } from '../../lib/structuredData';

export async function getStaticPaths() {
  const posts = await getCollection('posts', isPublishedEntry);
  return posts.map((post) => {
    const cleanSlug = post.id.replace(/\/index$/, '');
    return {
      params: { slug: cleanSlug },
      props: { post, cleanSlug },
    };
  });
}

export const GET: APIRoute = ({ props }) => {
  const { post, cleanSlug } = props;
  const markdown = renderEntryMarkdown({
    title: post.data.title,
    url: `${SITE}/posts/${cleanSlug}/`,
    description: post.data.description,
    date: post.data.date,
    categories: post.data.categories,
    body: post.body,
  });

  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
