import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-session';
import { getPostgresPool } from '@/lib/postgres-pool';
import { NewsValidationError, getPublishedPosts, prepareNewsWrite } from '@/lib/news-server';

function errorResponse(e: unknown, fallback: string) {
  if (e instanceof NewsValidationError) {
    return NextResponse.json({ error: e.message, ...e.extra }, { status: e.status });
  }
  return NextResponse.json({ error: e instanceof Error ? e.message : fallback }, { status: 500 });
}

export async function GET(request: NextRequest) {
  const scope = request.nextUrl.searchParams.get('scope') || 'published';

  try {
    if (scope === 'all') {
      const denied = await requireAdmin(request);
      if (denied) return denied;
      const { rows } = await getPostgresPool().query(`SELECT * FROM news_posts ORDER BY created_at DESC`);
      return NextResponse.json({ posts: rows });
    }
    return NextResponse.json({ posts: await getPublishedPosts() });
  } catch (e: unknown) {
    return errorResponse(e, 'Query failed');
  }
}

export async function POST(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  try {
    const row = await prepareNewsWrite(body, { id: null });
    const keys = Object.keys(row);
    const placeholders = keys.map((_, i) => `$${i + 1}`).join(', ');
    const { rows } = await getPostgresPool().query(
      `INSERT INTO news_posts (${keys.join(', ')}) VALUES (${placeholders}) RETURNING *`,
      Object.values(row)
    );
    return NextResponse.json({ post: rows[0] });
  } catch (e: unknown) {
    return errorResponse(e, 'Insert failed');
  }
}
