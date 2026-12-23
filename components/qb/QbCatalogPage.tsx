// File: components/qb/QbCatalogPage.tsx
// প্রশ্নব্যাংকের ক্যাটালগ (সব বিভাগ বা একটি বিভাগ) — design-wrap catalog() হুবহু, সার্ভারে রেন্ডার।
import QbCatalog from '@/components/qb/QbCatalog';
import QbClient from '@/components/qb/QbClient';
import { BookArt, QbCategories, QbIntro } from '@/components/qb/QbParts';
import { jsonLd } from '@/lib/seo';
import type { PaperGroup } from '@/lib/qb';
import type { Subject } from '@/types/job';

export default function QbCatalogPage({
  groups,
  subjects,
  selectedKey,
  title,
  structured,
}: {
  groups: PaperGroup[];
  subjects: Subject[];
  selectedKey?: string;
  /** একটি বিভাগের পাতায় বিভাগের নাম (h1); মূল পাতায় "প্রশ্নব্যাংক"। */
  title?: string;
  structured: unknown;
}) {
  const selected = groups.find((g) => g.key === selectedKey);
  const paperTotal = groups.reduce((n, g) => n + g.papers.length, 0);
  return (
    <div id="page" className="home-wrap qb">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <QbClient />
      <QbIntro
        title={title ?? 'প্রশ্নব্যাংক'}
        crumbs={title ? [['প্রশ্নব্যাংক', '/question-bank']] : []}
        sub="বিগত পরীক্ষার প্রশ্ন, উত্তর ও ব্যাখ্যা"
        art={<BookArt />} />
      <div className="qb-layout qb-catalog">
        <aside className="qb-side">
          <QbCategories groups={groups} paperTotal={paperTotal} selected={selected} />
        </aside>
        <QbCatalog groups={groups} selectedKey={selectedKey} subjects={subjects} />
      </div>
    </div>
  );
}
