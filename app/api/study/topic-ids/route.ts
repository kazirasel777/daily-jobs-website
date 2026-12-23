// File: app/api/study/topic-ids/route.ts
// অধ্যায়/টপিকের প্রশ্নের id (স্টাডি জোনের অধ্যায় ও টপিক বাছাই)। ?ids=12,13,14
import { NextResponse, type NextRequest } from 'next/server';
import { getAllStudyQuestions } from '@/lib/api';

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get('ids') ?? '';
  const ids = raw.split(',').filter((v) => /^\d{1,9}$/.test(v)).slice(0, 40).map(Number);
  if (!ids.length) return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  try {
    const lists = await Promise.all(ids.map((id) => getAllStudyQuestions({ topic_id: id })));
    return NextResponse.json(
      { data: [...new Set(lists.flat().map((q) => q.id))] },
      { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' } },
    );
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}
