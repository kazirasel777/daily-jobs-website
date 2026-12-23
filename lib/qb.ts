// File: lib/qb.ts
// প্রশ্নব্যাংকের ভাগ করা যুক্তি — design-wrap js/question-bank.js থেকে (বিভাগ, প্রশ্নপত্রের ক্রম, ব্যাজ, রং)।
// সার্ভার ও ক্লায়েন্ট দুই জায়গাতেই চলে।
import { toBnDigits } from '@/lib/format';
import type { QuestionCollection, Subject } from '@/types/job';

/** API-তে আসতে পারে এমন ঐচ্ছিক ঘর (প্রস্তাবিত: exam_category, year, exam_date)। */
export type Paper = QuestionCollection & {
  year?: number | null;
  exam_date?: string | null;
  exam_category?: { slug: string; name: string } | null;
  category?: { slug: string; name: string } | null;
  category_slug?: string | null;
};

export interface PaperGroup {
  key: string;
  title: string;
  papers: Paper[];
  questionCount: number;
}

export const GROUP_DEFS: [string, string, RegExp?][] = [
  ['bcs', 'বিসিএস', /বিসিএস|বি\.? সি\.? এস|bcs/i],
  ['primary', 'প্রাথমিক শিক্ষক', /প্রাথমিক|primary/i],
  ['bank', 'ব্যাংক', /ব্যাংক|bank|bscs/i],
  ['ntrca', 'শিক্ষক নিবন্ধন', /নিবন্ধন|এনটিআরসিএ|ntrca/i],
  ['other', 'অন্যান্য নিয়োগ'],
  ['model', 'মডেল টেস্ট'],
  ['practice', 'অনুশীলন'],
];

export const GROUP_KEYS = GROUP_DEFS.map((d) => d[0]);

/** অ্যাডমিনের প্রশ্নব্যাংক-ক্যাটাগরির slug → ওয়েবসাইটের বিভাগ (QuestionCategorySeeder) */
const CATEGORY_ALIASES: Record<string, string> = { 'govt-other': 'other', 'primary-teacher': 'primary', 'teacher-registration': 'ntrca' };

export function paperCategory(p: Paper): string {
  if (p.type === 'model_test') return 'model';
  if (p.type === 'practice') return 'practice';
  const slug = p.exam_category?.slug || p.category?.slug || p.category_slug;
  if (slug) return CATEGORY_ALIASES[slug] ?? slug;
  return GROUP_DEFS.find((d) => d[2]?.test(`${p.name} ${p.slug}`))?.[0] || 'other';
}

export const enDigits = (v: unknown) => String(v ?? '').replace(/[০-৯]/g, (n) => String('০১২৩৪৫৬৭৮৯'.indexOf(n)));

function order(p: Paper): number {
  const text = enDigits(p.name);
  return Number(text.match(/(\d+)\s*তম/)?.[1] || p.year || p.exam_date?.slice(0, 4) || text.match(/(?:19|20)\d\d/)?.[0] || 0);
}

/** শুধু প্রশ্নসহ প্রকাশিত প্রশ্নপত্র (অনুশীলন ও মডেল টেস্ট বাদ)। */
export function publishedPapers(list: QuestionCollection[]): Paper[] {
  return list.filter((c) => c.question_count > 0 && !['practice', 'model_test'].includes(c.type)) as Paper[];
}

export function groupPapers(items: Paper[]): PaperGroup[] {
  const groups = new Map<string, PaperGroup>();
  for (const p of items) {
    const key = paperCategory(p);
    // পরিচিত বিভাগে ওয়েবসাইটের নাম (একই তাকে একই শিরোনাম), নতুন বিভাগে অ্যাডমিনের নাম
    const title = GROUP_DEFS.find((d) => d[0] === key)?.[1] || p.exam_category?.name || p.category?.name || key;
    if (!groups.has(key)) groups.set(key, { key, title, papers: [], questionCount: 0 });
    groups.get(key)!.papers.push(p);
  }
  // অ্যাডমিনে নতুন যোগ করা বিভাগ "অন্যান্য নিয়োগ"-এর জায়গায় বসে (আগে নয়)
  const rank = (key: string) => {
    const i = GROUP_DEFS.findIndex((d) => d[0] === key);
    return i >= 0 ? i : GROUP_DEFS.findIndex((d) => d[0] === 'other') - 0.5;
  };
  return [...groups.values()]
    .sort((a, b) => rank(a.key) - rank(b.key))
    .map((g) => {
      g.questionCount = g.papers.reduce((sum, p) => sum + Number(p.question_count), 0);
      g.papers.sort((a, b) => order(b) - order(a) || (b.exam_date || '').localeCompare(a.exam_date || ''));
      return g;
    });
}

const HUES = new Map([
  ['bcs', 148],
  ['primary', 41],
  ['bank', 199],
  ['ntrca', 15],
  ['other', 84],
]);

export function paperHue(key: string): number {
  if (HUES.has(key)) return HUES.get(key)!;
  return Array.from(String(key)).reduce((h, ch) => (h * 31 + ch.codePointAt(0)!) % 360, 0);
}

/** সামনের ব্যাচ (৪৯তম) বা শেষের সাল বড় করে দেখায়, বাকি নাম শিরোনাম। */
export function paperLabel(p: Paper): { badge: string; phase?: string; title: string } {
  const full = p.name.trim();
  const text = enDigits(full);
  const batch = text.match(/^\d+\s*তম(?=\s)/);
  const date = text.match(/\s+((?:19|20)\d{2})(?:\s*\(([^()]*ধাপ)\))?$/);
  if (batch) return { badge: toBnDigits(batch[0]), title: full.slice(batch[0].length).trim() };
  if (date) return { badge: toBnDigits(date[1]), phase: date[2] ? toBnDigits(date[2]) : undefined, title: full.slice(0, date.index) };
  const year = p.year || p.exam_date?.slice(0, 4);
  return { badge: year && !text.includes(String(year)) ? toBnDigits(year) : '', title: full };
}

export const OPTION_LABELS: Record<string, string> = { a: 'ক', b: 'খ', c: 'গ', d: 'ঘ' };

/** প্রশ্নপত্র পড়ার পাতায় মোট কটি প্রশ্ন দেখা যায় (উত্তরহীন প্রশ্নসহ; পরীক্ষায় শুধু question_count)। */
export const readableCount = (p: { question_count: number; reading_only_count?: number }) => Number(p.question_count) + Number(p.reading_only_count ?? 0);

export function availableSubjects(list: Subject[]): Subject[] {
  return list.filter((s) => s.question_count > 0);
}

/** বিষয়ের টপিক-গাছ: অধ্যায় (parent_id নেই) আর তার নিচের টপিক। */
export function topicTree(subject: Subject) {
  const topics = subject.topics ?? [];
  return topics
    .filter((t) => !t.parent_id)
    .map((chapter) => ({ chapter, children: topics.filter((c) => c.parent_id === chapter.id) }));
}

/** একটি টপিক ও তার সব উপ-টপিকের id (অধ্যায় বাছলে তার ভেতরের সব প্রশ্ন)। */
export function topicIds(subject: Subject, id: number): number[] {
  const topics = subject.topics ?? [];
  return [id, ...topics.filter((t) => t.parent_id === id).map((t) => t.id)];
}

/**
 * চাকরির প্রস্তুতির প্রশ্নপত্র কোন বিভাগে। অ্যাডমিনে বাছা বিভাগ আগে; না থাকলে শুধু নিশ্চিত ক্ষেত্রে
 * (শিরোনামে পরীক্ষার নাম, বা ব্যাংকের চাকরি)। প্রকাশিত প্রশ্নপত্র আছে এমন বিভাগই ফেরে, খালি পাতায় লিংক যায় না।
 */
export function examGroupForJob(
  job: { title: string; category: { slug: string } | null; question_category?: { slug: string } | null },
  groups: PaperGroup[],
): PaperGroup | undefined {
  const chosen = job.question_category?.slug;
  const key = chosen
    ? (CATEGORY_ALIASES[chosen] ?? chosen)
    : /প্রাথমিক[^।]{0,40}শিক্ষক/.test(job.title)
      ? 'primary'
      : GROUP_DEFS.find((d) => (d[0] === 'bcs' || d[0] === 'ntrca') && d[2]?.test(job.title))?.[0] ??
        (job.category?.slug === 'bank_jobs' ? 'bank' : undefined);
  return groups.find((g) => g.key === key && g.papers.length > 0);
}
