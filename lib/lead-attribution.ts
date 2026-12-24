/**
 * Browser-side lead attribution. Records how a visitor arrived (UTM tags, ad click ids,
 * external referrer, landing page) and attaches it to every form submission.
 *
 * A visit that carries campaign data or comes from another site replaces the stored touch
 * ("last non-direct touch"); plain internal navigation never overwrites it.
 * Stored in localStorage for 30 days.
 */
import type { Attribution } from '@/lib/leads';

const STORAGE_KEY = 'forland_attribution';
const TTL_MS = 30 * 24 * 60 * 60 * 1000;
const URL_PARAMS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'fbclid'] as const;

type Stored = { at: number; data: Attribution };

function read(): Stored | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Stored;
    if (!parsed?.at || Date.now() - parsed.at > TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function write(data: Attribution) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ at: Date.now(), data }));
  } catch {
    // Storage disabled (private mode etc.): attribution is best-effort.
  }
}

export function captureAttribution() {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);

  const data: Attribution = {};
  for (const p of URL_PARAMS) {
    const v = url.searchParams.get(p);
    if (v) data[p] = v.slice(0, 255);
  }
  // Existing QR links use ?src=qr
  if (url.searchParams.get('src') === 'qr' && !data.utm_source) {
    data.utm_source = 'qr';
    data.utm_medium = 'qr';
  }

  let externalReferrer = '';
  try {
    if (document.referrer && new URL(document.referrer).hostname !== url.hostname) {
      externalReferrer = document.referrer.slice(0, 500);
    }
  } catch {
    // ignore malformed referrer
  }

  const existing = read();
  const isNewTouch = Object.keys(data).length > 0 || externalReferrer !== '';
  if (existing && !isNewTouch) return;

  if (externalReferrer) data.referrer = externalReferrer;
  data.landing_page = (url.pathname + url.search).slice(0, 500);
  write(data);
}

/** Attribution fields to send with a form submission. */
export function getAttribution(): Attribution {
  if (typeof window === 'undefined') return {};
  const stored = read()?.data ?? {};
  return { ...stored, form_page: window.location.pathname.slice(0, 500) };
}
