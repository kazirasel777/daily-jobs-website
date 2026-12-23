// চাকরি ও নোটিশের পাতা থেকে প্রস্তুতির পাতায় যাওয়ার লিংক। সংশ্লিষ্ট পরীক্ষার প্রশ্নপত্র থাকলে সেগুলোর নামসহ।
import Link from 'next/link';
import { examHref, setHref } from '@/components/qb/QbParts';
import type { PaperGroup } from '@/lib/qb';

export default function PrepLinks({ group }: { group?: PaperGroup }) {
  return (
    <section className="detail-note detail-prep">
      <h3>{group ? `${group.title} পরীক্ষার প্রস্তুতি` : 'পরীক্ষার প্রস্তুতি'}</h3>
      <p>{group ? 'বিগত পরীক্ষার প্রশ্ন, সঠিক উত্তর ও ব্যাখ্যা।' : 'বিগত প্রশ্ন পড়ুন, নিজের মতো পরীক্ষা দিন।'}</p>
      {group?.papers.slice(0, 3).map((p) => (
        <Link key={p.slug} href={setHref(p.slug)}>
          {p.name} →
        </Link>
      ))}
      <Link href={examHref(group?.key)}>{group ? `সব ${group.title} প্রশ্নপত্র →` : 'প্রশ্নব্যাংক →'}</Link>
      <Link href="/study">স্টাডি জোনে পরীক্ষা দিন →</Link>
    </section>
  );
}
