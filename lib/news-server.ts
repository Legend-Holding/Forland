import 'server-only';
import sanitizeHtml from 'sanitize-html';
import { getPostgresPool } from '@/lib/postgres-pool';
import { getTableColumns } from '@/lib/db/table-columns';
import { SLUG_RE, slugify, type NewsPost } from '@/lib/news';
import { siteConfig } from '@/lib/seo';

/** A post is publicly visible once published and its publish time has passed (scheduled publishing). */
export const PUBLIC_POST_SQL = `published = true AND (published_at IS NULL OR published_at <= now())`;

async function newsColumns(): Promise<Set<string>> {
  try {
    return await getTableColumns('news_posts');
  } catch {
    return new Set();
  }
}

// ── Public reads ──────────────────────────────────────────────────────────────

export async function getPublishedPosts(): Promise<NewsPost[]> {
  const { rows } = await getPostgresPool().query<NewsPost>(
    `SELECT * FROM news_posts WHERE ${PUBLIC_POST_SQL}
     ORDER BY featured DESC NULLS LAST, published_at DESC NULLS LAST, created_at DESC`
  );
  return rows;
}

/**
 * Resolve a /newsfeed/[slug] param. Accepts a slug, or a legacy id (old URLs);
 * when a legacy id matches a post that has a slug, `redirectTo` is the canonical path.
 */
export async function getPublicPost(
  param: string
): Promise<{ post: NewsPost | null; redirectToSlug?: string }> {
  const pool = getPostgresPool();
  const cols = await newsColumns();

  if (cols.has('slug')) {
    const bySlug = await pool.query<NewsPost>(
      `SELECT * FROM news_posts WHERE slug = $1 AND ${PUBLIC_POST_SQL} LIMIT 1`,
      [param]
    );
    if (bySlug.rows[0]) return { post: bySlug.rows[0] };
  }

  const byId = await pool.query<NewsPost>(
    `SELECT * FROM news_posts WHERE id::text = $1 AND ${PUBLIC_POST_SQL} LIMIT 1`,
    [param]
  );
  const post = byId.rows[0] ?? null;
  if (post?.slug && post.slug !== param) return { post, redirectToSlug: post.slug };
  return { post };
}

export async function getPostForAdmin(id: string): Promise<NewsPost | null> {
  const { rows } = await getPostgresPool().query<NewsPost>(
    `SELECT * FROM news_posts WHERE id::text = $1 LIMIT 1`,
    [id]
  );
  return rows[0] ?? null;
}

// ── HTML sanitising ───────────────────────────────────────────────────────────

const SITE_HOSTS = new Set(
  [new URL(siteConfig.url).hostname, 'forland.ae', 'www.forland.ae'].map((h) => h.toLowerCase())
);

function isExternalHref(href: string): boolean {
  if (!/^https?:\/\//i.test(href)) return false; // relative, mailto:, tel:
  try {
    return !SITE_HOSTS.has(new URL(href).hostname.toLowerCase());
  } catch {
    return true;
  }
}

const KEEP_REL = new Set(['nofollow', 'sponsored', 'ugc']);

/**
 * Allow only the formatting the editor produces. Runs on save and again on render,
 * so content edited directly in the database is also safe.
 */
export function sanitizeArticleHtml(html: string): string {
  return sanitizeHtml(html, {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'b', 'em', 'i', 'u', 's', 'a', 'ul', 'ol', 'li', 'blockquote', 'hr', 'img', 'code', 'pre'],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'title'],
      img: ['src', 'alt', 'title', 'width', 'height', 'loading'],
    },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https', 'http'] },
    allowProtocolRelative: false,
    transformTags: {
      // The page title is the only H1; demote any pasted H1 to H2.
      h1: 'h2',
      h5: 'h4',
      h6: 'h4',
      a: (tagName, attribs) => {
        const href = (attribs.href || '').trim();
        const out: Record<string, string> = { href };
        if (attribs.title) out.title = attribs.title;
        if (isExternalHref(href)) {
          const kept = (attribs.rel || '').split(/\s+/).filter((r) => KEEP_REL.has(r.toLowerCase()));
          out.target = '_blank';
          out.rel = ['noopener', 'noreferrer', ...kept].join(' ');
        }
        return { tagName, attribs: out };
      },
      img: (tagName, attribs) => ({ tagName, attribs: { ...attribs, loading: 'lazy' } }),
    },
    exclusiveFilter: (frame) => frame.tag === 'a' && !frame.attribs.href,
  });
}

// ── Writes ────────────────────────────────────────────────────────────────────

const WRITABLE = [
  'title',
  'content',
  'content_format',
  'excerpt',
  'image_url',
  'image_alt',
  'author',
  'featured',
  'published',
  'published_at',
  'slug',
  'seo_title',
  'seo_description',
  'seo_keywords',
  'canonical_url',
  'og_title',
  'og_description',
  'og_image',
  'noindex',
] as const;

const TEXT_LIMITS: Record<string, number> = {
  title: 300,
  excerpt: 1000,
  author: 200,
  image_alt: 300,
  seo_title: 200,
  seo_description: 500,
  seo_keywords: 1000,
  og_title: 200,
  og_description: 500,
};

export class NewsValidationError extends Error {
  constructor(message: string, public status = 400, public extra: Record<string, unknown> = {}) {
    super(message);
  }
}

function optionalUrl(v: unknown, field: string, { allowRelative = false } = {}): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  if (!s) return null;
  if (allowRelative && s.startsWith('/') && !s.startsWith('//')) return s;
  try {
    const u = new URL(s);
    if (u.protocol === 'https:' || u.protocol === 'http:') return u.toString();
  } catch {
    // fall through
  }
  throw new NewsValidationError(`${field} must be a full URL starting with https://`);
}

async function uniqueSlug(base: string, excludeId: string | null): Promise<string> {
  const pool = getPostgresPool();
  const { rows } = await pool.query<{ slug: string }>(
    `SELECT slug FROM news_posts WHERE (slug = $1 OR slug LIKE $1 || '-%') AND ($2::text IS NULL OR id::text <> $2)`,
    [base, excludeId]
  );
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  for (let i = 2; i < 1000; i++) {
    const candidate = `${base}-${i}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

/**
 * Validate and normalise a create/update payload into DB columns.
 * Only columns that exist in news_posts are returned, so this works before and after the migration.
 */
export async function prepareNewsWrite(
  body: Record<string, unknown>,
  opts: { id: string | null; existing?: NewsPost | null }
): Promise<Record<string, unknown>> {
  const cols = await newsColumns();
  const has = (c: string) => cols.size === 0 || cols.has(c);
  const row: Record<string, unknown> = {};

  for (const k of WRITABLE) {
    if (!(k in body) || body[k] === undefined) continue;
    const v = body[k];
    if (k === 'featured' || k === 'published' || k === 'noindex') {
      row[k] = Boolean(v);
    } else if (typeof v === 'string') {
      const trimmed = k === 'content' ? v : v.trim();
      row[k] = TEXT_LIMITS[k] ? trimmed.slice(0, TEXT_LIMITS[k]) : trimmed;
    } else if (v === null) {
      row[k] = null;
    }
  }

  const isCreate = opts.id === null;
  const title = (row.title as string | undefined) ?? opts.existing?.title ?? '';
  if (isCreate && !title) throw new NewsValidationError('Title is required');
  if ('title' in row && !row.title) throw new NewsValidationError('Title cannot be empty');

  if ('content_format' in row && row.content_format !== 'html' && row.content_format !== 'text') {
    row.content_format = 'html';
  }
  if (typeof row.content === 'string') {
    const format = (row.content_format as string | undefined) ?? opts.existing?.content_format ?? 'text';
    if (format === 'html') row.content = sanitizeArticleHtml(row.content);
  }
  if (isCreate && !row.content) row.content = '';

  if ('published_at' in row && row.published_at !== null) {
    const t = Date.parse(String(row.published_at));
    if (Number.isNaN(t)) throw new NewsValidationError('Invalid publish date');
    row.published_at = new Date(t).toISOString();
  }

  if ('canonical_url' in row) row.canonical_url = optionalUrl(row.canonical_url, 'Canonical URL');
  if ('og_image' in row) row.og_image = optionalUrl(row.og_image, 'Social image URL');
  if ('image_url' in row) row.image_url = optionalUrl(row.image_url, 'Featured image URL', { allowRelative: true });

  if (has('slug')) {
    const requested = typeof row.slug === 'string' ? row.slug : undefined;
    if (requested !== undefined || isCreate || !opts.existing?.slug) {
      const base = slugify(requested || title) || 'post';
      if (requested && !SLUG_RE.test(requested)) {
        throw new NewsValidationError(
          'URL slug may only contain lowercase letters, numbers and hyphens',
          400,
          { suggestion: base }
        );
      }
      const unique = await uniqueSlug(base, opts.id);
      if (requested && unique !== requested) {
        throw new NewsValidationError(`The URL slug "${requested}" is already used by another post`, 409, {
          suggestion: unique,
        });
      }
      row.slug = unique;
    }
  } else {
    delete row.slug;
  }

  if (has('updated_at')) row.updated_at = new Date().toISOString();

  for (const k of Object.keys(row)) if (cols.size > 0 && !cols.has(k)) delete row[k];
  return row;
}
