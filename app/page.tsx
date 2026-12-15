// File: app/page.tsx
import type { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import HomeView from '@/components/home/HomeView';
import '@/components/home/home.css';

import { getJobCategories } from '@/lib/api';
import { getCategoryCounts, getHomeExtras, getJobListSafe } from '@/lib/home-data';
import { parsePage, toBnDigits } from '@/lib/format';
import { SITE, pagedPath } from '@/lib/site';
import { pageMetadata } from '@/lib/seo';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const page = parsePage((await searchParams).page);
  if (page > 1) {
    return pageMetadata({
      title: `সর্বশেষ চাকরির বিজ্ঞপ্তি — পৃষ্ঠা ${toBnDigits(page)}`,
      description: `দৈনিক চাকরিতে প্রকাশিত সক্রিয় নিয়োগ বিজ্ঞপ্তির তালিকা, পৃষ্ঠা ${toBnDigits(page)}। প্রতিটি বিজ্ঞপ্তিতে আবেদনের শেষ তারিখ, পদসংখ্যা ও কর্মস্থল দেখুন।`,
      path: pagedPath('/', page),
    });
  }
  return pageMetadata({
    title: `${SITE.name} | আজকের সরকারি, ব্যাংক ও বেসরকারি চাকরির বিজ্ঞপ্তি`,
    absoluteTitle: true,
    description: SITE.description,
    path: '/',
  });
}

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;

  // Legacy URLs: the old home page carried search and category filters as parameters.
  const legacyQuery = typeof params.q === 'string' ? params.q : typeof params.search === 'string' ? params.search : '';
  if (legacyQuery.trim()) {
    permanentRedirect(`/search?q=${encodeURIComponent(legacyQuery.trim())}`);
  }
  if (typeof params.category === 'string' && /^[a-z0-9_-]{1,100}$/.test(params.category) && params.category !== 'all') {
    permanentRedirect(`/category/${params.category}`);
  }

  const page = parsePage(params.page);
  const isFirstPage = page === 1;

  const [jobsRes, categories] = await Promise.all([getJobListSafe({ page }), getJobCategories()]);

  if (jobsRes && page > 1 && page > jobsRes.meta.last_page) notFound();

  // Front-page extras are only fetched for page 1.
  const [{ totalJobs, categoryCounts }, extras] = await Promise.all([
    getCategoryCounts(categories),
    isFirstPage ? getHomeExtras() : Promise.resolve({ closingSoon: [], notices: [] }),
  ]);

  return (
    <HomeView
      categories={categories}
      totalJobs={totalJobs}
      categoryCounts={categoryCounts}
      jobsRes={jobsRes}
      page={page}
      closingSoon={extras.closingSoon}
      isSiteSchemaNeeded={isFirstPage}
      notices={extras.notices}
    />
  );
}
