// File: app/question-bank/subject/[slug]/page.tsx
// একটি বিষয়ের প্রশ্ন (অধ্যায়/টপিকে ছাঁকা যায়) — নতুন ডিজাইন। SEO: Quiz + BreadcrumbList; টপিক-দৃশ্য noindex।
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QbQuestionsPage, { QB_PAGE_SIZE } from '@/components/qb/QbQuestionsPage';
import { getStudyQuestions } from '@/lib/api';
import { parsePage, toBnDigits, toBnNumber } from '@/lib/format';
import { getQbCatalog } from '@/lib/qb-data';
import { breadcrumbSchema, pageMetadata } from '@/lib/seo';
import { absoluteUrl, pagedPath } from '@/lib/site';
import { MIN_INDEXABLE_QUESTIONS, quizSchema } from '@/lib/study';

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function topicFrom(raw: string | string[] | undefined): number | undefined {
  return typeof raw === 'string' && /^\d{1,9}$/.test(raw) ? Number(raw) : undefined;
}

export async function generateMetadata({ params, searchParams }: { params: Params; searchParams: SearchParams }): Promise<Metadata> {
  const { slug } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const topic = topicFrom(sp.topic);
  const { allSubjects } = await getQbCatalog();
  const subject = allSubjects.find((s) => s.slug === slug);
  if (!subject) return { title: 'বিষয় পাওয়া যায়নি' };
  const topicName = subject.topics?.find((t) => t.id === topic)?.name;
  return pageMetadata({
    title: `${topicName ? `${topicName} — ` : ''}${subject.name}: চাকরি পরীক্ষার MCQ প্রশ্ন ও উত্তর${page > 1 ? ` — পৃষ্ঠা ${toBnDigits(page)}` : ''}`,
    description: `${subject.name} বিষয়ের ${toBnNumber(subject.question_count)}টি বহুনির্বাচনী প্রশ্ন, সঠিক উত্তর ও ব্যাখ্যা — বিসিএস, ব্যাংক ও শিক্ষক নিয়োগ পরীক্ষার প্রস্তুতির জন্য, অধ্যায়ভিত্তিক।`,
    path: pagedPath(`/question-bank/subject/${subject.slug}`, page),
    index: !topic && subject.question_count >= MIN_INDEXABLE_QUESTIONS,
  });
}

export default async function SubjectPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const { slug } = await params;
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const topic = topicFrom(sp.topic);
  const { groups, subjects, allSubjects } = await getQbCatalog();
  const subject = allSubjects.find((s) => s.slug === slug);
  if (!subject) notFound();

  const result = await getStudyQuestions({ subject: subject.slug, topic_id: topic, page, per_page: QB_PAGE_SIZE });
  if (page > 1 && page > result.meta.last_page) notFound();
  const path = `/question-bank/subject/${subject.slug}`;
  const structured = [
    breadcrumbSchema([
      { name: 'প্রশ্নব্যাংক', path: '/question-bank' },
      { name: subject.name, path },
    ]),
    quizSchema({ name: `${subject.name} — প্রশ্ন ও উত্তর`, url: absoluteUrl(pagedPath(path, page)), about: subject.name, questions: result.data }),
  ].filter(Boolean);

  return (
    <QbQuestionsPage
      groups={groups}
      subjects={subjects.some((s) => s.slug === subject.slug) ? subjects : [...subjects, subject]}
      subject={subject}
      topic={topic}
      result={result}
      structured={structured}
    />
  );
}
