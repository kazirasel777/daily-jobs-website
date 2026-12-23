// File: components/qb/QbParts.tsx
// প্রশ্নব্যাংকের সার্ভার-অংশ: intro, বিভাগের তালিকা, প্রশ্নপত্রের কার্ড, প্রশ্নের কার্ড।
// design-wrap js/question-bank.js-এর intro(), categories(), paperList(), card() হুবহু।
import { Fragment } from 'react';
import Link from 'next/link';
import { Chevron, QbIco } from '@/components/redesign/Ico';
import { stripHtml, toBnDigits, toBnNumber } from '@/lib/format';
import { OPTION_LABELS, paperCategory, paperHue, paperLabel, readableCount, type Paper, type PaperGroup } from '@/lib/qb';
import type { Question, Subject } from '@/types/job';

export function BookArt() {
  return (
    <svg className="qb-book-art" aria-hidden="true" viewBox="0 0 202 84" fill="none" strokeLinejoin="round" strokeLinecap="round">
      <path d="M9 64C26 57 29 28 66 26C109 24 132 0 165 23Q190 40 183 65Z" fill="#e5efe5" />
      <path d="M16 68H188M45 74H148" stroke="#bfd4c4" strokeWidth="1.5" />
      <g stroke="#377961" strokeWidth="1.6">
        <path d="M89 65Q58 56 31 63L44 23Q75 16 96 31Q117 16 148 23L161 63Q132 56 102 65Q96 71 89 65Z" fill="#86bca4" />
        <path d="M96 64Q69 51 35 59L49 20Q73 15 96 29Q119 15 143 20L157 59Q123 51 96 64Z" fill="#d9eadd" />
        <path d="M96 63Q75 48 41 54L54 15Q75 11 96 26Q117 11 138 15L151 54Q117 48 96 63Z" fill="#fffef7" />
        <path d="M96 26V63" />
        <path d="M120 17L126 15L130 36L126 34L123 38Z" fill="#da9d44" stroke="#ab742b" />
        <path d="M60 25Q73 24 87 32M58 32Q73 31 86 39M56 39Q66 38 76 42M106 32L114 28M106 39L116 35M106 46Q121 38 138 41" stroke="#abc4b0" />
      </g>
      <g transform="translate(166 6) rotate(33)" stroke="#276b54" strokeWidth="1.4">
        <rect width="11" height="46" rx="3" fill="#68ae91" />
        <path d="M0 8H11V44H0Z" fill="#f4cc76" stroke="#aa7a34" />
        <path d="M5.5 9V43" stroke="#d59f46" />
        <path d="M0 44H11L5.5 56Z" fill="#fff4d9" />
        <path d="M4 53H7L5.5 56Z" fill="#28634b" />
      </g>
      <path d="M29 30V40M24 35H34M174 49V57M170 53H178" stroke="#6a9b82" strokeWidth="2" />
      <circle cx="42" cy="16" r="2.5" fill="#cf9444" />
    </svg>
  );
}

export function QbIntro({
  title,
  sub,
  crumbs = [],
  art,
}: {
  title: string;
  sub: string;
  crumbs?: [string, string][];
  art?: React.ReactNode;
}) {
  return (
    <div className="home-intro">
      <div>
        {crumbs.length > 0 && (
          <nav className="qb-crumbs" aria-label="পাতার অবস্থান">
            {crumbs.map(([label, href], i) => (
              <Fragment key={href}>
                {i > 0 && <Chevron />}
                <Link href={href}>{label}</Link>
              </Fragment>
            ))}
          </nav>
        )}
        <h1>{title}</h1>
        <p className="sub">{sub}</p>
      </div>
      {art ?? (
        <div className="home-intro-art" aria-hidden="true">
          <span className="home-sketch-page" />
          <span className="home-sketch-case">
            <QbIco k="book" />
          </span>
          <span className="home-sketch-dot" />
        </div>
      )}
    </div>
  );
}

export const examHref = (key?: string) => (key ? `/question-bank/exam/${key}` : '/question-bank');
export const setHref = (slug: string, params: Record<string, string | number | undefined> = {}) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '' && v !== null) sp.set(k, String(v));
  const q = sp.toString();
  return `/question-bank/set/${slug}${q ? `?${q}` : ''}`;
};

/** বিভাগের তালিকা (catalog-এ পূর্ণ, প্রশ্নপত্রের পাতায় ছোট details)। */
export function QbCategories({
  groups,
  paperTotal,
  selected,
  compact = false,
}: {
  groups: PaperGroup[];
  paperTotal: number;
  selected?: PaperGroup;
  compact?: boolean;
}) {
  const rows = (
    <>
      <Link href={examHref()} aria-current={!selected ? 'page' : undefined}>
        <QbIco k="layers" />
        সব বিভাগ<span>{toBnNumber(paperTotal)}</span>
      </Link>
      {groups.map((g) => (
        <Link key={g.key} href={examHref(g.key)} aria-current={g === selected ? 'page' : undefined}>
          <QbIco k={g.key} />
          {g.title}
          <span>{toBnNumber(g.papers.length)}</span>
        </Link>
      ))}
    </>
  );
  if (compact) {
    return (
      <details className="home-panel qb-picker">
        <summary>
          <QbIco k={selected?.key} />
          {selected?.title || 'পরীক্ষার বিভাগ'}
          <QbIco k="down" />
        </summary>
        <nav className="qb-links">{rows}</nav>
      </details>
    );
  }
  return (
    <>
      <nav className="home-panel qb-links qb-categories">
        <h2>
          <QbIco k="grid" />
          পরীক্ষার বিভাগ
        </h2>
        {rows}
      </nav>
      <label className="qb-mobile-category home-panel">
        <QbIco k="grid" />
        বিভাগ
        <select aria-label="পরীক্ষার বিভাগ" defaultValue={examHref(selected?.key)} data-navigate="">
          <option value={examHref()}>সব বিভাগ</option>
          {groups.map((g) => (
            <option key={g.key} value={examHref(g.key)}>
              {g.title}
            </option>
          ))}
        </select>
      </label>
    </>
  );
}

export function PaperCards({ list }: { list: Paper[] }) {
  return (
    <>
      {list.map((p) => {
        const { badge, phase, title } = paperLabel(p);
        return (
          <Link
            key={p.slug}
            className="home-panel qb-paper"
            style={{ '--qb-hue': paperHue(paperCategory(p)) } as React.CSSProperties}
            href={setHref(p.slug)}
          >
            <div className="qb-edition">
              {badge ? badge : <QbIco k="other" />}
              {phase && <span>{phase}</span>}
            </div>
            <h3>{title}</h3>
            <p>{toBnNumber(readableCount(p))}টি প্রশ্ন</p>
            <QbIco k="arrow" />
          </Link>
        );
      })}
    </>
  );
}

/** বিষয়ভিত্তিক প্রশ্নের পাতার কার্ড (প্রশ্নপত্রের কার্ডের একই নকশা)। */
export function SubjectCards({ list }: { list: Subject[] }) {
  return (
    <>
      {list.map((s) => (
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
    </>
  );
}

function Illustration({ q }: { q: Question }) {
  const stim = q.stimulus;
  if (!stim) return null;
  const src = stim.image?.url;
  const photo =
    typeof src === 'string' && /^(https?:\/\/|\/(?!\/))/.test(src) ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img loading="lazy" src={src} alt={stim.image?.alt || 'প্রশ্নের চিত্র'} />
    ) : null;
  if (!stim.body && !stim.title && !photo) return null;
  return (
    <div className="qb-stim">
      <strong>{stim.title}</strong>
      {photo}
      {stripHtml(stim.body)}
    </div>
  );
}

/** একটি প্রশ্নের কার্ড। সঠিক উত্তর HTML-এ থাকে (SEO), "উত্তর দেখুন" চালু করলে দেখা যায়। */
type Named = string | { name?: string | null; slug?: string | null } | null | undefined;
const nameOf = (v: Named) => (typeof v === 'object' ? v?.name ?? '' : v ?? '');

/** প্রস্তাবিত API ঘর: প্রশ্নের বিষয় › অধ্যায় › টপিক (না থাকলে fallback লেখা)। */
export function questionLabel(q: Question, fallback: string): string {
  const x = q as Question & { subject?: Named; chapter?: Named; topic?: Named };
  return [nameOf(x.subject), nameOf(x.chapter), nameOf(x.topic)].filter(Boolean).join(' › ') || fallback;
}

/** design-wrap origin(): প্রশ্নটি আর কোন কোন প্রশ্নপত্রে এসেছে (প্রস্তাবিত API ঘর `sources`)। */
function QuestionSources({ q, currentSet }: { q: Question; currentSet?: string }) {
  type Src = { slug?: string; paper_slug?: string; collection_slug?: string; name?: string; paper_name?: string; collection_name?: string; year?: number; paper_question_no?: number; question_no?: number; exam_type?: string };
  const list = ((q as Question & { sources?: Src[] }).sources ?? []).filter(
    (s) => !currentSet || (s.paper_slug || s.slug || s.collection_slug) !== currentSet,
  );
  if (!list.length) return null;
  return (
    <details className="qb-sources">
      <summary>
        <QbIco k="layers" />
        {currentSet ? 'আরও ' : ''}
        {toBnNumber(list.length)} জায়গায় এসেছে
        <QbIco k="down" />
      </summary>
      {list.map((s, i) => {
        const slug = s.paper_slug || s.slug || s.collection_slug;
        const num = s.paper_question_no || s.question_no;
        const text = [s.exam_type, s.paper_name || s.name || s.collection_name, s.year && toBnDigits(s.year), num && `প্রশ্ন ${toBnDigits(num)}`]
          .filter(Boolean)
          .join(' · ');
        return slug ? (
          <Link key={i} href={setHref(slug)}>
            {text}
            <QbIco k="arrow" />
          </Link>
        ) : (
          <p key={i}>{text}</p>
        );
      })}
    </details>
  );
}

export function QuestionCardView({ q, id, no, info, currentSet }: { q: Question; id: number; no: number; info: string; currentSet?: string }) {
  return (
    <article className="qb-card home-panel" id={`q-${id}`} tabIndex={-1}>
      <div className="qb-meta">
        <b>প্রশ্ন {toBnDigits(no)}</b>
        <span>{info}</span>
      </div>
      <Illustration q={q} />
      <h2>{q.question_text}</h2>
      <div className="qb-options">
        {Object.entries(OPTION_LABELS).map(([k, label]) => {
          const text = q.options?.[k as keyof Question['options']];
          if (!text) return null;
          const correct = q.scored !== false && q.correct_option === k;
          return (
            <div key={k} className={`qb-option${correct ? ' right' : ''}`}>
              <b>{label}</b>
              <span>{text}</span>
              {correct && (
                <span className="qb-mark">
                  <QbIco k="check" />
                  <span className="home-sr">সঠিক উত্তর</span>
                </span>
              )}
            </div>
          );
        })}
      </div>
      {q.scored === false && (
        <p className="qb-note">
          <b>{q.answer_note || 'কোনো সঠিক অপশন নেই'}</b>
          <span>প্রশ্নটি শুধু পড়ার জন্য রাখা হয়েছে, পরীক্ষা ও স্কোরে ধরা হয় না।</span>
        </p>
      )}
      <div className="qb-foot">
        {q.explanation && (
          <details className="qb-explain">
            <summary>
              <QbIco k="book" />
              ব্যাখ্যা
              <QbIco k="down" />
            </summary>
            <div>{q.explanation}</div>
          </details>
        )}
        <QuestionSources q={q} currentSet={currentSet} />
      </div>
    </article>
  );
}

