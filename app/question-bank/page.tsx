// File: app/question-bank/page.tsx
// প্রশ্নব্যাংক — নতুন ডিজাইনের ক্যাটালগ। SEO: CollectionPage + ItemList (প্রশ্নপত্র ও বিষয়ের পাতা) + BreadcrumbList।
import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import QbCatalogPage from '@/components/qb/QbCatalogPage';
import { getQbCatalog } from '@/lib/qb-data';
import { breadcrumbSchema, pageMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { MIN_INDEXABLE_QUESTIONS } from '@/lib/study';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const SLUG = /^[a-z0-9_-]{1,191}$/i;

export async function generateMetadata(): Promise<Metadata> {
  const { subjects } = await getQbCatalog();
  const total = subjects.reduce((n, s) => n + s.question_count, 0);
  return {
    ...pageMetadata({
      title: 'প্রশ্নব্যাংক: বিসিএস, ব্যাংক ও শিক্ষক নিয়োগের বিগত প্রশ্ন, উত্তর ও ব্যাখ্যা',
      description:
        'বিসিএস প্রিলিমিনারি, ব্যাংক, প্রাথমিক শিক্ষক ও শিক্ষক নিবন্ধন (এনটিআরসিএ) পরীক্ষার বিগত প্রশ্নপত্র — সঠিক উত্তর ও ব্যাখ্যাসহ। বিষয় ও অধ্যায়ভিত্তিক MCQ পড়ুন, স্টাডি জোনে নিজে পরীক্ষা দিন।',
      path: '/question-bank',
      index: total >= MIN_INDEXABLE_QUESTIONS,
    }),
    keywords: ['প্রশ্নব্যাংক', 'বিসিএস প্রশ্ন', 'বিগত প্রশ্ন', 'চাকরির পরীক্ষার প্রশ্ন', 'MCQ প্রশ্ন ও উত্তর', 'ব্যাংক নিয়োগ প্রশ্ন', 'প্রাথমিক শিক্ষক নিয়োগ প্রশ্ন'],
  };
}

export default async function QuestionBankPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  // পুরোনো ঠিকানা: ?collection= / ?subject= / ?exam= এখন নিজস্ব পাতায়।
  if (typeof params.collection === 'string' && SLUG.test(params.collection)) permanentRedirect(`/question-bank/set/${params.collection}`);
  if (typeof params.set === 'string' && SLUG.test(params.set)) permanentRedirect(`/question-bank/set/${params.set}`);
  if (typeof params.subject === 'string' && SLUG.test(params.subject)) permanentRedirect(`/question-bank/subject/${params.subject}`);
  if (typeof params.exam === 'string' && SLUG.test(params.exam)) permanentRedirect(`/question-bank/exam/${params.exam}`);
  if (params.page !== undefined) permanentRedirect('/question-bank');

  const { groups, subjects, papers } = await getQbCatalog();
  const items = [
    ...papers.map((p) => ({ name: p.name, url: absoluteUrl(`/question-bank/set/${p.slug}`) })),
    ...subjects.map((s) => ({ name: `${s.name} — প্রশ্ন ও উত্তর`, url: absoluteUrl(`/question-bank/subject/${s.slug}`) })),
  ];
  const structured = [
    breadcrumbSchema([{ name: 'প্রশ্নব্যাংক', path: '/question-bank' }]),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: 'প্রশ্নব্যাংক',
      url: absoluteUrl('/question-bank'),
      inLanguage: 'bn',
      description: 'চাকরির নিয়োগ পরীক্ষার বিগত প্রশ্ন, উত্তর ও ব্যাখ্যা',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: items.length,
        itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, url: it.url })),
      },
    },
  ];
  return <QbCatalogPage groups={groups} subjects={subjects} structured={structured} />;
}
