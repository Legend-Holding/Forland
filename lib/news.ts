/**
 * News/CMS types and helpers shared by the admin editor (client) and the server.
 */

export interface NewsPost {
  id: string;
  title: string;
  content: string;
  /** 'html' for posts written in the rich text editor, 'text' for legacy plain-text posts */
  content_format?: 'html' | 'text' | null;
  excerpt: string | null;
  image_url: string | null;
  image_alt?: string | null;
  author: string | null;
  featured: boolean;
  published: boolean;
  published_at: string | null;
  created_at: string;
  updated_at?: string | null;
  slug?: string | null;
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  canonical_url?: string | null;
  og_title?: string | null;
  og_description?: string | null;
  og_image?: string | null;
  noindex?: boolean | null;
}

export type NewsStatus = 'draft' | 'scheduled' | 'published';

export function newsStatus(post: Pick<NewsPost, 'published' | 'published_at'>, now = Date.now()): NewsStatus {
  if (!post.published) return 'draft';
  if (post.published_at && Date.parse(post.published_at) > now) return 'scheduled';
  return 'published';
}

/** Public URL path for a post (slug when available, id for posts created before slugs existed). */
export function newsPath(post: Pick<NewsPost, 'id' | 'slug'>): string {
  return `/newsfeed/${encodeURIComponent(post.slug || post.id)}`;
}

export const SLUG_MAX_LENGTH = 80;
export const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function slugify(input: string): string {
  return input
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX_LENGTH)
    .replace(/-+$/g, '');
}

/** Recommended lengths shown in the editor's SEO panel. */
export const SEO_LIMITS = {
  metaTitle: 60,
  metaDescriptionMin: 70,
  metaDescription: 160,
} as const;

export const SITE_NAME_SUFFIX = ' | FORLAND UAE';

// ── UAE (UTC+4, no DST) <-> <input type="datetime-local"> ────────────────────

export function isoToUaeLocalInput(iso: string | null | undefined): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  return new Date(t + 4 * 3600 * 1000).toISOString().slice(0, 16);
}

export function uaeLocalInputToIso(local: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) return null;
  return new Date(`${local}:00+04:00`).toISOString();
}

export function formatUaeDate(iso: string | null | undefined, withTime = false): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Asia/Dubai',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  });
}

/**
 * Whether a post's content is editor HTML. Posts saved before the content_format column
 * existed have no format recorded; detect those by their leading block tag.
 */
export function isHtmlContent(post: Pick<NewsPost, 'content' | 'content_format'>): boolean {
  if (post.content_format === 'html') return true;
  if (post.content_format === 'text') return false;
  return /^\s*<(p|h[2-4]|ul|ol|blockquote|img|hr)[\s>/]/i.test(post.content || '');
}

// ── Legacy plain text -> HTML (used when a legacy post is opened in the editor) ──

export function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function plainTextToHtml(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split(/\n{2,}/)
    .map((para) => para.trim())
    .filter(Boolean)
    .map((para) => `<p>${escapeHtml(para).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

// ── Content checks shown in the editor ───────────────────────────────────────

export interface ContentIssue {
  level: 'error' | 'warning';
  message: string;
}

/** Heading-structure and accessibility checks on editor HTML. Pure string parsing so it runs anywhere. */
export function checkContent(html: string): ContentIssue[] {
  const issues: ContentIssue[] = [];
  const headings = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const words = text ? text.split(' ').length : 0;

  if (headings.includes(1)) {
    issues.push({ level: 'error', message: 'The article title is the page H1. Use H2/H3 inside the content.' });
  }
  if (words > 300 && !headings.includes(2)) {
    issues.push({ level: 'warning', message: 'Long article without H2 subheadings. Add sections to help readers and search engines.' });
  }
  let prev = 1;
  for (const h of headings) {
    if (h > prev + 1) {
      issues.push({ level: 'warning', message: `Heading level skipped (H${prev} → H${h}). Use H${prev + 1} first.` });
      break;
    }
    prev = h;
  }
  const imgs = [...html.matchAll(/<img\b[^>]*>/gi)].map((m) => m[0]);
  const missingAlt = imgs.filter((tag) => !/\balt="[^"]+"/i.test(tag)).length;
  if (missingAlt) {
    issues.push({ level: 'error', message: `${missingAlt} image${missingAlt > 1 ? 's are' : ' is'} missing ALT text.` });
  }
  if (/<a\b[^>]*href="(?:#|javascript:)/i.test(html)) {
    issues.push({ level: 'warning', message: 'A link has an empty or invalid URL.' });
  }
  return issues;
}

export function wordCount(html: string): number {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
  return text ? text.split(' ').length : 0;
}
