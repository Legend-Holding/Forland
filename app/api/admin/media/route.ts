import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-session';
import { getPostgresPool } from '@/lib/postgres-pool';
import { mediaTableExists, type MediaAsset } from '@/lib/media-server';

const COLUMNS = 'id::text, url, filename, alt, mime_type, size_bytes, created_at';

async function guard(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  if (!(await mediaTableExists())) {
    return NextResponse.json(
      { error: 'Media library is not set up yet (run the news CMS database migration).', notConfigured: true },
      { status: 503 }
    );
  }
  return null;
}

export async function GET(request: NextRequest) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  const q = (request.nextUrl.searchParams.get('q') || '').trim();
  const { rows } = await getPostgresPool().query<MediaAsset>(
    `SELECT ${COLUMNS} FROM media_assets
     WHERE $1 = '' OR filename ILIKE '%' || $1 || '%' OR alt ILIKE '%' || $1 || '%'
     ORDER BY created_at DESC LIMIT 300`,
    [q]
  );
  return NextResponse.json({ media: rows });
}

export async function PATCH(request: NextRequest) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => ({}));
  if (typeof body.id !== 'string' || typeof body.alt !== 'string') {
    return NextResponse.json({ error: 'Expected { id, alt }' }, { status: 400 });
  }
  const { rows } = await getPostgresPool().query<MediaAsset>(
    `UPDATE media_assets SET alt = $2 WHERE id::text = $1 RETURNING ${COLUMNS}`,
    [body.id, body.alt.trim().slice(0, 300)]
  );
  if (!rows[0]) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ media: rows[0] });
}

/** Removes the image from the library only; the file stays on the CDN so published pages keep working. */
export async function DELETE(request: NextRequest) {
  const blocked = await guard(request);
  if (blocked) return blocked;

  const body = await request.json().catch(() => ({}));
  if (typeof body.id !== 'string') {
    return NextResponse.json({ error: 'Expected { id }' }, { status: 400 });
  }
  const { rowCount } = await getPostgresPool().query(`DELETE FROM media_assets WHERE id::text = $1`, [body.id]);
  if (!rowCount) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
