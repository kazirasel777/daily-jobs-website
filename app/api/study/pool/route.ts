// File: app/api/study/pool/route.ts
// স্টাডি জোনের জন্য একবারে প্রশ্নভান্ডার + লাইভ পরীক্ষার তালিকা।
import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { NextResponse } from 'next/server';
import { getLiveExamsSafe, getStudyPool, type PoolPayload } from '@/lib/study-pool';

export const dynamic = 'force-dynamic';

const compress = promisify(gzip);
/** শেষ তৈরি করা উত্তর: প্রশ্নভান্ডার ও পরীক্ষার তালিকা না বদলালে আবার চাপতে হয় না। */
let last: { pool: PoolPayload; exams: string; body: string; zipped: Buffer } | null = null;

export async function GET(request: Request) {
  try {
    const [pool, exams] = await Promise.all([getStudyPool(), getLiveExamsSafe()]);
    const examsJson = JSON.stringify(exams);
    if (!last || last.pool !== pool || last.exams !== examsJson) {
      const body = JSON.stringify({ ...pool, exams });
      last = { pool, exams: examsJson, body, zipped: await compress(body) };
    }
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=900',
      Vary: 'Accept-Encoding',
    };
    // প্রায় ১.৫ MB লেখা; চেপে পাঠালে মোবাইলে কয়েক গুণ কম ডেটা লাগে
    return /\bgzip\b/.test(request.headers.get('accept-encoding') ?? '')
      ? new Response(new Uint8Array(last.zipped), { headers: { ...headers, 'Content-Encoding': 'gzip' } })
      : new Response(last.body, { headers });
  } catch {
    return NextResponse.json({ error: 'api_unavailable' }, { status: 502 });
  }
}
