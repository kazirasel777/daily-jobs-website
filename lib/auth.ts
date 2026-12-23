// File: lib/auth.ts
// ওয়েবসাইটে Google দিয়ে লগইন (সার্ভার-অংশ)। Laravel-এ আগে থেকেই আছে POST /auth/google (Google ID token যাচাই),
// /me, /auth/logout ও পরীক্ষার start/submit/result — এগুলো X-App-Key চায়, তাই ব্রাউজার সরাসরি না ডেকে
// এই সার্ভার (Next.js route) ডাকে; টোকেন httpOnly কুকিতে থাকে, জাভাস্ক্রিপ্ট পড়তে পারে না।
//
// চালু হয় কেবল দুটো env থাকলে: NEXT_PUBLIC_GOOGLE_CLIENT_ID ও WEBSITE_APP_KEY। না থাকলে লগইন বোতাম দেখায় না।
import { cookies } from 'next/headers';

export const SESSION_COOKIE = 'dj_session';
export const INSTALL_COOKIE = 'dj_iid';

export function googleClientId(): string | null {
  return process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || null;
}

export function isLoginEnabled(): boolean {
  return Boolean(googleClientId() && process.env.WEBSITE_APP_KEY?.trim());
}

function apiBase(): string {
  return (process.env.API_BASE_URL || 'https://jobs.kazitechsolutions.com/api/v1').replace(/\/+$/, '');
}

export interface SiteUser {
  id: number;
  name: string;
  email: string | null;
  avatar_url: string | null;
}

/** Laravel-এ লগইন-করা অনুরোধ। token না দিলে কুকি থেকে নেয়। */
export async function appApi(path: string, init: { method?: string; body?: unknown; token?: string | null } = {}) {
  const token = init.token === undefined ? (await cookies()).get(SESSION_COOKIE)?.value : init.token;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'X-App-Key': process.env.WEBSITE_APP_KEY ?? '',
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (init.body !== undefined) headers['Content-Type'] = 'application/json';
  const serverKey = process.env.API_SERVER_KEY?.trim();
  if (serverKey) headers['X-Server-Key'] = serverKey;

  const res = await fetch(`${apiBase()}${path}`, {
    method: init.method ?? 'GET',
    headers,
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
  });
  let json: unknown = null;
  try {
    json = await res.json();
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, json: json as { data?: unknown; error?: { code?: string; message?: string }; message?: string } | null };
}

export const sessionCookieOptions = (maxAgeSeconds: number) => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: maxAgeSeconds,
});
