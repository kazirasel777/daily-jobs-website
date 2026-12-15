// File: components/home/HomeCategories.tsx
'use client';

import { useState, useEffect, type MouseEvent } from 'react';
import Link from 'next/link';
import HomeIcon, { type HomeIconName } from './HomeIcons';
import { useHomeListNav } from './HomeListNav';
import { toBnNumber } from '@/lib/format';
import type { JobCategory } from '@/types/job';

interface HomeCategoriesProps {
  categories: JobCategory[];
  totalJobs: number | null;
  categoryCounts: number[];
  selectedCategory?: string;
}

function getCategoryIcon(slug: string): HomeIconName {
  if (slug.includes('govt')) return 'building';
  if (slug.includes('bank')) return 'bank';
  if (slug.includes('private') || slug.includes('company')) return 'case';
  if (slug.includes('ngo')) return 'heart';
  return 'case';
}

export default function HomeCategories({
  categories,
  totalJobs,
  categoryCounts,
  selectedCategory,
}: HomeCategoriesProps) {
  const [isOpen, setIsOpen] = useState(true);
  const nav = useHomeListNav();

  // সাধারণ ক্লিকে শুধু তালিকা বদলায় (client navigation); নতুন ট্যাব/মডিফায়ার ক্লিক ব্রাউজারের নিজের মতো কাজ করে।
  const switchTo = (href: string) => (e: MouseEvent<HTMLAnchorElement>) => {
    if (!nav || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (window.matchMedia('(max-width: 800px)').matches) setIsOpen(false);
    nav.go(href);
  };

  useEffect(() => {
    const mql = window.matchMedia('(max-width: 800px)');
    const onChange = (e: MediaQueryListEvent | MediaQueryList) => {
      setIsOpen(!e.matches);
    };
    onChange(mql);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);

  return (
    <details
      className="home-categories home-panel"
      id="category-panel"
      open={isOpen}
      onToggle={(e) => setIsOpen(e.currentTarget.open)}
    >
      <summary>
        <HomeIcon name="grid" />
        বিভাগ অনুযায়ী দেখুন
        <HomeIcon name="chevron" className="chevron" />
      </summary>
      <div className="home-category-list">
        <Link
          href="/"
          scroll={false}
          onClick={switchTo('/')}
          aria-current={!selectedCategory ? 'page' : undefined}
          className={`home-category ${!selectedCategory ? 'active' : ''}`}
        >
          <HomeIcon name="grid" />
          <span>সকল চাকরি</span>
          <span className="count">{totalJobs !== null ? toBnNumber(totalJobs) : '—'}</span>
        </Link>
        {categories.map((c, i) => {
          const count = categoryCounts[i];
          const isSelected = selectedCategory === c.slug;
          return (
            <Link
              key={c.slug}
              href={`/category/${c.slug}`}
              scroll={false}
              onClick={switchTo(`/category/${c.slug}`)}
              aria-current={isSelected ? 'page' : undefined}
              className={`home-category ${isSelected ? 'active' : ''}`}
            >
              <HomeIcon name={getCategoryIcon(c.slug)} />
              <span>{c.name}</span>
              <span className="count">{count !== undefined ? toBnNumber(count) : '—'}</span>
            </Link>
          );
        })}
        {/* ক্যাটাগরি তালিকার শেষে ("অন্যান্য চাকরি"-র নিচে) একবার — পুরোনো বিজ্ঞপ্তির তালিকা */}
        <Link href="/old-jobs" className="home-category">
          <HomeIcon name="clock" />
          <span>পুরোনো বিজ্ঞপ্তি</span>
        </Link>
      </div>
    </details>
  );
}
