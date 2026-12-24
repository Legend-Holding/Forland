/**
 * Server-side admin session: a signed, HttpOnly cookie.
 *
 * Required env (server-only, never NEXT_PUBLIC_):
 *   ADMIN_PASSWORD        password for /admin/login
 *   ADMIN_SESSION_SECRET  long random string used to sign session cookies
 *
 * If either is missing, admin login is disabled (fails closed).
 * Uses Web Crypto so it works in both the proxy and route handlers.
 */
import { NextRequest, NextResponse } from 'next/server';

export const ADMIN_COOKIE = 'forland_admin';
export const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;

const encoder = new TextEncoder();

function getSecret(): string | null {
  const s = process.env.ADMIN_SESSION_SECRET;
  return s && s.length >= 32 ? s : null;
}

export function isAdminAuthConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && getSecret());
}

function toBase64Url(bytes: ArrayBuffer): string {
  let bin = '';
  for (const b of new Uint8Array(bytes)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return toBase64Url(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkAdminPassword(candidate: string): Promise<boolean> {
  const expected = process.env.ADMIN_PASSWORD;
  const secret = getSecret();
  if (!expected || !secret) return false;
  // Compare HMACs so the comparison is constant-time regardless of input length.
  const [a, b] = await Promise.all([hmac(secret, `pw:${candidate}`), hmac(secret, `pw:${expected}`)]);
  return constantTimeEqual(a, b);
}

export async function createSessionToken(): Promise<string> {
  const secret = getSecret();
  if (!secret) throw new Error('ADMIN_SESSION_SECRET is not configured');
  const expiresAt = Date.now() + ADMIN_SESSION_TTL_SECONDS * 1000;
  return `${expiresAt}.${await hmac(secret, `session:${expiresAt}`)}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  const secret = getSecret();
  if (!token || !secret || !process.env.ADMIN_PASSWORD) return false;
  const [expiresAtRaw, sig] = token.split('.');
  const expiresAt = Number(expiresAtRaw);
  if (!sig || !Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  return constantTimeEqual(sig, await hmac(secret, `session:${expiresAt}`));
}

export async function isAdminRequest(request: NextRequest): Promise<boolean> {
  return verifySessionToken(request.cookies.get(ADMIN_COOKIE)?.value);
}

/** Returns a 401 response when the request has no valid admin session, otherwise null. */
export async function requireAdmin(request: NextRequest): Promise<NextResponse | null> {
  if (await isAdminRequest(request)) return null;
  return NextResponse.json({ error: 'Unauthorized: please log in again' }, { status: 401 });
}

export function sessionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict' as const,
    path: '/',
    maxAge,
  };
}
