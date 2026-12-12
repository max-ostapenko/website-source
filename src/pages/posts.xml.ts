import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import type { APIContext } from 'astro';
import { marked } from 'marked';
import { isPublishedPost } from '../lib/contentFilters';

function cleanMdxForRss(raw: string): string {
  return raw
    .replace(/^import\s+.*$/gm, '')
    .replace(/<\/?[A-Z][A-Za-z]*[^>]*>/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function GET(context: APIContext) {
  const posts = await getCollection('posts');
  const publishedPosts = posts
    .filter(isPublishedPost)
    .sort((a, b) => new Date(b.data.date!).getTime() - new Date(a.data.date!).getTime());

  const siteUrl = (context.site?.toString() || 'https://maxostapenko.com').replace(/\/$/, '');
  const newestDate = publishedPosts[0]?.data.date
    ? new Date(publishedPosts[0].data.date).toUTCString()
    : new Date().toUTCString();

  return rss({
    title: 'Max Ostapenko',
    description:
      'Data product leadership, BigQuery architecture, AdTech monetization, and AI agent workflows by Max Ostapenko.',
    site: siteUrl,
    xmlns: {
      atom: 'http://www.w3.org/2005/Atom',
      dc: 'http://purl.org/dc/elements/1.1/',
    },
    items: publishedPosts.map((post) => {
      const slug = post.id.replace(/\/index$/, '');
      const cleanedBody = cleanMdxForRss(post.body || '');
      const htmlContent = marked.parse(cleanedBody || post.data.description || '') as string;

      return {
        title: post.data.title,
        pubDate: new Date(post.data.date!),
        description: post.data.description || '',
        link: `/posts/${slug}/`,
        categories: post.data.categories || [],
        content: htmlContent,
        customData: '<dc:creator>Max Ostapenko</dc:creator>',
      };
    }),
    customData: `<language>en-us</language><lastBuildDate>${newestDate}</lastBuildDate><atom:link href="${siteUrl}/posts.xml" rel="self" type="application/rss+xml" />`,
  });
}
