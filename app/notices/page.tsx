// File: app/notices/page.tsx
// নোটিশ ও ফলাফল — নতুন ডিজাইন (design-wrap/index.html + js/notices.js + custom.css-এর notice-board) হুবহু।
// প্রতিটি সারি নোটিশের নিজস্ব পাতায় (/notices/{slug}) নেয়।
// SEO: ফিল্টার ছাড়া পাতাগুলো (?page=N সহ) self-canonical ও ইনডেক্সযোগ্য; ফিল্টার করা দৃশ্য noindex, follow।
// CollectionPage + ItemList + BreadcrumbList structured data।
import type { Metadata } from 'next';
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import NoticeHashRedirect from '@/components/notices/NoticeHashRedirect';
import { NoticeBoardClient, NoticeThumbImage } from '@/components/notices/NoticeBoardClient';
import { Ico, Chevron } from '@/components/redesign/Ico';
import { getNotices, type GetNoticesParams } from '@/lib/api';
import { daysUntil, dhakaDateString, formatDateBn, parsePage, toBnDigits, toBnNumber } from '@/lib/format';
import { breadcrumbSchema, jsonLd, pageMetadata } from '@/lib/seo';
import { absoluteUrl, noticePath } from '@/lib/site';
import type { PublicNotice } from '@/types/notice';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const PER_PAGE = 10;

interface Filter {
  key: string;
  label: string;
  heading: string;
  params: Pick<GetNoticesParams, 'type' | 'kind'>;
}

const FILTERS: Filter[] = [
  { key: 'all', label: 'সকল নোটিশ', heading: 'নিয়োগ পরীক্ষার নোটিশ, সময়সূচি, প্রবেশপত্র ও ফলাফল', params: {} },
  { key: 'exam_schedule', label: 'পরীক্ষার সময়সূচি', heading: 'নিয়োগ পরীক্ষার সময়সূচি', params: { kind: 'exam_schedule' } },
  { key: 'admit_card', label: 'প্রবেশপত্র', heading: 'প্রবেশপত্র ডাউনলোডের নোটিশ', params: { kind: 'admit_card' } },
  { key: 'viva', label: 'মৌখিক পরীক্ষা', heading: 'মৌখিক পরীক্ষার (ভাইভা) সময়সূচি', params: { kind: 'viva' } },
  { key: 'result', label: 'ফলাফল', heading: 'নিয়োগ পরীক্ষার ফলাফল', params: { type: 'result' } },
  { key: 'general', label: 'সাধারণ নোটিশ', heading: 'নিয়োগ সংক্রান্ত অন্যান্য নোটিশ', params: { kind: 'general' } },
];

const STATUS: Record<string, string> = { revised: 'সংশোধিত', postponed: 'স্থগিত', cancelled: 'বাতিল' };

function filterFrom(raw: string | string[] | undefined): Filter {
  return FILTERS.find((f) => f.key === raw) ?? FILTERS[0];
}

function hrefFor(page: number, key: string): string {
  const params = new URLSearchParams();
  if (key !== 'all') params.set('filter', key);
  if (page > 1) params.set('page', String(page));
  const qs = params.toString();
  return `/notices${qs ? `?${qs}` : ''}`;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const filter = filterFrom(sp.filter);
  const unknownParam = Object.keys(sp).some((k) => k !== 'page' && k !== 'filter');
  const pageSuffix = page > 1 ? ` — পৃষ্ঠা ${toBnDigits(page)}` : '';
  const meta = pageMetadata({
    title: `${filter.heading}${pageSuffix}`,
    description:
      'আজকের সরকারি নিয়োগ পরীক্ষার সময়সূচি, প্রবেশপত্র ডাউনলোড, মৌখিক পরীক্ষা (ভাইভা) ও ফলাফলের নোটিশ — পিএসসি, ব্যাংক, শিক্ষক ও সব সরকারি প্রতিষ্ঠানের, তারিখ ও মূল নোটিশের লিংকসহ।',
    path: hrefFor(page, filter.key),
    index: filter.key === 'all' && !unknownParam,
  });
  return {
    ...meta,
    keywords: ['নিয়োগ পরীক্ষার সময়সূচি', 'প্রবেশপত্র ডাউনলোড', 'নিয়োগ পরীক্ষার ফলাফল', 'ভাইভার সময়সূচি', 'সরকারি চাকরির নোটিশ', 'exam result BD', 'admit card download'],
    alternates: { ...meta.alternates, types: { 'application/rss+xml': '/notices/feed.xml' } },
  };
}

function kindLabel(n: PublicNotice): string {
  if (n.type === 'result') return 'ফলাফল';
  return n.kind_label || FILTERS.find((f) => f.key === n.kind)?.label || 'নোটিশ';
}

function StatusChip({ n }: { n: PublicNotice }) {
  const label = n.notice_status ? STATUS[n.notice_status] : '';
  if (!label) return null;
  return <span className={`nb-status nb-${n.notice_status}`}>{n.notice_status_label || label}</span>;
}

function imageUrl(value: string | null | undefined): string {
  if (!value) return '';
  if (/^https?:\/\//.test(value) || /^\/(?!\/)/.test(value)) return value;
  return '';
}

function eventDate(n: PublicNotice): string {
  if (!n.event_date) return '';
  const start = formatDateBn(n.event_date);
  if (!n.event_end_date || n.event_end_date === n.event_date) return start;
  const end = formatDateBn(n.event_end_date);
  if (n.event_date.slice(0, 7) === n.event_end_date.slice(0, 7)) return `${start.split(' ')[0]}–${end}`;
  return `${start} – ${end}`;
}

const inactive = (n: PublicNotice) => n.notice_status === 'cancelled' || n.notice_status === 'postponed';

function NoticeRow({ n }: { n: PublicNotice }) {
  const date = n.notice_date || n.published_at;
  const isNew = formatDateBn(n.published_at || date) === formatDateBn(dhakaDateString(new Date()));
  const exam = n.type !== 'result' && !inactive(n) && n.event_date;
  const src = imageUrl(n.feature_image?.url) || imageUrl(n.image_url);
  const kindKey = n.type === 'result' ? 'result' : n.kind ?? 'general';
  return (
    <li>
      <Link className={`nb-row home-panel${n.type === 'result' ? ' nb-result' : ''}`} href={noticePath(n)}>
        <div className="nb-visual">
          <div className="nb-thumb">
            {n.organization_name ? <span>{n.organization_name}</span> : <Ico k="building" />}
            {src && <NoticeThumbImage src={src} />}
          </div>
          <span className="nb-kind">
            <Ico k={kindKey} />
            {kindLabel(n)}
          </span>
        </div>
        <div className="nb-copy">
          {isNew && (
            <span className="home-new">
              <span className="home-new-star" aria-hidden="true">✦</span>নতুন
            </span>
          )}
          <StatusChip n={n} />
          <h3>{n.title}</h3>
        </div>
        <div className="nb-bottom">
          {date && <time dateTime={date}>প্রকাশ {formatDateBn(date)}</time>}
          <span className="nb-end">
            {exam && (
              <span className="nb-exam">
                <Ico k="calendar" />
                <span>পরীক্ষা {eventDate(n)}</span>
              </span>
            )}
            <Ico k="arrow" />
          </span>
        </div>
      </Link>
    </li>
  );
}

function SidebarItem({ n, date, label, title, caption }: { n: PublicNotice; date: string; label: string; title: string; caption?: string }) {
  const parts = formatDateBn(date).split(' ');
  return (
    <li>
      <Link href={noticePath(n)}>
        <time className="nb-date" dateTime={date} aria-label={label}>
          <b>{parts[0]}</b>
          {parts[1]}
        </time>
        <div>
          <h3>{title}</h3>
          {caption && <p>{caption}</p>}
          <StatusChip n={n} />
        </div>
      </Link>
    </li>
  );
}

function SidebarPanel({ symbol, heading, children }: { symbol: string; heading: string; children: React.ReactNode[] }) {
  if (children.length === 0) return null;
  return (
    <details className="nb-agenda home-panel" open>
      <summary>
        <Ico k={symbol} />
        {heading}
        <Chevron className="nb-chevron" />
      </summary>
      <ol>{children}</ol>
    </details>
  );
}

function Categories({ filter }: { filter: Filter }) {
  const link = (f: Filter) => (
    <Link key={f.key} href={hrefFor(1, f.key)} aria-current={f.key === filter.key ? 'page' : undefined}>
      <Ico k={f.key} />
      {f.label}
    </Link>
  );
  const more = FILTERS.filter((f) => ['viva', 'admit_card'].includes(f.key));
  const main = FILTERS.filter((f) => !['viva', 'admit_card'].includes(f.key));
  return (
    <>
      <nav className="nb-filters home-panel" aria-label="নোটিশের ধরন">
        <h2>
          <Ico k="all" />
          বিভাগ অনুযায়ী দেখুন
        </h2>
        {main.map((f) =>
          f.key !== 'exam_schedule' ? (
            link(f)
          ) : (
            <div className="nb-group" key={f.key}>
              {link(f)}
              <details open={more.includes(filter)}>
                <summary aria-label="প্রবেশপত্র ও মৌখিক পরীক্ষা" title="প্রবেশপত্র ও মৌখিক পরীক্ষা">
                  <Chevron className="nb-chevron" />
                </summary>
                {more.map(link)}
              </details>
            </div>
          ),
        )}
      </nav>
      <select className="nb-select home-panel" aria-label="নোটিশের ধরন" defaultValue={hrefFor(1, filter.key)}>
        {FILTERS.map((f) => (
          <option key={f.key} value={hrefFor(1, f.key)}>
            {f.label}
          </option>
        ))}
      </select>
    </>
  );
}

export default async function NoticesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const filter = filterFrom(sp.filter);

  const [res, upcoming, results] = await Promise.all([
    getNotices({ ...filter.params, page, per_page: PER_PAGE }).catch(() => null),
    getNotices({ upcoming: true, per_page: 6 })
      .then((r) => r.data)
      .catch(() => [] as PublicNotice[]),
    filter.key === 'result'
      ? Promise.resolve([] as PublicNotice[])
      : getNotices({ type: 'result', per_page: 2 })
          .then((r) => r.data)
          .catch(() => [] as PublicNotice[]),
  ]);
  const rows = res?.data ?? [];
  const meta = res?.meta ?? { current_page: 1, last_page: 1, total: 0, per_page: PER_PAGE };

  const exams = upcoming
    .filter((n) => {
      const end = daysUntil(n.event_end_date || n.event_date);
      return (n.kind === 'exam_schedule' || n.kind === 'viva') && n.type !== 'result' && !inactive(n) && n.event_date && end !== null && end >= 0;
    })
    .sort((a, b) => (a.event_date ?? '').localeCompare(b.event_date ?? ''));
  const latestResults = results.filter((n) => n.type === 'result' && (n.notice_date || n.published_at)).slice(0, 2);

  const listUrl = absoluteUrl(hrefFor(page, filter.key));
  const structured = [
    breadcrumbSchema([
      { name: 'নোটিশ ও ফলাফল', path: '/notices' },
      ...(filter.key !== 'all' ? [{ name: filter.label, path: hrefFor(1, filter.key) }] : []),
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: filter.heading,
      url: listUrl,
      inLanguage: 'bn',
      about: ['নিয়োগ পরীক্ষার সময়সূচি', 'প্রবেশপত্র', 'মৌখিক পরীক্ষা', 'নিয়োগ পরীক্ষার ফলাফল'],
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: rows.length,
        itemListElement: rows.map((n, i) => ({
          '@type': 'ListItem',
          position: (meta.current_page - 1) * PER_PAGE + i + 1,
          url: absoluteUrl(noticePath(n)),
          name: n.title,
        })),
      },
    },
  ];

  return (
    <div id="page" className="container-page py-4 sm:py-5 notice-board">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
      <NoticeHashRedirect />
      <NoticeBoardClient />
      <div className="home-intro">
        <div>
          <h1>
            নোটিশ ও <span>ফলাফল</span>
          </h1>
          <div className="nb-head" id="nb-heading">
            <h2>{filter.key === 'all' ? 'সর্বশেষ নোটিশ' : filter.label}</h2>
            <span>{toBnNumber(meta.total)}টি</span>
          </div>
        </div>
        <div className="home-intro-art" aria-hidden="true">
          <span className="home-sketch-page" />
          <span className="home-sketch-case">
            <Ico k="calendar" />
          </span>
          <span className="home-sketch-dot" />
        </div>
      </div>
      <div className="nb-layout">
        <aside className="nb-side">
          <Categories filter={filter} />
          <SidebarPanel symbol="calendar" heading="আসন্ন পরীক্ষা">
            {exams.map((n) => {
              const start = daysUntil(n.event_date) ?? 0;
              const when = start < 0 ? 'চলছে' : start === 0 ? 'আজ' : start === 1 ? 'আগামীকাল' : '';
              const range = n.event_end_date && n.event_end_date !== n.event_date;
              const caption = [when, range ? eventDate(n) : ''].filter(Boolean).join(' · ');
              return <SidebarItem key={n.id} n={n} date={n.event_date!} label={eventDate(n)} title={n.exam_name || n.title} caption={caption} />;
            })}
          </SidebarPanel>
          <SidebarPanel symbol="result" heading="ফলাফল">
            {latestResults.map((n) => {
              const date = (n.notice_date || n.published_at)!;
              return <SidebarItem key={n.id} n={n} date={date} label={`প্রকাশ ${formatDateBn(date)}`} title={n.title} />;
            })}
          </SidebarPanel>
        </aside>
        <section className="nb-feed" aria-labelledby="nb-heading">
          {res === null ? (
            <div className="card flex flex-col items-center px-6 py-14 text-center">
              <h2 className="mt-4 font-serif text-lg font-bold text-ink">নোটিশ লোড করা যায়নি</h2>
              <p className="mt-2 max-w-md text-sm text-muted">কিছু সময় পর আবার চেষ্টা করুন।</p>
            </div>
          ) : rows.length ? (
            <>
              <ol className="nb-list">
                {rows.map((n) => (
                  <NoticeRow key={n.id} n={n} />
                ))}
              </ol>
              <Pagination currentPage={meta.current_page} lastPage={meta.last_page} hrefFor={(p) => hrefFor(p, filter.key)} />
            </>
          ) : (
            <div className="card flex flex-col items-center px-6 py-14 text-center">
              <h2 className="mt-4 font-serif text-lg font-bold text-ink">কোনো নোটিশ পাওয়া যায়নি</h2>
              <p className="mt-2 max-w-md text-sm text-muted"></p>
              <Link href="/notices" className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-brand-800 px-5 py-2.5 text-sm font-bold text-white hover:bg-brand-700">
                সব নোটিশ দেখুন
              </Link>
            </div>
          )}
        </section>
      </div>
      <p className="nb-note">দৈনিক চাকরি কোনো সরকারি সংস্থা নয়। পরীক্ষার আগে মূল নোটিশ মিলিয়ে নিন।</p>
    </div>
  );
}
