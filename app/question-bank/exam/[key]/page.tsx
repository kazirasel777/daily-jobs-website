// File: app/question-bank/exam/[key]/page.tsx
// একটি পরীক্ষার বিভাগ (বিসিএস, ব্যাংক…) — সব প্রশ্নপত্র, নতুন আগে। প্রশ্নপত্র না থাকলে noindex।
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import QbCatalogPage from '@/components/qb/QbCatalogPage';
import { GROUP_DEFS, GROUP_KEYS } from '@/lib/qb';
import { getQbCatalog } from '@/lib/qb-data';
import { breadcrumbSchema, pageMetadata } from '@/lib/seo';
import { absoluteUrl } from '@/lib/site';
import { toBnNumber } from '@/lib/format';

type Params = Promise<{ key: string }>;

async function load(key: string) {
  const data = await getQbCatalog();
  const group = data.groups.find((g) => g.key === key);
  if (!group && !GROUP_KEYS.includes(key)) return null;
  const title = group?.title ?? GROUP_DEFS.find((d) => d[0] === key)?.[1] ?? key;
  return { ...data, group, title };
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { key } = await params;
  const data = await load(key);
  if (!data) return { title: 'বিভাগ পাওয়া যায়নি' };
  const n = data.group?.papers.length ?? 0;
  return pageMetadata({
    title: `${data.title} প্রশ্নপত্র: বিগত পরীক্ষার প্রশ্ন ও সমাধান`,
    description: `${data.title} নিয়োগ পরীক্ষার ${n ? `${toBnNumber(n)}টি ` : ''}বিগত প্রশ্নপত্র — প্রতিটি প্রশ্নের সঠিক উত্তর ও ব্যাখ্যাসহ, নতুন পরীক্ষা আগে।`,
    path: `/question-bank/exam/${key}`,
    index: n > 0,
  });
}

export default async function ExamCategoryPage({ params }: { params: Params }) {
  const { key } = await params;
  const data = await load(key);
  if (!data) notFound();
  const papers = data.group?.papers ?? [];
  const structured = [
    breadcrumbSchema([
      { name: 'প্রশ্নব্যাংক', path: '/question-bank' },
      { name: data.title, path: `/question-bank/exam/${key}` },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: `${data.title} প্রশ্নপত্র`,
      url: absoluteUrl(`/question-bank/exam/${key}`),
      inLanguage: 'bn',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: papers.length,
        itemListElement: papers.map((p, i) => ({ '@type': 'ListItem', position: i + 1, name: p.name, url: absoluteUrl(`/question-bank/set/${p.slug}`) })),
      },
    },
  ];
  return <QbCatalogPage groups={data.groups} subjects={data.subjects} selectedKey={key} title={`${data.title} প্রশ্নপত্র`} structured={structured} />;
}
