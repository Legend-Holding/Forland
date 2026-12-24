import 'server-only';
import { getPostgresPool } from '@/lib/postgres-pool';

// Lets inserts skip columns a migration has not added yet, so a deploy never
// loses leads because code shipped before the schema change.

const columnCache = new Map<string, { cols: Set<string>; at: number }>();
const COLUMN_CACHE_MS = 5 * 60 * 1000;

export async function getTableColumns(table: string): Promise<Set<string>> {
  const cached = columnCache.get(table);
  if (cached && Date.now() - cached.at < COLUMN_CACHE_MS) return cached.cols;
  const { rows } = await getPostgresPool().query<{ column_name: string }>(
    `SELECT column_name FROM information_schema.columns
     WHERE table_schema = current_schema() AND table_name = $1`,
    [table]
  );
  const cols = new Set(rows.map((r) => r.column_name));
  columnCache.set(table, { cols, at: Date.now() });
  return cols;
}
