// File: app/api/study/questions/route.ts
// ব্রাউজারের জন্য প্রশ্নের API (Laravel /study/questions, mode=study)। সার্ভার-কী এখানেই যোগ হয়,
// ব্রাউজারে কোনো কী যায় না; শুধু জানা প্যারামিটার পাঠানো হয়।
import { NextResponse, type NextRequest } from 'next/server';
import { getStudyQuestions } from '@/lib/api';

const SLUG = /^[a-z0-9_-]{1,191}$/i;

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const collection = sp.get('collection');
  const subject = sp.get('subject');
  const topic = sp.get('topic_id');
  const page = Number(sp.get('page') || 1);
  const perPage = Number(sp.get('per_page') || 20);
  if ((collection && !SLUG.test(collection)) || (subject && !SLUG.test(subject)) || (topic && !/^\d{1,9}$/.test(topic))) {
    return NextResponse.json({ error: 'bad_request' }, { status: 400 });
  }
  try {
    const res = await getStudyQuestions({
      collection: collection || undefined,
      subject: subject || undefined,
      reading_only: sp.get('include') === 'reading_only',
      topic_id: topic ? Number(topic) : undefined,
      page: Number.isFinite(page) ? page : 1,
      per_page: Number.isFinite(perPage) ? Math.min(50, Math.max(1, perPage)) : 20,
    });
    return NextResponse.json(res, { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=900' } });
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}
