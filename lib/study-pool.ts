// File: lib/study-pool.ts
// স্টাডি জোনের প্রশ্নভান্ডার: সব বিষয়ের প্রশ্ন (উত্তর ও ব্যাখ্যাসহ), প্রশ্নপত্র ও লাইভ পরীক্ষা।
// API-এর প্রশ্নে বিষয়ের নাম থাকে না, তাই বিষয় ধরে আনা হয়। API-এর প্রতিটি উত্তর Next-এর ডেটা-ক্যাশে থাকে;
// জোড়া দেওয়া পুরো ফল থাকে এই প্রসেসের মেমোরিতে (২ MB-র বড় জিনিস Next-এর ক্যাশে ঢোকে না, তখন প্রতি ভিজিটে আবার সব আনতে হতো)।
import { getAllStudyQuestions, getLiveExamsSafe, getStudyCollections, getStudySubjects } from '@/lib/api';
import { availableSubjects, groupPapers, publishedPapers } from '@/lib/qb';

export interface PoolPayload {
  subjects: { slug: string; name: string; question_count: number; topics: { id: number; name: string; slug: string; parent_id: number | null }[] }[];
  questions: {
    id: number;
    question_text: string;
    options: Record<string, string>;
    correct_option?: string;
    explanation?: string | null;
    stimulus?: unknown;
    s: string;
  }[];
  groups: { key: string; title: string; papers: { slug: string; name: string; ids: number[] }[] }[];
}

async function build(): Promise<PoolPayload> {
  const [subjectsRaw, collections] = await Promise.all([getStudySubjects(), getStudyCollections()]);
  const subjects = availableSubjects(subjectsRaw);
  const perSubject = await Promise.all(subjects.map((s) => getAllStudyQuestions({ subject: s.slug }).then((qs) => ({ s, qs }))));
  const questions: PoolPayload['questions'] = [];
  const seen = new Set<number>();
  for (const { s, qs } of perSubject) {
    for (const q of qs) {
      if (seen.has(q.id) || !q.correct_option) continue;
      seen.add(q.id);
      questions.push({
        id: q.id,
        question_text: q.question_text,
        options: q.options,
        correct_option: q.correct_option,
        explanation: q.explanation ?? null,
        stimulus: q.stimulus ?? null,
        s: s.slug,
      });
    }
  }
  const groups = await Promise.all(
    groupPapers(publishedPapers(collections)).map(async (g) => ({
      key: g.key,
      title: g.title,
      papers: await Promise.all(
        g.papers.map(async (p) => ({ slug: p.slug, name: p.name, ids: (await getAllStudyQuestions({ collection: p.slug })).map((q) => q.id) })),
      ),
    })),
  );
  return {
    subjects: subjects.map((s) => ({ slug: s.slug, name: s.name, question_count: s.question_count, topics: s.topics ?? [] })),
    questions,
    groups,
  };
}

const POOL_TTL_MS = 15 * 60 * 1000;
let cached: { pool: PoolPayload; at: number } | null = null;
let building: Promise<PoolPayload> | null = null;

/** একসাথে অনেকে এলেও একবারই তৈরি হয়; মেয়াদ শেষে পেছনে হালনাগাদ, API বন্ধ থাকলে আগের সংস্করণই চলে। */
export async function getStudyPool(): Promise<PoolPayload> {
  if (cached && Date.now() - cached.at < POOL_TTL_MS) return cached.pool;
  building ??= build()
    .then((pool) => {
      cached = { pool, at: Date.now() };
      return pool;
    })
    .finally(() => {
      building = null;
    });
  if (!cached) return building;
  building.catch(() => {}); // পুরোনোটা দেখানো হচ্ছে; পরের অনুরোধে আবার চেষ্টা
  return cached.pool;
}

export { getLiveExamsSafe };
