import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-session';
import { buildLeadsCsv, buildLeadsXlsx, fetchAllLeads } from '@/lib/leads-server';
import { filterLeads, filtersFromSearchParams } from '@/lib/leads';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const sp = request.nextUrl.searchParams;
  const format = sp.get('format') === 'xlsx' ? 'xlsx' : 'csv';

  const { leads, errors } = await fetchAllLeads();
  if (errors.length && leads.length === 0) {
    return NextResponse.json({ error: 'Could not load leads', details: errors }, { status: 500 });
  }

  const filtered = filterLeads(leads, filtersFromSearchParams(sp));
  const stamp = new Date().toISOString().slice(0, 10);
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
    'X-Lead-Count': String(filtered.length),
  };
  if (errors.length) headers['X-Lead-Errors'] = String(errors.length);

  if (format === 'xlsx') {
    const body = await buildLeadsXlsx(filtered);
    return new NextResponse(new Uint8Array(body), {
      headers: {
        ...headers,
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="forland-leads-${stamp}.xlsx"`,
      },
    });
  }

  return new NextResponse(buildLeadsCsv(filtered), {
    headers: {
      ...headers,
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="forland-leads-${stamp}.csv"`,
    },
  });
}
