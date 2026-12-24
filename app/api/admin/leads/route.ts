import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-session';
import { getPostgresPool } from '@/lib/postgres-pool';
import { fetchAllLeads } from '@/lib/leads-server';
import { isLeadType } from '@/lib/leads';

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const { leads, errors } = await fetchAllLeads();
  return NextResponse.json({ leads, errors });
}

export async function DELETE(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  let table: unknown;
  let id: unknown;
  try {
    ({ table, id } = await request.json());
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  if (!isLeadType(table) || (typeof id !== 'string' && typeof id !== 'number') || id === '') {
    return NextResponse.json({ error: 'Invalid table or id' }, { status: 400 });
  }

  try {
    const { rowCount } = await getPostgresPool().query(`DELETE FROM ${table} WHERE id = $1`, [id]);
    if (rowCount === 0) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
  } catch (e: unknown) {
    const msg = e instanceof Error ? e.message : 'Delete failed';
    return NextResponse.json({ error: msg }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
