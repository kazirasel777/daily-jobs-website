// File: app/study/page.tsx
// স্টাডি জোন — নিজের মতো পরীক্ষা (বিষয়, অধ্যায়, সময়, নেগেটিভ মার্কিং), দ্রুত পরীক্ষা, বিগত প্রশ্নপত্র,
// মডেল টেস্ট, লাইভ পরীক্ষা ও ফলাফল। নকশা design-wrap/study.html হুবহু; লগইন শুধু Google দিয়ে।
// SEO: ইনডেক্সযোগ্য, WebPage + ItemList (বিষয়ভিত্তিক প্রশ্নের পাতা) + BreadcrumbList।
// (WebApplication নয়: Google সেটাকে "সফটওয়্যার অ্যাপ" ধরে রেটিং চায়, না থাকলে Search Console-এ ত্রুটি দেখায়।)
import type { Metadata } from 'next';
import StudyGuide from '@/components/study/StudyGuide';
import StudyZone from '@/components/study/StudyZone';
import TrackView from '@/components/TrackView';
import { getStudyQuestions } from '@/lib/api';
import { getQbCatalog } from '@/lib/qb-data';
import { breadcrumbSchema, jsonLd, pageMetadata } from '@/lib/seo';
import { SITE, absoluteUrl } from '@/lib/site';

export const metadata: Metadata = {
  ...pageMetadata({
    title: 'স্টাডি জোন: অনলাইন MCQ পরীক্ষা ও মডেল টেস্ট — বিসিএস, ব্যাংক, শিক্ষক নিয়োগ',
    description:
      'বিষয় ও অধ্যায় বেছে নিজের মতো অনলাইন MCQ পরীক্ষা দিন — টাইমার, নেগেটিভ মার্কিং, সাথে সাথে ফলাফল ও ব্যাখ্যা। বিসিএস প্রিলিমিনারি, ব্যাংক ও প্রাথমিক শিক্ষক নিয়োগের মডেল টেস্ট ও বিগত প্রশ্নপত্র, বিনামূল্যে।',
    path: '/study',
  }),
  keywords: ['অনলাইন পরীক্ষা', 'মডেল টেস্ট', 'বিসিএস মডেল টেস্ট', 'MCQ পরীক্ষা', 'চাকরির প্রস্তুতি', 'ব্যাংক জব প্রস্তুতি', 'free online exam BD'],
};

const INITIAL = `<div class="home-intro sz-intro"><div><h1>স্টাডি জোন</h1>
  <p class="sub">নিজের মতো পরীক্ষা সাজিয়ে প্রস্তুতি যাচাই করুন</p></div></div>
  <p class="qb-message" role="status">স্টাডি জোন খুলছে…</p>`;

export default async function StudyPage() {
  const { subjects, groups } = await getQbCatalog();
  // নমুনা প্রশ্ন: সবচেয়ে বড় বিষয়ের প্রথম কয়েকটি
  const top = [...subjects].sort((a, b) => b.question_count - a.question_count)[0];
  const samples = top ? (await getStudyQuestions({ subject: top.slug, per_page: 4 }).catch(() => null))?.data ?? [] : [];
  const structured = [
    breadcrumbSchema([{ name: 'স্টাডি জোন', path: '/study' }]),
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      name: `স্টাডি জোন — ${SITE.name}`,
      url: absoluteUrl('/study'),
      inLanguage: 'bn',
      isAccessibleForFree: true,
      learningResourceType: 'Practice test',
      isPartOf: { '@type': 'WebSite', name: SITE.name, url: absoluteUrl('/') },
      description: 'চাকরির নিয়োগ পরীক্ষার জন্য বিষয়ভিত্তিক অনলাইন MCQ পরীক্ষা, মডেল টেস্ট ও ফলাফল।',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: 'বিষয়ভিত্তিক প্রশ্ন',
      itemListElement: subjects.map((s, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: s.name,
        url: absoluteUrl(`/question-bank/subject/${s.slug}`),
      })),
    },
  ];
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <TrackView event="study_zone_open" id="study" />
      <StudyZone initialHtml={INITIAL} />
      <StudyGuide subjects={subjects} groups={groups} samples={samples} />
    </>
  );
}
