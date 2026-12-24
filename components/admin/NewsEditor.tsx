'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import RichTextEditor from '@/components/admin/RichTextEditor';
import MediaLibrary, { type PickedImage } from '@/components/admin/MediaLibrary';
import {
  SEO_LIMITS,
  SITE_NAME_SUFFIX,
  checkContent,
  formatUaeDate,
  isHtmlContent,
  isoToUaeLocalInput,
  newsPath,
  newsStatus,
  plainTextToHtml,
  slugify,
  uaeLocalInputToIso,
  wordCount,
  type ContentIssue,
  type NewsPost,
} from '@/lib/news';
import { NewsApiError, createNewsPost, resetFeaturedNewsPosts, updateNewsPost } from '@/lib/website-data';

const FONT = { fontFamily: 'Effra, Arial, sans-serif' };
const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://forland.ae').replace(/\/$/, '');

type PublishMode = 'draft' | 'publish' | 'schedule';

interface FormState {
  title: string;
  slug: string;
  excerpt: string;
  author: string;
  image_url: string;
  image_alt: string;
  content: string;
  seo_title: string;
  seo_description: string;
  seo_keywords: string;
  canonical_url: string;
  og_title: string;
  og_description: string;
  og_image: string;
  noindex: boolean;
  featured: boolean;
  mode: PublishMode;
  scheduleAt: string;
}

function initialState(post: NewsPost | null): FormState {
  const status = post ? newsStatus(post) : 'draft';
  return {
    title: post?.title || '',
    slug: post?.slug || '',
    excerpt: post?.excerpt || '',
    author: post?.author || '',
    image_url: post?.image_url || '',
    image_alt: post?.image_alt || '',
    content: post ? (isHtmlContent(post) ? post.content : plainTextToHtml(post.content || '')) : '',
    seo_title: post?.seo_title || '',
    seo_description: post?.seo_description || '',
    seo_keywords: post?.seo_keywords || '',
    canonical_url: post?.canonical_url || '',
    og_title: post?.og_title || '',
    og_description: post?.og_description || '',
    og_image: post?.og_image || '',
    noindex: Boolean(post?.noindex),
    featured: Boolean(post?.featured),
    mode: status === 'scheduled' ? 'schedule' : status === 'published' ? 'publish' : 'draft',
    scheduleAt: status === 'scheduled' ? isoToUaeLocalInput(post?.published_at) : '',
  };
}

function Field({
  label,
  hint,
  required,
  children,
  counter,
}: {
  label: string;
  hint?: React.ReactNode;
  required?: boolean;
  children: React.ReactNode;
  counter?: { value: number; max: number; min?: number };
}) {
  const over = counter && counter.value > counter.max;
  const under = counter && counter.min !== undefined && counter.value > 0 && counter.value < counter.min;
  return (
    <label className="flex flex-col gap-1">
      <span className="flex items-baseline justify-between gap-2 text-sm text-gray-800">
        <span>
          {label} {required && <span className="text-red-600">*</span>}
        </span>
        {counter && (
          <span className={`text-xs ${over ? 'text-red-600' : under ? 'text-amber-600' : 'text-gray-400'}`}>
            {counter.value}/{counter.max}
          </span>
        )}
      </span>
      {children}
      {hint && <span className="text-xs text-gray-500">{hint}</span>}
    </label>
  );
}

const inputCls =
  'w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-2 focus:ring-[#DF0011] focus:border-[#DF0011] outline-none';

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  return (
    <details open={defaultOpen} className="border border-gray-200 rounded-lg bg-white">
      <summary className="cursor-pointer select-none px-4 py-3 text-sm font-medium text-gray-900">{title}</summary>
      <div className="px-4 pb-4 flex flex-col gap-4">{children}</div>
    </details>
  );
}

export default function NewsEditor({
  post: initialPost,
  onClose,
  onSaved,
}: {
  post: NewsPost | null;
  onClose: () => void;
  onSaved: (post: NewsPost) => void;
}) {
  const [post, setPost] = useState<NewsPost | null>(initialPost);
  const [form, setForm] = useState<FormState>(() => initialState(initialPost));
  const [slugTouched, setSlugTouched] = useState(Boolean(initialPost?.slug));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string; suggestion?: string } | null>(null);
  const [picker, setPicker] = useState<{ initialAlt?: string; resolve: (img: PickedImage | null) => void } | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const originalSlug = useRef(initialPost?.slug || '');

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
    setDirty(true);
    // A validation error is stale once the form changes; success messages stay until the next save.
    setMessage((m) => (m?.kind === 'error' && !m.suggestion ? null : m));
  };

  // Auto-generate the slug from the title until the editor edits it by hand.
  useEffect(() => {
    if (!slugTouched) setForm((f) => ({ ...f, slug: slugify(f.title) }));
  }, [form.title, slugTouched]);

  // Warn before leaving the page with unsaved changes.
  useEffect(() => {
    if (!dirty) return;
    const handler = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [dirty]);

  const pickImage = (initialAlt?: string) =>
    new Promise<PickedImage | null>((resolve) => setPicker({ initialAlt, resolve }));

  const closePicker = (img: PickedImage | null) => {
    picker?.resolve(img);
    setPicker(null);
  };

  const issues: ContentIssue[] = useMemo(() => {
    const list = checkContent(form.content);
    if (form.image_url && !form.image_alt.trim()) list.unshift({ level: 'error', message: 'Featured image is missing ALT text.' });
    const desc = form.seo_description.trim();
    if (!desc) list.push({ level: 'warning', message: 'No meta description. Search engines will pick a random snippet.' });
    else if (desc.length > SEO_LIMITS.metaDescription) list.push({ level: 'warning', message: `Meta description is longer than ${SEO_LIMITS.metaDescription} characters and will be cut off.` });
    const metaTitle = (form.seo_title || form.title) + SITE_NAME_SUFFIX;
    if (metaTitle.length > SEO_LIMITS.metaTitle + SITE_NAME_SUFFIX.length) list.push({ level: 'warning', message: 'Meta title is long and may be cut off in search results.' });
    if (post && newsStatus(post) === 'published' && originalSlug.current && form.slug !== originalSlug.current) {
      list.push({ level: 'warning', message: 'You changed the URL of a published article. Existing links to the old URL will stop working.' });
    }
    return list;
  }, [form, post]);

  const words = wordCount(form.content);
  const status = post ? newsStatus(post) : 'draft';
  const livePath = post ? newsPath({ id: post.id, slug: form.slug || post.slug }) : `/newsfeed/${form.slug || 'your-article'}`;
  const metaTitlePreview = `${form.seo_title || form.title || 'Article title'}${SITE_NAME_SUFFIX}`;
  const metaDescPreview = form.seo_description || form.excerpt || 'Add a meta description to control how this article appears in Google.';

  const validateForPublish = (): string | null => {
    if (!form.title.trim()) return 'Title is required';
    if (words === 0) return 'Content is empty';
    if (!form.image_url) return 'A featured image is required to publish';
    if (!form.image_alt.trim()) return 'Featured image ALT text is required';
    if (!form.seo_description.trim()) return 'Meta description is required to publish';
    const blocking = issues.find((i) => i.level === 'error');
    if (blocking) return blocking.message;
    return null;
  };

  const save = async (mode: PublishMode) => {
    setMessage(null);
    if (!form.title.trim()) {
      setMessage({ kind: 'error', text: 'Title is required' });
      return;
    }

    let published = false;
    let published_at: string | null = null;
    if (mode === 'publish') {
      const err = validateForPublish();
      if (err) return setMessage({ kind: 'error', text: err });
      published = true;
      const wasLive = post && newsStatus(post) === 'published' && post.published_at;
      published_at = wasLive ? post!.published_at : new Date().toISOString();
    } else if (mode === 'schedule') {
      const err = validateForPublish();
      if (err) return setMessage({ kind: 'error', text: err });
      const iso = uaeLocalInputToIso(form.scheduleAt);
      if (!iso) return setMessage({ kind: 'error', text: 'Pick a date and time to schedule' });
      if (Date.parse(iso) <= Date.now() + 60_000) return setMessage({ kind: 'error', text: 'Schedule time must be in the future' });
      published = true;
      published_at = iso;
    }

    const payload = {
      title: form.title,
      slug: form.slug || undefined,
      excerpt: form.excerpt || null,
      author: form.author || null,
      image_url: form.image_url || null,
      image_alt: form.image_alt || null,
      content: form.content,
      content_format: 'html',
      seo_title: form.seo_title || null,
      seo_description: form.seo_description || null,
      seo_keywords: form.seo_keywords || null,
      canonical_url: form.canonical_url || null,
      og_title: form.og_title || null,
      og_description: form.og_description || null,
      og_image: form.og_image || null,
      noindex: form.noindex,
      featured: form.featured,
      published,
      published_at,
    };

    setSaving(true);
    try {
      const saved = post ? await updateNewsPost(post.id, payload) : await createNewsPost(payload);
      if (form.featured) await resetFeaturedNewsPosts(saved.id);
      setPost(saved);
      originalSlug.current = saved.slug || '';
      setForm((f) => ({ ...f, slug: saved.slug || f.slug, mode }));
      setSlugTouched(true);
      setDirty(false);
      const savedStatus = newsStatus(saved);
      setMessage({
        kind: 'ok',
        text:
          savedStatus === 'published'
            ? 'Published. The article is live and included in the sitemap.'
            : savedStatus === 'scheduled'
              ? `Scheduled for ${formatUaeDate(saved.published_at, true)} (UAE time).`
              : 'Draft saved. It is not visible on the website.',
      });
      onSaved(saved);
    } catch (e) {
      if (e instanceof NewsApiError && e.suggestion) {
        setMessage({ kind: 'error', text: e.message, suggestion: e.suggestion });
      } else {
        setMessage({ kind: 'error', text: e instanceof Error ? e.message : 'Save failed' });
      }
    } finally {
      setSaving(false);
    }
  };

  const requestClose = () => {
    if (dirty && !confirm('You have unsaved changes. Close without saving?')) return;
    onClose();
  };

  const primaryLabel =
    form.mode === 'schedule'
      ? 'Schedule'
      : form.mode === 'publish'
        ? status === 'published'
          ? 'Update'
          : 'Publish now'
        : 'Save draft';

  return (
    <div className="fixed inset-0 z-50 bg-gray-100 overflow-y-auto" style={FONT} role="dialog" aria-modal="true">
      {/* Top bar */}
      <div className="sticky top-0 z-30 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center gap-3">
          <button type="button" onClick={requestClose} className="text-gray-600 hover:text-gray-900 text-sm">
            ← Back to posts
          </button>
          <span className="text-sm text-gray-400">|</span>
          <span className="text-sm text-gray-700 truncate max-w-[40vw]">{form.title || 'New article'}</span>
          <span
            className={`text-xs px-2 py-0.5 rounded-full ${
              status === 'published' ? 'bg-green-100 text-green-800' : status === 'scheduled' ? 'bg-blue-100 text-blue-800' : 'bg-gray-100 text-gray-700'
            }`}
          >
            {status === 'published' ? 'Published' : status === 'scheduled' ? 'Scheduled' : 'Draft'}
          </span>
          {dirty && <span className="text-xs text-amber-600">Unsaved changes</span>}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setPreviewOpen(true)} className="px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50">
              Preview
            </button>
            {post && (
              <a href={`/admin/preview/${post.id}`} target="_blank" rel="noopener" className="px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50" title="Full-page preview of the last saved version">
                Preview saved ↗
              </a>
            )}
            {post && status === 'published' && (
              <a href={newsPath(post)} target="_blank" rel="noopener" className="px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50">
                View live ↗
              </a>
            )}
            {form.mode !== 'draft' && status !== 'published' && (
              <button type="button" disabled={saving} onClick={() => save('draft')} className="px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50">
                Save draft
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => save(form.mode)}
              className="px-4 py-2 text-sm rounded-lg text-white disabled:opacity-50"
              style={{ background: form.mode === 'draft' ? '#111827' : '#DF0011' }}
            >
              {saving ? 'Saving…' : primaryLabel}
            </button>
          </div>
        </div>
        {message && (
          <div className={`px-4 py-2 text-sm ${message.kind === 'ok' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}>
            <div className="max-w-7xl mx-auto flex flex-wrap items-center gap-3">
              <span>{message.text}</span>
              {message.suggestion && (
                <button
                  type="button"
                  className="underline"
                  onClick={() => {
                    set('slug', message.suggestion!);
                    setSlugTouched(true);
                    setMessage(null);
                  }}
                >
                  Use “{message.suggestion}” instead
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-6">
        {/* Main column */}
        <div className="flex flex-col gap-4 min-w-0">
          <input
            value={form.title}
            onChange={(e) => set('title', e.target.value)}
            placeholder="Article title (H1)"
            maxLength={300}
            className="w-full px-4 py-3 text-2xl bg-white border border-gray-300 rounded-lg text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
            aria-label="Article title"
          />

          <div className="flex flex-wrap items-center gap-1 text-sm text-gray-600">
            <span className="text-gray-400">{SITE_URL.replace(/^https?:\/\//, '')}/newsfeed/</span>
            <input
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                set('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-').replace(/-{2,}/g, '-'));
              }}
              onBlur={() => set('slug', slugify(form.slug) || slugify(form.title))}
              className="flex-1 min-w-[200px] px-2 py-1 border border-gray-300 rounded bg-white text-gray-900 focus:ring-2 focus:ring-[#DF0011] outline-none"
              aria-label="URL slug"
            />
            {slugTouched && (
              <button type="button" className="text-xs underline" onClick={() => { setSlugTouched(false); setDirty(true); }}>
                Reset from title
              </button>
            )}
          </div>

          <RichTextEditor
            initialHtml={form.content}
            onChange={(html) => set('content', html)}
            onRequestImage={() => pickImage()}
          />
          <div className="text-xs text-gray-500">{words} words</div>

          <Field label="Excerpt" hint="Short summary shown on the newsfeed cards.">
            <textarea value={form.excerpt} onChange={(e) => set('excerpt', e.target.value)} rows={3} maxLength={1000} className={inputCls} />
          </Field>
        </div>

        {/* Sidebar */}
        <div className="flex flex-col gap-4">
          <Section title="Publishing">
            <div className="flex flex-col gap-2 text-sm">
              {(
                [
                  ['draft', 'Draft', 'Not visible on the website'],
                  ['publish', status === 'published' ? 'Published' : 'Publish now', 'Live immediately'],
                  ['schedule', 'Schedule', 'Goes live automatically at a set time'],
                ] as const
              ).map(([value, label, hint]) => (
                <label key={value} className="flex items-start gap-2">
                  <input type="radio" name="mode" checked={form.mode === value} onChange={() => set('mode', value)} className="mt-1" />
                  <span>
                    {label}
                    <span className="block text-xs text-gray-500">{hint}</span>
                  </span>
                </label>
              ))}
              {form.mode === 'schedule' && (
                <Field label="Publish at (UAE time)">
                  <input type="datetime-local" value={form.scheduleAt} onChange={(e) => set('scheduleAt', e.target.value)} className={inputCls} />
                </Field>
              )}
              {status === 'published' && post?.published_at && (
                <p className="text-xs text-gray-500">Published {formatUaeDate(post.published_at, true)}. Choose Draft and save to unpublish.</p>
              )}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.featured} onChange={(e) => set('featured', e.target.checked)} />
              Featured on the newsfeed (replaces the current featured post)
            </label>
            <Field label="Author">
              <input value={form.author} onChange={(e) => set('author', e.target.value)} maxLength={200} className={inputCls} />
            </Field>
          </Section>

          <Section title="Featured image">
            {form.image_url ? (
              <div className="flex flex-col gap-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={form.image_url} alt={form.image_alt} className="w-full rounded-lg border border-gray-200" />
                <div className="flex gap-2 text-xs">
                  <button
                    type="button"
                    className="underline"
                    onClick={async () => {
                      const img = await pickImage(form.image_alt);
                      if (img) {
                        set('image_url', img.url);
                        set('image_alt', img.alt);
                      }
                    }}
                  >
                    Replace
                  </button>
                  <button type="button" className="underline text-red-600" onClick={() => { set('image_url', ''); set('image_alt', ''); }}>
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={async () => {
                  const img = await pickImage();
                  if (img) {
                    set('image_url', img.url);
                    set('image_alt', img.alt);
                  }
                }}
                className="w-full py-8 border-2 border-dashed border-gray-300 rounded-lg text-sm text-gray-600 hover:border-gray-400"
              >
                Choose or upload an image
              </button>
            )}
            <Field label="ALT text" required={Boolean(form.image_url)} hint="Describe what the image shows, for screen readers and image search.">
              <input value={form.image_alt} onChange={(e) => set('image_alt', e.target.value)} maxLength={300} className={inputCls} />
            </Field>
          </Section>

          <Section title="SEO">
            <div className="rounded-lg border border-gray-200 p-3 bg-white">
              <div className="text-xs text-gray-500 mb-1">Google preview</div>
              <div className="text-xs text-gray-600 truncate">{SITE_URL.replace(/^https?:\/\//, '')} › newsfeed › {form.slug || '…'}</div>
              <div className="text-[#1a0dab] text-lg leading-snug truncate">{metaTitlePreview}</div>
              <div className="text-sm text-gray-700 line-clamp-2">{metaDescPreview}</div>
            </div>
            <Field label="Meta title" hint="Defaults to the article title. “| FORLAND UAE” is added automatically." counter={{ value: form.seo_title.length, max: SEO_LIMITS.metaTitle }}>
              <input value={form.seo_title} onChange={(e) => set('seo_title', e.target.value)} placeholder={form.title} maxLength={200} className={inputCls} />
            </Field>
            <Field label="Meta description" required counter={{ value: form.seo_description.length, max: SEO_LIMITS.metaDescription, min: SEO_LIMITS.metaDescriptionMin }}>
              <textarea value={form.seo_description} onChange={(e) => set('seo_description', e.target.value)} rows={3} maxLength={500} className={inputCls} />
            </Field>
            <Field label="Keywords" hint="Comma separated.">
              <input value={form.seo_keywords} onChange={(e) => set('seo_keywords', e.target.value)} maxLength={1000} className={inputCls} />
            </Field>
            <Field label="Canonical URL" hint="Leave empty to use this article's own URL. Only set it if the article was first published elsewhere.">
              <input value={form.canonical_url} onChange={(e) => set('canonical_url', e.target.value)} placeholder={`${SITE_URL}${livePath}`} className={inputCls} />
            </Field>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.noindex} onChange={(e) => set('noindex', e.target.checked)} />
              Hide from search engines (noindex, removed from sitemap)
            </label>
          </Section>

          <Section title="Social sharing (Open Graph)" defaultOpen={false}>
            <div className="rounded-lg border border-gray-200 overflow-hidden bg-white">
              {form.og_image || form.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.og_image || form.image_url} alt="" className="w-full aspect-[1.91/1] object-cover" />
              ) : (
                <div className="w-full aspect-[1.91/1] bg-gray-100 flex items-center justify-center text-xs text-gray-400">No image</div>
              )}
              <div className="p-2">
                <div className="text-[11px] uppercase text-gray-500">{SITE_URL.replace(/^https?:\/\//, '')}</div>
                <div className="text-sm font-semibold text-gray-900 line-clamp-2">{form.og_title || form.seo_title || form.title || 'Article title'}</div>
                <div className="text-xs text-gray-600 line-clamp-2">{form.og_description || metaDescPreview}</div>
              </div>
            </div>
            <Field label="Social title" hint="Defaults to the meta title.">
              <input value={form.og_title} onChange={(e) => set('og_title', e.target.value)} maxLength={200} className={inputCls} />
            </Field>
            <Field label="Social description" hint="Defaults to the meta description.">
              <textarea value={form.og_description} onChange={(e) => set('og_description', e.target.value)} rows={2} maxLength={500} className={inputCls} />
            </Field>
            <Field label="Social image" hint="Defaults to the featured image. Best size 1200×630.">
              <div className="flex gap-2">
                <input value={form.og_image} onChange={(e) => set('og_image', e.target.value)} placeholder="https://…" className={inputCls} />
                <button
                  type="button"
                  className="px-2 text-xs border border-gray-300 rounded-lg whitespace-nowrap"
                  onClick={async () => {
                    const img = await pickImage();
                    if (img) set('og_image', img.url);
                  }}
                >
                  Library
                </button>
              </div>
            </Field>
          </Section>

          <Section title={`Content checks${issues.length ? ` (${issues.length})` : ''}`}>
            {issues.length === 0 ? (
              <p className="text-sm text-green-700">✓ Heading structure, ALT text and SEO fields look good.</p>
            ) : (
              <ul className="flex flex-col gap-2 text-sm">
                {issues.map((i) => (
                  <li key={i.message} className={i.level === 'error' ? 'text-red-700' : 'text-amber-700'}>
                    {i.level === 'error' ? '✕' : '!'} {i.message}
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </div>

      {picker && <MediaLibrary mode="pick" initialAlt={picker.initialAlt} onPick={(img) => closePicker(img)} onClose={() => closePicker(null)} />}

      {previewOpen && (
        <div className="fixed inset-0 z-[70] bg-black/60 flex items-start justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true">
          <div className="bg-white rounded-lg w-full max-w-4xl my-8 shadow-xl">
            <div className="sticky top-0 bg-amber-100 text-amber-900 text-sm px-4 py-2 rounded-t-lg flex justify-between">
              <span>
                <strong>Preview</strong> of unsaved changes
              </span>
              <button type="button" onClick={() => setPreviewOpen(false)} className="underline">
                Close preview
              </button>
            </div>
            <article className="px-6 sm:px-10 py-10">
              <h1 className="text-3xl lg:text-5xl mb-6" style={{ ...FONT, fontWeight: 400, lineHeight: '120%' }}>
                {form.title || 'Untitled'}
              </h1>
              <div className="mb-8 pb-6 border-b border-gray-200 text-sm text-gray-500">
                {formatUaeDate(form.mode === 'schedule' ? uaeLocalInputToIso(form.scheduleAt) : post?.published_at || new Date().toISOString())}
                {form.author && ` • By ${form.author}`}
              </div>
              {form.image_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={form.image_url} alt={form.image_alt} className="w-full h-[400px] object-cover rounded-lg mb-8" />
              )}
              <div className="article-body" style={FONT} dangerouslySetInnerHTML={{ __html: form.content }} />
            </article>
          </div>
        </div>
      )}
    </div>
  );
}
