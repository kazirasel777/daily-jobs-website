// File: scripts/sample-api.mjs
// শুধু লোকালে দেখার জন্য: অ্যাডমিনে প্রশ্নপত্র প্রকাশের আগে design-wrap-এর নমুনা প্রশ্নপত্র দিয়ে প্রশ্নব্যাংক দেখা।
// npm run dev:sample → http://localhost:3102 (বাকি সব ডেটা আসল API থেকে)। লাইভ সাইটে এর কোনো প্রভাব নেই।
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const ctx = { window: {} };
vm.runInNewContext(readFileSync(process.argv[2] || new URL('../design-wrap/js/sample-data.js', import.meta.url), 'utf8'), ctx);
const S = ctx.window.DW_SAMPLE;
const REAL = 'https://jobs.kazitechsolutions.com/api/v1';
const papers = S.collections.filter(c => c.question_count > 0 && !['practice','model_test'].includes(c.type))
  .map((p, i) => ({ ...p, question_count: /বিসিএস|bcs/i.test(p.name + ' ' + p.slug) ? 21 : 10 + i % 4 }));
const pool = S.questions;
createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  const send = (o) => { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(o)); };
  if (u.pathname === '/study/collections') return send({ data: papers });
  if (u.pathname === '/study/questions' && u.searchParams.get('collection')) {
    const p = papers.find(x => x.slug === u.searchParams.get('collection'));
    const n = p ? p.question_count : 0;
    const per = Number(u.searchParams.get('per_page') || 20), page = Number(u.searchParams.get('page') || 1);
    const items = Array.from({ length: n }, (_, i) => ({ ...pool[i % pool.length], id: 9000 + i, paper_question_no: i + 1 }));
    return send({ data: items.slice((page - 1) * per, page * per), meta: { current_page: page, last_page: Math.max(1, Math.ceil(n / per)), total: n } });
  }
  const r = await fetch(REAL + u.pathname + u.search, { headers: { Accept: 'application/json' } });
  res.writeHead(r.status, { 'Content-Type': 'application/json' });
  res.end(Buffer.from(await r.arrayBuffer()));
}).listen(5099, () => console.log('mock 5099'));
