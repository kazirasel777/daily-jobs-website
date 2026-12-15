// File: components/home/HomeCategories.tsx
// "বিভাগ অনুযায়ী দেখুন" — design-wrap home.js sidebar()-এর হুবহু গঠন।
// সাধারণ ক্লিকে শুধু তালিকা বদলায় (client navigation); নতুন ট্যাব/মডিফায়ার ক্লিক ব্রাউজারের নিজের মতো কাজ করে।
'use client';

import { useState, useEffect, type MouseEvent } from 'react';
import Link from 'next/link';
import { Ico } from '@/components/redesign/Ico';
import { useHomeListNav } from './HomeListNav';
import { jobTone } from '@/lib/job-tone';
import { toBnNumber } from '@/lib/format';
import type { JobCategory } from '@/types/job';

interface HomeCategoriesProps {
  categories: JobCategory[];
  totalJobs: number | null;
  categoryCounts: number[];
  selectedCategory?: string;
}

export default function HomeCategories({ categories, totalJobs, categoryCounts, selectedCategory }: HomeCategoriesProps) {
  const [isOpen, setIsOpen] = useState(true);
  const nav = useHomeListNav();

  const switchTo = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!nav || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (window.matchMedia('(max-width: 800px)').matches) setIsOpen(false);
    nav.go(href);
  };

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 800px)');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => setIsOpen(!e.matches);
    onChange(mql);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  const row = (key: string, href: string, title: string, symbol: string, amount: number | null | undefined, client = true) => (
    <Link
      key={key}
      href={href}
      scroll={client ? false : undefined}
      onClick={client ? switchTo(href) : undefined}
      data-category={key}
      aria-current={(key === 'all' ? !selectedCategory : selectedCategory === key) ? 'page' : undefined}
    >
      <Ico k={symbol} />
      <span>{title}</span>
      {amount === null ? null : <b>{amount === undefined ? '—' : toBnNumber(amount)}</b>}
    </Link>
  );

  return (
    <details className="home-panel dj-filter" open={isOpen} onToggle={(e) => setIsOpen(e.currentTarget.open)}>
      <summary>
        <Ico k="all" />
        বিভাগ অনুযায়ী দেখুন
        <Ico k="down" />
      </summary>
      <nav aria-label="চাকরির বিভাগ">
        {row('all', '/', 'সকল চাকরি', 'all', totalJobs ?? undefined)}
        {categories.map((c, i) => row(c.slug, `/category/${c.slug}`, c.name, jobTone(c.slug), categoryCounts[i]))}
        {row('old', '/old-jobs', 'পুরোনো বিজ্ঞপ্তি', 'old', null, false)}
      </nav>
    </details>
  );
}
