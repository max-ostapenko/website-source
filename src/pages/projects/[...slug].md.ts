import type { APIRoute } from 'astro';
import { getCollection } from 'astro:content';
import { isPublishedEntry } from '../../lib/contentFilters';
import { renderEntryMarkdown } from '../../lib/llmsContent';
import { SITE } from '../../lib/structuredData';

export async function getStaticPaths() {
  const projects = await getCollection('projects', isPublishedEntry);
  return projects.map((project) => {
    const cleanSlug = project.id.replace(/\/index$/, '');
    return {
      params: { slug: cleanSlug },
      props: { project, cleanSlug },
    };
  });
}

export const GET: APIRoute = ({ props }) => {
  const { project, cleanSlug } = props;
  const markdown = renderEntryMarkdown({
    title: project.data.title,
    url: `${SITE}/projects/${cleanSlug}/`,
    description: project.data.description,
    date: project.data.date,
    categories: project.data.categories,
    body: project.body,
  });

  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
    },
  });
};
