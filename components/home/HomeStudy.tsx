// File: components/home/HomeStudy.tsx
// "প্রশ্নব্যাংক ও প্রস্তুতি" — design-wrap home.js studyBlock() হুবহু; ট্যাব বদলালে ডান পাশের তিনটি লিংক বদলায়।
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Ico } from '@/components/redesign/Ico';

type Key = 'bcs' | 'bank' | 'teacher' | 'recent';

const PREPARATION: Record<Key, [string, [string, string][]]> = {
  bcs: ['বিসিএস', [
    ['বিসিএস প্রিলিমিনারি', '/question-bank/exam/bcs'],
    ['বাংলা ভাষা ও সাহিত্য', '/question-bank/subject/bangla-language-and-literature'],
    ['মানসিক দক্ষতা', '/question-bank/subject/mental-ability'],
  ]],
  bank: ['ব্যাংক', [
    ['গণিত', '/question-bank/subject/mathematical-reasoning'],
    ['ইংরেজি', '/question-bank/subject/english-language-and-literature'],
    ['নিজের মতো পরীক্ষা দিন', '/study'],
  ]],
  teacher: ['শিক্ষক নিয়োগ', [
    ['প্রাথমিক সহকারী শিক্ষক', '/question-bank/exam/primary'],
    ['শিক্ষক নিবন্ধন', '/question-bank/exam/ntrca'],
    ['বিষয়ভিত্তিক অনুশীলন', '/study?mode=custom'],
  ]],
  recent: ['সাম্প্রতিক পরীক্ষা', [
    ['সকল প্রশ্নপত্র', '/question-bank'],
    ['মডেল টেস্ট ও অনুশীলন', '/study?mode=model'],
    ['পরীক্ষার নোটিশ', '/notices'],
  ]],
};

export default function HomeStudy() {
  const [active, setActive] = useState<Key>('bcs');
  return (
    <section className="dj-block">
      <div className="dj-section-title">
        <h2>প্রশ্নব্যাংক ও প্রস্তুতি</h2>
      </div>
      <div className="home-panel home-study-block">
        <div className="home-study-left">
          <h3>প্রস্তুতি হোক আরও গোছানো।</h3>
          <p>বিভাগ বেছে প্রশ্নসেট দেখুন।</p>
          <div className="home-study-tabs">
            {(Object.keys(PREPARATION) as Key[]).map((key) => (
              <button
                key={key}
                type="button"
                data-study={key}
                className={key === active ? 'active' : ''}
                aria-pressed={key === active}
                onClick={() => setActive(key)}
              >
                {PREPARATION[key][0]}
              </button>
            ))}
          </div>
        </div>
        {/* সব ট্যাবের লিংক HTML-এ থাকে (সার্চ ইঞ্জিন সব পাতা খুঁজে পায়); দেখা যায় শুধু বাছা ট্যাব। */}
        {(Object.keys(PREPARATION) as Key[]).map((key) => (
          <div key={key} className="home-study-sets" hidden={key !== active} style={key === active ? undefined : { display: 'none' }}>
            {PREPARATION[key][1].map(([title, href]) => (
              <Link key={href} className="home-study-item" href={href}>
                <strong>{title}</strong>
                <Ico k="arrow" />
              </Link>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}
