import { NextRequest, NextResponse } from 'next/server';
import { getPostgresPool } from '@/lib/postgres-pool';
import { isPostgresDataBackend } from '@/lib/env-data';
import { FORM_COLUMNS, FORM_TABLES, type FormTable } from '@/lib/db/form-allowlists';
import { ATTRIBUTION_FIELDS, deriveLeadSource } from '@/lib/leads';
import { getTableColumns } from '@/lib/db/table-columns';

const MAX_FIELD_LENGTH = 5000;
const MAX_ATTRIBUTION_LENGTH = 500;
const attributionSet = new Set<string>(ATTRIBUTION_FIELDS);

function isFormTable(t: string): t is FormTable {
  return (FORM_TABLES as readonly string[]).includes(t);
}

export async function POST(request: NextRequest) {
  if (!isPostgresDataBackend()) {
    return NextResponse.json({ error: 'PostgreSQL backend is not enabled' }, { status: 400 });
  }

  let body: { table?: string; data?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { table, data } = body;
  if (!table || !data || typeof data !== 'object') {
    return NextResponse.json({ error: 'Expected { table, data }' }, { status: 400 });
  }

  if (!isFormTable(table)) {
    return NextResponse.json({ error: 'Invalid table' }, { status: 400 });
  }

  const formCols = new Set<string>(FORM_COLUMNS[table]);
  const row: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined || (!formCols.has(k) && !attributionSet.has(k))) continue;
    const max = attributionSet.has(k) ? MAX_ATTRIBUTION_LENGTH : MAX_FIELD_LENGTH;
    row[k] = typeof v === 'string' ? v.slice(0, max) : v;
  }
  // Classified server-side from the raw fields; never taken from the client.
  row.lead_source = deriveLeadSource(row);

  // Only write columns that exist, so leads are never lost if code ships before the migration.
  let existing: Set<string> = new Set();
  try {
    existing = await getTableColumns(table);
  } catch {
    // fall through to the static allowlist
  }
  const entries = Object.entries(row).filter(([k]) =>
    existing.size > 0 ? existing.has(k) : formCols.has(k)
  );

  if (entries.length === 0) {
    return NextResponse.json({ error: 'No valid columns to insert' }, { status: 400 });
  }

  const cols = entries.map(([k]) => k);
  const values = entries.map(([, v]) => v);
  const placeholders = cols.map((_, i) => `$${i + 1}`).join(', ');

  const pool = getPostgresPool();
  const sql = `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${placeholders})`;

  try {
    await pool.query(sql, values);
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Insert failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
