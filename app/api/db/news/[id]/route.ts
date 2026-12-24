import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-session';
import { getPostgresPool } from '@/lib/postgres-pool';
import {
  NewsValidationError,
  PUBLIC_POST_SQL,
  getPostForAdmin,
  prepareNewsWrite,
} from '@/lib/news-server';

type Ctx = { params: Promise<{ id: string }> };

function errorResponse(e: unknown, fallback: string) {
  if (e instanceof NewsValidationError) {
    return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
  }
  return NextResponse.json({ error: e instanceof Error ? e.message : fallback }, { status: 500 });
}

export async function GET(request: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const publishedOnly = request.nextUrl.searchParams.get('publishedOnly') === 'true';
  if (!publishedOnly) {
    const denied = await requireAdmin(request);
    if (denied) return denied;
  }

  try {
    if (publishedOnly) {
      const { rows } = await getPostgresPool().query(
        `SELECT * FROM news_posts WHERE id::text = $1 AND ${PUBLIC_POST_SQL}`,
        [id]
      );
      return NextResponse.json({ post: rows[0] ?? null });
    }
    return NextResponse.json({ post: await getPostForAdmin(id) });
  } catch (e: unknown) {
    return errorResponse(e, 'Query failed');
  }
}

export async function PATCH(request: NextRequest, { params }: Ctx) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const { id } = await params;
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  try {
    const existing = await getPostForAdmin(id);
    if (!existing) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const row = await prepareNewsWrite(body, { id, existing });
    const keys = Object.keys(row);
    if (keys.length === 0) {
      return NextResponse.json({ error: 'No fields to update' }, { status: 400 });
    }
    const setClause = keys.map((k, i) => `${k} = $${i + 1}`).join(', ');
    const { rows } = await getPostgresPool().query(
      `UPDATE news_posts SET ${setClause} WHERE id::text = $${keys.length + 1} RETURNING *`,
      [...Object.values(row), id]
    );
    return NextResponse.json({ post: rows[0] });
  } catch (e: unknown) {
    return errorResponse(e, 'Update failed');
  }
}

export async function DELETE(request: NextRequest, { params }: Ctx) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const { id } = await params;
  try {
    const { rowCount } = await getPostgresPool().query(`DELETE FROM news_posts WHERE id::text = $1`, [id]);
    if (rowCount === 0) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (e: unknown) {
    return errorResponse(e, 'Delete failed');
  }
}
