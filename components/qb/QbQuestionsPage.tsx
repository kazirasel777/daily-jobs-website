// File: components/qb/QbQuestionsPage.tsx
// একটি প্রশ্নপত্র বা একটি বিষয়ের প্রশ্ন — design-wrap js/question-bank.js view() হুবহু, সার্ভারে রেন্ডার।
// পাতা বদল সাধারণ লিংকে (ক্রলার সব পাতা পায়); উত্তর দেখুন, নম্বরে লাফ ইত্যাদি QbClient-এ।
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import QbClient from '@/components/qb/QbClient';
import TrackView from '@/components/TrackView';
import { PaperCards, QbCategories, QbIntro, QuestionCardView, SubjectCards, examHref, questionLabel, setHref } from '@/components/qb/QbParts';
import { QbIco } from '@/components/redesign/Ico';
import { toBnDigits, toBnNumber } from '@/lib/format';
import { jsonLd } from '@/lib/seo';
import { paperCategory, readableCount, type Paper, type PaperGroup } from '@/lib/qb';
import type { PaginatedResponse, Question, Subject } from '@/types/job';

export const QB_PAGE_SIZE = 20;

interface Props {
  /** প্রশ্নপত্রের পাতা হলে সেই প্রশ্নপত্র */
  paper?: Paper;
  groups: PaperGroup[];
  subjects: Subject[];
  /** বাছাই করা বিষয় (বিষয়ের পাতা, বা প্রশ্নপত্রের ভেতরে বিষয় ছাঁকা) */
  subject?: Subject;
  topic?: number;
  result: PaginatedResponse<Question>;
  structured: unknown;
}

export default function QbQuestionsPage({ paper, groups, subjects, subject, topic, result, structured }: Props) {
  const set = paper?.slug;
  const page = Number(result.meta.current_page || 1);
  const total = Number(result.meta.total ?? result.data.length);
  const questions = result.data;
  const size = QB_PAGE_SIZE;
  const indexOf = (i: number) => (page - 1) * size + i + 1;
  const no = (q: Question, i: number) => q.paper_question_no || indexOf(i);
  const g = paper ? groups.find((x) => x.key === paperCategory(paper)) : undefined;
  const paperTotal = groups.reduce((n, x) => n + x.papers.length, 0);

  const url = (params: { subject?: string; topic?: number; page?: number } = {}) => {
    if (set) return setHref(set, { subject: params.subject, topic: params.topic, page: params.page && params.page > 1 ? params.page : undefined });
    const sp = new URLSearchParams();
    if (params.topic) sp.set('topic', String(params.topic));
    if (params.page && params.page > 1) sp.set('page', String(params.page));
    const q = sp.toString();
    return `/question-bank/subject/${params.subject ?? subject?.slug}${q ? `?${q}` : ''}`;
  };

  const crumbs: [string, string][] = [['প্রশ্নব্যাংক', '/question-bank']];
  if (g && set) crumbs.push([g.title, examHref(g.key)]);
  const title = paper?.name || subject?.name || '';
  const topicName = subject?.topics?.find((t) => Number(t.id) === topic)?.name;
  const filterTitle = [set && subject?.name, topicName].filter(Boolean).join(' › ');
  const sub = [filterTitle, paper?.year && toBnDigits(paper.year), `${toBnNumber(total)}টি প্রশ্ন`].filter(Boolean).join(' · ');
  const info = (q: Question) => questionLabel(q, subject?.name || (q.origin === 'past_exam' ? 'বিগত পরীক্ষার প্রশ্ন' : 'অনুশীলন'));
  const lastPage = Math.max(1, Math.ceil(total / size));

  // subjectLinks()
  const paperSize = subject && paper ? readableCount(paper) : total;
  const subjectRows = subjects.map((s) => {
    const active = s.slug === subject?.slug;
    const amount = !set ? s.question_count : active && !topic ? total : undefined;
    if (amount === 0 && !active) return null;
    const row = (
      <Link key={s.slug} href={url({ subject: s.slug })} aria-current={active && !topic ? 'page' : undefined}>
        {s.name}{' '}
        {amount == null ? <span data-count-for={s.slug}>…</span> : <span>{toBnNumber(amount)}</span>}
      </Link>
    );
    if (!active || !s.topics?.length) return row;
    const link = (t: { id: number; name: string }) => (
      <Link key={t.id} className="qb-child" href={url({ subject: s.slug, topic: t.id })} aria-current={Number(t.id) === topic ? 'page' : undefined}>
        {t.name}
      </Link>
    );
    return [
      row,
      ...s.topics
        .filter((t) => !t.parent_id)
        .map((t) => {
          const children = s.topics.filter((c) => c.parent_id === t.id);
          return children.length
            ? [
                <div key={`c-${t.id}`} className="qb-chapter">
                  {t.name}
                </div>,
                ...children.map(link),
              ]
            : link(t);
        }),
    ];
  });

  const morePapers = set
    ? (g?.papers ?? []).filter((p) => p.slug !== set).slice(0, 6)
    : groups.flatMap((x) => x.papers.slice(0, 2)).slice(0, 6);
  const moreSubjects = subjects.slice(0, 6);

  const map = (
    <>
      <div className="qb-map-head">
        <h2>
          <QbIco k="grid" />
          প্রশ্ন নম্বর
        </h2>
        {total > size && (
          <select aria-label="প্রশ্নের পরিসর" className="qb-range" defaultValue={url({ subject: subject?.slug, topic, page })}>
            {Array.from({ length: lastPage }, (_, i) => (
              <option key={i} value={url({ subject: subject?.slug, topic, page: i + 1 })}>
                {toBnDigits(i * size + 1)}–{toBnDigits(Math.min(total, (i + 1) * size))}
              </option>
            ))}
          </select>
        )}
      </div>
      <div className="qb-numbers">
        {questions.map((q, i) => (
          <button
            key={q.id}
            type="button"
            data-jump={indexOf(i)}
            aria-current={i === 0 ? 'true' : undefined}
            aria-label={`প্রশ্ন ${toBnDigits(no(q, i))}`}
          >
            {toBnDigits(no(q, i))}
          </button>
        ))}
      </div>
    </>
  );

  return (
    <div id="page" className="home-wrap qb" data-set={set} data-subject={subject?.slug}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <QbClient />
      {set && <TrackView event="question_set_view" id={set} type={g?.key} />}
      <QbIntro title={title} sub={sub} crumbs={crumbs} />
      <div className="qb-layout qb-study">
        <aside className="qb-side">
          {set && <QbCategories groups={groups} paperTotal={paperTotal} selected={g} compact />}
          <details className="home-panel qb-subjects" open>
            <summary>
              <QbIco k="book" />
              {subject?.name || 'বিষয় ও অধ্যায়'}
              <QbIco k="down" />
            </summary>
            <nav className="qb-links" aria-label="বিষয় ও অধ্যায়">
              {set && (
                <Link href={setHref(set)} aria-current={!subject ? 'page' : undefined}>
                  সব বিষয়<span>{toBnNumber(paperSize)}</span>
                </Link>
              )}
              {subjectRows}
            </nav>
          </details>
          <section id="qb-map" className="home-panel">
            {total ? map : null}
          </section>
        </aside>
        <section>
          <div id="qb-tools" className="home-panel" hidden={!total}>
            <button type="button" data-action="jump" className="qb-jump" aria-label="প্রশ্ন নম্বর বেছে নিন">
              <QbIco k="grid" />
              <span id="qb-counter">
                {toBnDigits(indexOf(0))}–{toBnDigits(Math.min(total, page * size))}
              </span>
              <QbIco k="down" />
            </button>
            <label className="qb-switch">
              <input id="qb-reveal" type="checkbox" role="switch" />
              উত্তর দেখুন
            </label>
          </div>
          <div id="qb-cards" className="qb-stack">
            {questions.length ? (
              questions.map((q, i) => <QuestionCardView key={q.id} q={q} id={indexOf(i)} no={no(q, i)} info={info(q)} currentSet={set} />)
            ) : (
              <div className="home-panel qb-message">
                এই বাছাইয়ে কোনো প্রশ্ন পাওয়া যায়নি। <Link href={set ? setHref(set) : url({})}>সব প্রশ্ন দেখুন</Link>
              </div>
            )}
          </div>
          <div id="qb-pages">
            <Pagination currentPage={page} lastPage={lastPage} hrefFor={(p) => url({ subject: subject?.slug, topic, page: p })} dense />
          </div>
          {/* আরও পড়ার লিংক: একই পরীক্ষার অন্য প্রশ্নপত্র আর বিষয়ভিত্তিক প্রশ্ন */}
          {morePapers.length > 0 && (
            <nav className="qb-more" aria-label="আরও প্রশ্নপত্র">
              <div className="qb-group-head">
                <h2 className="qb-section">
                  <QbIco k={set ? g?.key : 'layers'} />
                  {set && g ? `আরও ${g.title} প্রশ্নপত্র` : 'বিগত প্রশ্নপত্র'}
                </h2>
                <Link href={set && g ? examHref(g.key) : '/question-bank'}>
                  সব দেখুন <QbIco k="arrow" />
                </Link>
              </div>
              <div className="qb-papers">
                <PaperCards list={morePapers} />
              </div>
            </nav>
          )}
          {set && moreSubjects.length > 0 && (
            <nav className="qb-more" aria-label="বিষয়ভিত্তিক প্রশ্ন">
              <div className="qb-group-head">
                <h2 className="qb-section">
                  <QbIco k="book" />
                  বিষয়ভিত্তিক প্রশ্ন
                </h2>
                <Link href="/study">
                  পরীক্ষা দিন <QbIco k="arrow" />
                </Link>
              </div>
              <div className="qb-papers">
                <SubjectCards list={moreSubjects} />
              </div>
            </nav>
          )}
        </section>
      </div>
      <dialog id="qb-dialog" aria-label="প্রশ্ন নম্বর">
        <form method="dialog">
          <button aria-label="বন্ধ করুন">
            <QbIco k="close" />
          </button>
        </form>
        <div id="qb-dialog-body" />
      </dialog>
    </div>
  );
}
