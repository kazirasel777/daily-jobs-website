// File: app/question-bank/set/[slug]/page.tsx
// একটি প্রশ্নপত্র (যেমন ৪৯তম বিসিএস প্রিলিমিনারি) — নতুন ডিজাইন। বিষয়/টপিকে ছাঁকা দৃশ্য noindex।
// SEO: Quiz + BreadcrumbList।
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QbQuestionsPage, { QB_PAGE_SIZE } from '@/components/qb/QbQuestionsPage';
import { getStudyCollections, getStudyQuestions } from '@/lib/api';
import { parsePage, toBnDigits, toBnNumber } from '@/lib/format';
import { paperCategory, readableCount, type Paper } from '@/lib/qb';
import { getQbCatalog } from '@/lib/qb-data';
import { breadcrumbSchema, pageMetadata } from '@/lib/seo';
import { absoluteUrl, pagedPath } from '@/lib/site';
import { MIN_INDEXABLE_QUESTIONS, quizSchema } from '@/lib/study';

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const SLUG = /^[a-z0-9_-]{1,191}$/i;

async function findSet(slug: string): Promise<Paper | undefined> {
  return (await getStudyCollections()).find((c) => c.slug === slug) as Paper | undefined;
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const set = await findSet(slug);
  if (!set) return { title: 'প্রশ্নসেট পাওয়া যায়নি' };
  const filtered = typeof sp.subject === 'string' || typeof sp.topic === 'string';
  return pageMetadata({
    title: `${set.name}: প্রশ্ন ও সমাধান${page > 1 ? ` — পৃষ্ঠা ${toBnDigits(page)}` : ''}`,
    description: `${set.name}-এর ${toBnNumber(readableCount(set))}টি প্রশ্ন — সঠিক উত্তর ও ব্যাখ্যাসহ। বিষয় অনুযায়ী ছেঁকে পড়ুন বা স্টাডি জোনে পরীক্ষা দিন।`,
    path: pagedPath(`/question-bank/set/${set.slug}`, page),
    index: !filtered && set.question_count >= MIN_INDEXABLE_QUESTIONS,
  });
}

export default async function SetPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const subjectSlug = typeof sp.subject === 'string' && SLUG.test(sp.subject) ? sp.subject : undefined;
  const topic = subjectSlug && typeof sp.topic === 'string' && /^\d{1,9}$/.test(sp.topic) ? Number(sp.topic) : undefined;

  const set = await findSet(slug);
  if (!set) notFound();
  const { groups, subjects } = await getQbCatalog();
  const subject = subjects.find((s) => s.slug === subjectSlug);
  const result = await getStudyQuestions({ collection: set.slug, subject: subject?.slug, topic_id: topic, page, per_page: QB_PAGE_SIZE, reading_only: true });
  if (page > 1 && page > result.meta.last_page) notFound();

  const group = groups.find((g) => g.key === paperCategory(set));
  const path = `/question-bank/set/${set.slug}`;
  const structured = [
    breadcrumbSchema([
      { name: 'প্রশ্নব্যাংক', path: '/question-bank' },
      ...(group ? [{ name: group.title, path: `/question-bank/exam/${group.key}` }] : []),
      { name: set.name, path },
    ]),
    quizSchema({ name: set.name, url: absoluteUrl(pagedPath(path, page)), about: group?.title, questions: result.data }),
  ].filter(Boolean);

  return (
    <QbQuestionsPage paper={set} groups={groups} subjects={subjects} subject={subject} topic={topic} result={result} structured={structured} />
  );
}
