/**
 * Browser-safe data access via Postgres-backed API routes.
 */
import { isPostgresDataBackend } from '@/lib/env-data';
import { getAttribution } from '@/lib/lead-attribution';
import type { NewsPost } from '@/lib/news';

const jsonHeaders = { 'Content-Type': 'application/json' };

export async function insertFormRow(
  table: 'test_drive' | 'get_in_touch' | 'service' | 'request_quote',
  data: Record<string, string | null | undefined>
): Promise<void> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries({ ...getAttribution(), ...data })) {
    if (v !== undefined) {
      clean[k] = v;
    }
  }

  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch('/api/db/forms', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ table, data: clean }),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Failed to save form');
  }
}

export type NewsPostRow = NewsPost;

/** Error from the news API; `suggestion` is set when a URL slug is invalid or taken. */
export class NewsApiError extends Error {
  constructor(message: string, public status: number, public suggestion?: string) {
    super(message);
  }
}

async function newsJson(res: Response, fallback: string): Promise<{ post?: NewsPost }> {
  const j = (await res.json().catch(() => ({}))) as { post?: NewsPost; error?: string; suggestion?: string };
  if (!res.ok) throw new NewsApiError(j.error || fallback, res.status, j.suggestion);
  return j;
}

export async function fetchPublishedNewsPosts(): Promise<NewsPostRow[]> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch('/api/db/news?scope=published');
  const j = (await res.json()) as { posts?: NewsPostRow[]; error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Failed to load news');
  }
  return j.posts || [];
}

export async function fetchNewsPostById(
  id: string,
  options: { requirePublished: boolean }
): Promise<NewsPostRow | null> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const q = options.requirePublished ? '?publishedOnly=true' : '';
  const res = await fetch(`/api/db/news/${id}${q}`);
  const j = (await res.json()) as { post?: NewsPostRow | null; error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Failed to load post');
  }
  return j.post ?? null;
}

export async function fetchAllNewsPostsForAdmin(): Promise<NewsPostRow[]> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch('/api/db/news?scope=all');
  const j = (await res.json()) as { posts?: NewsPostRow[]; error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Failed to load news');
  }
  return j.posts || [];
}

export async function deleteNewsPost(id: string): Promise<void> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch(`/api/db/news/${id}`, { method: 'DELETE' });
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Delete failed');
  }
}

export async function updateNewsPostPublished(
  id: string,
  update: { published: boolean; published_at: string | null }
): Promise<void> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch(`/api/db/news/${id}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(update),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Update failed');
  }
}

export async function resetFeaturedNewsPosts(exceptId: string | null): Promise<void> {
  if (!isPostgresDataBackend()) {
    throw new Error('Unsupported data backend');
  }

  const res = await fetch('/api/db/news/reset-featured', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(exceptId ? { exceptId } : {}),
  });
  const j = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(j.error || 'Failed to update featured state');
  }
}

export async function createNewsPost(
  row: Record<string, string | boolean | null | undefined>
): Promise<NewsPost> {
  const res = await fetch('/api/db/news', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(row),
  });
  return (await newsJson(res, 'Failed to create post')).post as NewsPost;
}

export async function updateNewsPost(
  id: string,
  row: Record<string, string | boolean | null | undefined>
): Promise<NewsPost> {
  const res = await fetch(`/api/db/news/${id}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify(row),
  });
  return (await newsJson(res, 'Failed to update post')).post as NewsPost;
}
