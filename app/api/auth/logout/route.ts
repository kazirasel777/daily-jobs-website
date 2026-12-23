import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, appApi, isLoginEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  if (isLoginEnabled() && (await cookies()).get(SESSION_COOKIE)?.value) {
    await appApi('/auth/logout', { method: 'POST' }).catch(() => null);
  }
  const out = NextResponse.json({ ok: true });
  out.cookies.delete(SESSION_COOKIE);
  return out;
}
