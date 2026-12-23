// লাইভ পরীক্ষা: start / submit / result — লগইন-করা ব্যবহারকারীর হয়ে Laravel-এ পাঠানো।
import { NextResponse, type NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { SESSION_COOKIE, appApi, isLoginEnabled } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const ACTIONS = { start: 'POST', submit: 'POST', result: 'GET' } as const;
type Action = keyof typeof ACTIONS;

async function handle(req: NextRequest, ctx: { params: Promise<{ id: string; action: string }> }) {
  const { id, action } = await ctx.params;
  if (!/^\d{1,9}$/.test(id) || !(action in ACTIONS) || req.method !== ACTIONS[action as Action]) {
    return NextResponse.json({ error: 'not_found' }, { status: 404 });
  }
  if (!isLoginEnabled()) return NextResponse.json({ error: 'login_not_configured' }, { status: 503 });
  if (!(await cookies()).get(SESSION_COOKIE)?.value) return NextResponse.json({ error: 'login_required' }, { status: 401 });

  let body: unknown;
  if (action === 'submit') {
    const raw = (await req.json().catch(() => null)) as { answers?: Record<string, string | null> } | null;
    const answers: Record<string, string | null> = {};
    for (const [k, v] of Object.entries(raw?.answers ?? {})) {
      if (/^\d{1,9}$/.test(k) && (v === null || ['a', 'b', 'c', 'd'].includes(String(v)))) answers[k] = v;
    }
    body = { answers };
  }
  try {
    const res = await appApi(`/exams/${id}/${action}`, { method: ACTIONS[action as Action], body: action === 'start' ? {} : body });
    return NextResponse.json(res.json ?? {}, { status: res.status });
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}

export const GET = handle;
export const POST = handle;
