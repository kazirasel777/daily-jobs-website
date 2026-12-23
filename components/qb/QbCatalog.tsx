'use client';
// প্রশ্নব্যাংকের ক্যাটালগ — design-wrap catalog(): খোঁজার ঘর, বিভাগের তাক, একটি বিভাগের সব প্রশ্নপত্র।
// প্রথম দৃশ্য সার্ভারেই রেন্ডার হয় (SEO), খুঁজলে ব্রাউজারেই ছেঁকে দেখায়।
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { Ico, QbIco } from '@/components/redesign/Ico';
import { PaperCards, examHref } from '@/components/qb/QbParts';
import { toBnNumber } from '@/lib/format';
import { enDigits, type PaperGroup } from '@/lib/qb';
import type { Subject } from '@/types/job';

const normalize = (s: string) =>
  enDigits(s).normalize('NFC').toLowerCase().replace(/[-()]/g, ' ').replace(/প্রশ্নপত্র|প্রশ্ন/g, '').trim();

export default function QbCatalog({
  groups,
  selectedKey,
  subjects,
}: {
  groups: PaperGroup[];
  selectedKey?: string;
  subjects: Subject[];
}) {
  const [term, setTerm] = useState('');
  const selected = groups.find((g) => g.key === selectedKey);
  const featured = useMemo(() => [...groups].sort((a, b) => b.questionCount - a.questionCount).slice(0, 5), [groups]);
  const q = normalize(term);

  let library: React.ReactNode;
  if (!q && !selectedKey) {
    library = (
      <>
        <div className="qb-shelves">
          {featured.map((g) => {
            const more = g.papers.length > 3;
            return (
              <section key={g.key} className="qb-preview" style={{ '--slots': Math.min(3, g.papers.length) } as React.CSSProperties}>
                <div className="qb-group-head">
                  <h2 className="qb-section">
                    <QbIco k={g.key} />
                    {g.title}
                    <span>{toBnNumber(g.papers.length)}টি</span>
                  </h2>
                  {more && (
                    <Link href={examHref(g.key)} aria-label={`${g.title} বিভাগের সব প্রশ্নপত্র দেখুন`}>
                      সব দেখুন <QbIco k="arrow" />
                    </Link>
                  )}
                </div>
                <div className="qb-papers">
                  <PaperCards list={g.papers.slice(0, 3)} />
                </div>
              </section>
            );
          })}
        </div>
        {/* প্রশ্নপত্র প্রকাশের আগ পর্যন্ত বিষয়ভিত্তিক প্রশ্নের পাতাগুলোই প্রবেশপথ (একই কার্ডের নকশা)। */}
        {groups.length === 0 && subjects.length > 0 && (
          <section className="qb-preview" style={{ '--slots': 3 } as React.CSSProperties}>
            <div className="qb-group-head">
              <h2 className="qb-section">
                <QbIco k="book" />
                বিষয়ভিত্তিক প্রশ্ন
                <span>{toBnNumber(subjects.length)}টি</span>
              </h2>
            </div>
            <div className="qb-papers">
              {subjects.map((s) => (
                <Link
                  key={s.slug}
                  className="home-panel qb-paper"
                  style={{ '--qb-hue': 148 } as React.CSSProperties}
                  href={`/question-bank/subject/${s.slug}`}
                >
                  <div className="qb-edition">
                    <QbIco k="book" />
                  </div>
                  <h3>{s.name}</h3>
                  <p>{toBnNumber(s.question_count)}টি প্রশ্ন</p>
                  <QbIco k="arrow" />
                </Link>
              ))}
            </div>
          </section>
        )}
      </>
    );
  } else {
    const matches = q
      ? groups.flatMap((g) =>
          g.papers.filter((p) => {
            const text = normalize([p.name, p.slug, p.year, g.title].join(' '));
            return q.split(/\s+/).every((t) => text.includes(t));
          }),
        )
      : selected?.papers ?? [];
    const subjectMatches = q && groups.length === 0 ? subjects.filter((s) => normalize(s.name).includes(q)) : [];
    const title = q ? 'সব বিভাগে অনুসন্ধান' : `${selected?.title || ''} প্রশ্নপত্র`;
    library = (
      <>
        <h2 className="qb-section">
          {title}
          <span>{toBnNumber(matches.length + subjectMatches.length)}টি</span>
        </h2>
        <div className="qb-papers">
          <PaperCards list={matches} />
          {subjectMatches.map((s) => (
            <Link key={s.slug} className="home-panel qb-paper" style={{ '--qb-hue': 148 } as React.CSSProperties} href={`/question-bank/subject/${s.slug}`}>
              <div className="qb-edition">
                <QbIco k="book" />
              </div>
              <h3>{s.name}</h3>
              <p>{toBnNumber(s.question_count)}টি প্রশ্ন</p>
              <QbIco k="arrow" />
            </Link>
          ))}
        </div>
        {matches.length + subjectMatches.length ? null : <p className="qb-message">কোনো প্রশ্নপত্র পাওয়া যায়নি।</p>}
      </>
    );
  }

  return (
    <section>
      <label className="qb-search home-panel">
        <Ico k="search" />
        <input
          type="search"
          aria-label="সব বিভাগের প্রশ্নপত্র খুঁজুন"
          placeholder="প্রশ্নপত্র খুঁজুন, যেমন ৪৭তম বিসিএস"
          autoComplete="off"
          value={term}
          onChange={(e) => setTerm(e.target.value)}
        />
      </label>
      <div id="qb-library" aria-live="polite">
        {library}
      </div>
    </section>
  );
}
