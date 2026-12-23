import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, appApi, isLoginEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function GET() {
  if (!isLoginEnabled()) return NextResponse.json({ user: null, enabled: false });
  if (!(await cookies()).get(SESSION_COOKIE)?.value) return NextResponse.json({ user: null, enabled: true });
  try {
    const res = await appApi('/me');
    if (res.status === 401) {
      const out = NextResponse.json({ user: null, enabled: true });
      out.cookies.delete(SESSION_COOKIE);
      return out;
    }
    return NextResponse.json({ user: res.ok ? res.json?.data ?? null : null, enabled: true });
  } catch {
    return NextResponse.json({ user: null, enabled: true, error: 'api_unavailable' }, { status: 502 });
  }
}
