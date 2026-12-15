// File: app/api/study/pool/route.ts
// স্টাডি জোনের জন্য একবারে প্রশ্নভান্ডার + লাইভ পরীক্ষার তালিকা।
import { NextResponse } from 'next/server';
import { getLiveExamsSafe, getStudyPool } from '@/lib/study-pool';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [pool, exams] = await Promise.all([getStudyPool(), getLiveExamsSafe()]);
    return NextResponse.json({ ...pool, exams }, { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=900' } });
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}
