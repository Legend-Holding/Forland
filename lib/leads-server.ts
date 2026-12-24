import 'server-only';
import ExcelJS from 'exceljs';
import { getPostgresPool } from '@/lib/postgres-pool';
import {
  LEAD_SOURCE_LABELS,
  LEAD_TYPE_LABELS,
  LEAD_TYPES,
  formatUaeDateTime,
  normalizeLeadRow,
  type LeadRecord,
  type LeadType,
} from '@/lib/leads';

// ── Fetch ─────────────────────────────────────────────────────────────────────

export async function fetchAllLeads(): Promise<{ leads: LeadRecord[]; errors: string[] }> {
  const leads: LeadRecord[] = [];
  const errors: string[] = [];

  let pool: ReturnType<typeof getPostgresPool>;
  try {
    pool = getPostgresPool();
  } catch (e: unknown) {
    return { leads, errors: [`database: ${e instanceof Error ? e.message : String(e)}`] };
  }

  for (const table of LEAD_TYPES) {
    try {
      const { rows } = await pool.query(`SELECT * FROM ${table} ORDER BY created_at DESC`);
      for (const row of rows) leads.push(normalizeLeadRow(table, row));
    } catch (e: unknown) {
      errors.push(`${table}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  leads.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return { leads, errors };
}

// ── Export ────────────────────────────────────────────────────────────────────

const FIXED_COLUMNS = ['Lead Type', 'Submitted (UAE time)', 'Name', 'Email', 'Phone', 'Lead Source'] as const;

// Preferred order for the remaining raw columns; anything else follows alphabetically.
const PREFERRED_ORDER = [
  'first_name',
  'last_name',
  'full_name',
  'company_name',
  'company_size',
  'position',
  'model',
  'emirates',
  'subject',
  'message',
  'additional_info',
  'time_of_purchase',
  'source',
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
  'id',
  'created_at',
];
const OMIT_RAW = new Set(['email', 'phone', 'lead_source', 'updated_at']);

function rawColumnsFor(leads: LeadRecord[]): string[] {
  const seen = new Set<string>();
  for (const l of leads) for (const k of Object.keys(l.raw)) if (!OMIT_RAW.has(k)) seen.add(k);
  const preferred = PREFERRED_ORDER.filter((k) => seen.has(k));
  const rest = [...seen].filter((k) => !PREFERRED_ORDER.includes(k)).sort();
  return [...preferred, ...rest];
}

function headerFor(col: string): string {
  if (col === 'created_at') return 'Created At (UTC)';
  if (col === 'source') return 'Source Tag';
  return col.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bUtm\b/, 'UTM');
}

function cellValue(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

function toTable(leads: LeadRecord[]): { headers: string[]; rows: string[][] } {
  const rawCols = rawColumnsFor(leads);
  const headers = [...FIXED_COLUMNS, ...rawCols.map(headerFor)];
  const rows = leads.map((l) => [
    LEAD_TYPE_LABELS[l.type],
    formatUaeDateTime(l.created_at),
    l.name,
    l.email,
    l.phone,
    LEAD_SOURCE_LABELS[l.source],
    ...rawCols.map((c) => cellValue(l.raw[c])),
  ]);
  return { headers, rows };
}

// Neutralise spreadsheet formula injection (=, +, -, @, tab, CR at start of a cell).
function safeCell(v: string): string {
  return /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
}

export function buildLeadsCsv(leads: LeadRecord[]): string {
  const { headers, rows } = toTable(leads);
  const esc = (v: string) => {
    const s = safeCell(v);
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // BOM so Excel opens UTF-8 (Arabic names etc.) correctly.
  return '\uFEFF' + [headers, ...rows].map((r) => r.map(esc).join(',')).join('\r\n') + '\r\n';
}

function addSheet(wb: ExcelJS.Workbook, name: string, leads: LeadRecord[]) {
  const { headers, rows } = toTable(leads);
  const ws = wb.addWorksheet(name, { views: [{ state: 'frozen', ySplit: 1 }] });
  ws.addRow(headers);
  for (const r of rows) ws.addRow(r.map(safeCell));
  ws.getRow(1).font = { bold: true };
  ws.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: headers.length } };
  ws.columns.forEach((col, i) => {
    const longest = Math.max(headers[i].length, ...rows.slice(0, 500).map((r) => (r[i] || '').length));
    col.width = Math.min(Math.max(longest + 2, 10), 60);
  });
}

export async function buildLeadsXlsx(leads: LeadRecord[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Forland Admin';
  wb.created = new Date();
  addSheet(wb, 'All Leads', leads);
  for (const type of LEAD_TYPES) {
    const subset = leads.filter((l) => l.type === (type as LeadType));
    if (subset.length) addSheet(wb, LEAD_TYPE_LABELS[type], subset);
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
