export function isPublishedEntry(
  entry: { data: { draft?: boolean } },
  allowDrafts = import.meta.env.DEV,
): boolean {
  return allowDrafts || !entry.data.draft;
}

export function isPublishedPost(
  post: { data: { draft?: boolean; date?: Date } },
): boolean {
  return !post.data.draft && Boolean(post.data.date);
}
