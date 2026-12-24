import { NextRequest, NextResponse } from 'next/server';
import { isAdminRequest } from '@/lib/admin-session';

// Gate the admin dashboard pages. API routes check the session themselves (requireAdmin).
export async function proxy(request: NextRequest) {
  if (await isAdminRequest(request)) {
    return NextResponse.next();
  }
  const loginUrl = new URL('/admin/login', request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ['/admin/dashboard/:path*', '/admin/preview/:path*'],
};
