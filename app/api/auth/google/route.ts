// Google Identity Services-এর credential (ID token) → Laravel /auth/google → সেশন কুকি।
import { NextResponse, type NextRequest } from 'next/server';
import { INSTALL_COOKIE, SESSION_COOKIE, appApi, isLoginEnabled, sessionCookieOptions } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function POST(req: NextRequest) {
  if (!isLoginEnabled()) return NextResponse.json({ error: 'login_not_configured' }, { status: 503 });

  const body = (await req.json().catch(() => null)) as { credential?: unknown } | null;
  const credential = typeof body?.credential === 'string' ? body.credential : '';
  if (!credential || credential.length > 4096) return NextResponse.json({ error: 'bad_request' }, { status: 400 });

  // প্রতিটি ব্রাউজার Laravel-এর কাছে একটি "installation" (অ্যাপের ডিভাইসের মতো)
  const existing = req.cookies.get(INSTALL_COOKIE)?.value;
  const installationId = existing && UUID.test(existing) ? existing : crypto.randomUUID();

  try {
    const res = await appApi('/auth/google', {
      method: 'POST',
      token: null,
      body: { id_token: credential, installation_id: installationId, platform: 'web' },
    });
    const data = res.json?.data as { token?: string; expires_at?: string; user?: unknown } | undefined;
    if (!res.ok || !data?.token) {
      const code = res.json?.error?.code ?? 'login_failed';
      return NextResponse.json({ error: code }, { status: res.status >= 400 ? res.status : 502 });
    }
    const maxAge = data.expires_at ? Math.max(60, Math.floor((Date.parse(data.expires_at) - Date.now()) / 1000)) : 60 * 60 * 24 * 30;
    const out = NextResponse.json({ user: data.user });
    out.cookies.set(SESSION_COOKIE, data.token, sessionCookieOptions(maxAge));
    out.cookies.set(INSTALL_COOKIE, installationId, sessionCookieOptions(60 * 60 * 24 * 365 * 2));
    return out;
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}
