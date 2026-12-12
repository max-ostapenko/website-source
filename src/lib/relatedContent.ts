import { getCollection } from 'astro:content';
import { isPublishedPost } from './contentFilters';

export interface RelatedItem {
  type: 'Article' | 'Project' | 'Learning';
  title: string;
  description?: string;
  href: string;
  categories: string[];
  date?: Date;
}

export interface AdjacentLink {
  title: string;
  href: string;
}

export interface CurrentTarget {
  collection: 'posts' | 'projects' | 'learning';
  id?: string;
  href?: string;
  categories?: string[];
}

function normalizeSlug(id: string): string {
  return id.replace(/\/index$/, '');
}

function toHref(collection: 'posts' | 'projects' | 'learning', id: string): string {
  return `/${collection}/${normalizeSlug(id)}/`;
}

function normalizeCategories(categories: string[] = []): string[] {
  return categories.map((c) => c.trim().toLowerCase()).filter(Boolean);
}

async function loadAllPublishedItems(): Promise<RelatedItem[]> {
  const [posts, projects, learning] = await Promise.all([
    getCollection('posts', isPublishedPost),
    getCollection('projects', (entry) => !entry.data.draft),
    getCollection('learning', (entry) => !entry.data.draft),
  ]);

  const items: RelatedItem[] = [
    ...posts.map((post) => ({
      type: 'Article' as const,
      title: post.data.title,
      description: post.data.description,
      href: toHref('posts', post.id),
      categories: normalizeCategories(post.data.categories),
      date: post.data.date ? new Date(post.data.date) : undefined,
    })),
    ...projects.map((project) => ({
      type: 'Project' as const,
      title: project.data.title,
      description: project.data.description,
      href: toHref('projects', project.id),
      categories: normalizeCategories(project.data.categories),
    })),
    ...learning.map((item) => ({
      type: 'Learning' as const,
      title: item.data.title,
      description: item.data.description,
      href: toHref('learning', item.id),
      categories: normalizeCategories(item.data.categories),
    })),
  ];

  return items;
}

export async function getRelated(current: CurrentTarget, limit = 3): Promise<RelatedItem[]> {
  const allItems = await loadAllPublishedItems();
  const currentHref = current.href || (current.id ? toHref(current.collection, current.id) : '');

  const currentItem = allItems.find((item) => item.href === currentHref);
  const targetCategories = new Set(
    normalizeCategories(current.categories ?? currentItem?.categories ?? []),
  );

  const candidates = allItems.filter((item) => item.href !== currentHref);

  const scored = candidates
    .map((item) => {
      const score = item.categories.reduce(
        (acc, cat) => (targetCategories.has(cat) ? acc + 1 : acc),
        0,
      );
      return { item, score };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const timeA = a.item.date ? a.item.date.getTime() : 0;
      const timeB = b.item.date ? b.item.date.getTime() : 0;
      return timeB - timeA;
    });

  const matched = scored.filter((entry) => entry.score > 0).map((entry) => entry.item);
  if (matched.length >= limit) {
    return matched.slice(0, limit);
  }

  const seen = new Set(matched.map((item) => item.href));
  const fallbackPosts = candidates
    .filter((item) => item.type === 'Article' && !seen.has(item.href))
    .sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));

  for (const post of fallbackPosts) {
    if (matched.length >= limit) break;
    matched.push(post);
    seen.add(post.href);
  }

  if (matched.length < limit) {
    for (const entry of scored) {
      if (matched.length >= limit) break;
      if (!seen.has(entry.item.href)) {
        matched.push(entry.item);
        seen.add(entry.item.href);
      }
    }
  }

  return matched.slice(0, limit);
}

export async function getAdjacentPosts(
  id: string,
): Promise<{ prev?: AdjacentLink; next?: AdjacentLink }> {
  const posts = (await getCollection('posts', isPublishedPost)).sort(
    (a, b) => new Date(b.data.date!).getTime() - new Date(a.data.date!).getTime(),
  );

  const currentHref = toHref('posts', id);
  const index = posts.findIndex((post) => toHref('posts', post.id) === currentHref);
  if (index === -1) return {};

  const newer = index > 0 ? posts[index - 1] : undefined;
  const older = index < posts.length - 1 ? posts[index + 1] : undefined;

  return {
    next: newer ? { title: newer.data.title, href: toHref('posts', newer.id) } : undefined,
    prev: older ? { title: older.data.title, href: toHref('posts', older.id) } : undefined,
  };
}
