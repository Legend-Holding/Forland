/**
 * Lead types, source attribution and filtering, shared by the admin dashboard (client)
 * and the lead export endpoint (server) so both apply identical filters.
 */

export const LEAD_TYPES = ['get_in_touch', 'request_quote', 'test_drive', 'service'] as const;
export type LeadType = (typeof LEAD_TYPES)[number];

export const LEAD_TYPE_LABELS: Record<LeadType, string> = {
  get_in_touch: 'Get In Touch',
  request_quote: 'Request Quote',
  test_drive: 'Test Drive',
  service: 'Service',
};

export function isLeadType(v: unknown): v is LeadType {
  return typeof v === 'string' && (LEAD_TYPES as readonly string[]).includes(v);
}

/** Attribution fields captured in the browser and stored on every lead table. */
export const ATTRIBUTION_FIELDS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'fbclid',
  'referrer',
  'landing_page',
  'form_page',
] as const;
export type AttributionField = (typeof ATTRIBUTION_FIELDS)[number];
export type Attribution = Partial<Record<AttributionField, string>>;

export const LEAD_SOURCES = [
  'qr',
  'paid_search',
  'paid_social',
  'organic_search',
  'organic_social',
  'email',
  'referral',
  'campaign',
  'direct',
  'unknown',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const LEAD_SOURCE_LABELS: Record<LeadSource, string> = {
  qr: 'QR code',
  paid_search: 'Paid search',
  paid_social: 'Paid social',
  organic_search: 'Organic search',
  organic_social: 'Organic social',
  email: 'Email',
  referral: 'Referral',
  campaign: 'Other campaign',
  direct: 'Direct',
  unknown: 'Unknown (before tracking)',
};

export function isLeadSource(v: unknown): v is LeadSource {
  return typeof v === 'string' && (LEAD_SOURCES as readonly string[]).includes(v);
}

const SEARCH_ENGINES = /(^|\.)(google|bing|yahoo|duckduckgo|yandex|baidu|ecosia)\./i;
const SOCIAL_SITES =
  /(^|\.)(facebook|fb|instagram|linkedin|lnkd|t|twitter|x|tiktok|youtube|snapchat|pinterest|whatsapp|wa)\.(com|me|co|in)$/i;

function hostOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return null;
  }
}

/** Classify a lead's acquisition channel from its stored attribution fields. */
export function deriveLeadSource(row: Record<string, unknown>): LeadSource {
  const s = (k: string) => (typeof row[k] === 'string' ? (row[k] as string).trim().toLowerCase() : '');

  if (s('source') === 'qr' || s('utm_source') === 'qr' || s('utm_medium') === 'qr') return 'qr';

  const medium = s('utm_medium');
  if (s('gclid') || ['cpc', 'ppc', 'paid_search', 'paidsearch', 'sem'].includes(medium)) return 'paid_search';
  if (s('fbclid') && !medium) return 'organic_social'; // fbclid is added to organic Facebook/Instagram links too
  if (['paid_social', 'paidsocial', 'social_paid', 'cpm'].includes(medium)) return 'paid_social';
  if (medium === 'email' || medium === 'newsletter') return 'email';
  if (['social', 'organic_social', 'social-organic'].includes(medium)) return 'organic_social';
  if (s('utm_source') || s('utm_campaign')) return 'campaign';

  const ref = hostOf(s('referrer'));
  if (ref) {
    if (SEARCH_ENGINES.test(ref)) return 'organic_search';
    if (SOCIAL_SITES.test(ref)) return 'organic_social';
    return 'referral';
  }

  // Leads saved before attribution tracking existed have no landing_page.
  return s('landing_page') ? 'direct' : 'unknown';
}

export interface LeadRecord {
  key: string;
  type: LeadType;
  name: string;
  email: string;
  phone: string;
  created_at: string;
  source: LeadSource;
  raw: Record<string, unknown>;
}

export function normalizeLeadRow(type: LeadType, row: Record<string, unknown>): LeadRecord {
  const str = (k: string) => (row[k] == null ? '' : String(row[k]));
  const name =
    type === 'request_quote' && str('full_name')
      ? str('full_name')
      : `${str('first_name')} ${str('last_name')}`.trim();
  return {
    key: `${type}-${str('id')}`,
    type,
    name,
    email: str('email'),
    phone: str('phone'),
    created_at: str('created_at'),
    source: isLeadSource(row.lead_source) ? row.lead_source : deriveLeadSource(row),
    raw: row,
  };
}

export interface LeadFilters {
  /** YYYY-MM-DD, inclusive, UAE time */
  from?: string;
  /** YYYY-MM-DD, inclusive, UAE time */
  to?: string;
  type?: LeadType | 'all';
  source?: LeadSource | 'all';
  q?: string;
}

const UAE_OFFSET = '+04:00';
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function filterLeads(leads: LeadRecord[], f: LeadFilters): LeadRecord[] {
  const fromMs = f.from && DATE_RE.test(f.from) ? Date.parse(`${f.from}T00:00:00${UAE_OFFSET}`) : null;
  const toMs = f.to && DATE_RE.test(f.to) ? Date.parse(`${f.to}T23:59:59.999${UAE_OFFSET}`) : null;
  const q = (f.q || '').trim().toLowerCase();

  return leads.filter((l) => {
    if (f.type && f.type !== 'all' && l.type !== f.type) return false;
    if (f.source && f.source !== 'all' && l.source !== f.source) return false;
    const t = Date.parse(l.created_at);
    if (fromMs !== null && !(t >= fromMs)) return false;
    if (toMs !== null && !(t <= toMs)) return false;
    if (q && ![l.name, l.email, l.phone].some((v) => v.toLowerCase().includes(q))) return false;
    return true;
  });
}

export function filtersFromSearchParams(sp: URLSearchParams): LeadFilters {
  const type = sp.get('type');
  const source = sp.get('source');
  return {
    from: sp.get('from') || undefined,
    to: sp.get('to') || undefined,
    type: isLeadType(type) ? type : 'all',
    source: isLeadSource(source) ? source : 'all',
    q: sp.get('q') || undefined,
  };
}

export function filtersToSearchParams(f: LeadFilters): URLSearchParams {
  const sp = new URLSearchParams();
  if (f.from) sp.set('from', f.from);
  if (f.to) sp.set('to', f.to);
  if (f.type && f.type !== 'all') sp.set('type', f.type);
  if (f.source && f.source !== 'all') sp.set('source', f.source);
  if (f.q) sp.set('q', f.q);
  return sp;
}

export function formatUaeDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    timeZone: 'Asia/Dubai',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
