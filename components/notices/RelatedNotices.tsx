// চাকরির পাতায় নোটিশের তালিকা (পরীক্ষার তারিখ, প্রবেশপত্র, ফলাফল)। কিছু না থাকলে কিছুই দেখায় না।
import Link from 'next/link';
import { formatDateBn } from '@/lib/format';
import { noticePath } from '@/lib/site';
import type { RelatedNotice } from '@/types/job';

function when(n: RelatedNotice): string {
  if (n.notice_status_label) return n.notice_status_label;
  if (n.event_date) return `তারিখ ${formatDateBn(n.event_date)}`;
  return n.notice_date ? `নোটিশ ${formatDateBn(n.notice_date)}` : 'নোটিশ দেখুন';
}

export default function RelatedNotices({ id, title, notices, block = false }: { id: string; title: string; notices: RelatedNotice[]; block?: boolean }) {
  if (notices.length === 0) return null;
  const cards = (
    <div className="related-jobs">
      {notices.map((n) => (
        <Link key={n.id} className="related-job" href={noticePath(n)}>
          <small>{n.kind_label}</small>
          <h3>{n.title}</h3>
          <span>{when(n)} →</span>
        </Link>
      ))}
    </div>
  );
  return block ? (
    <section className="related-block" id={id} aria-labelledby={`${id}-heading`}>
      <div className="related-title">
        <h2 id={`${id}-heading`}>{title}</h2>
        <Link href="/notices">সব নোটিশ →</Link>
      </div>
      {cards}
    </section>
  ) : (
    <section className="detail-section" id={id}>
      <h2>{title}</h2>
      <div className="mt-4">{cards}</div>
    </section>
  );
}
