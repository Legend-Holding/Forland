import 'server-only';
import { getPostgresPool } from '@/lib/postgres-pool';
import { getTableColumns } from '@/lib/db/table-columns';

export interface MediaAsset {
  id: string;
  url: string;
  filename: string | null;
  alt: string | null;
  mime_type: string | null;
  size_bytes: number | null;
  created_at: string;
}

export async function mediaTableExists(): Promise<boolean> {
  try {
    return (await getTableColumns('media_assets')).size > 0;
  } catch {
    return false;
  }
}

/** Record an uploaded file in the media library. Best-effort: never fails the upload. */
export async function recordMediaUpload(asset: {
  url: string;
  filename?: string;
  mime_type?: string;
  size_bytes?: number;
}): Promise<MediaAsset | null> {
  try {
    if (!(await mediaTableExists())) return null;
    const { rows } = await getPostgresPool().query<MediaAsset>(
      `INSERT INTO media_assets (url, filename, mime_type, size_bytes) VALUES ($1, $2, $3, $4)
       ON CONFLICT (url) DO UPDATE SET filename = COALESCE(media_assets.filename, EXCLUDED.filename)
       RETURNING id::text, url, filename, alt, mime_type, size_bytes, created_at`,
      [asset.url, asset.filename ?? null, asset.mime_type ?? null, asset.size_bytes ?? null]
    );
    return rows[0] ?? null;
  } catch (e) {
    console.error('media_assets insert failed', e);
    return null;
  }
}
