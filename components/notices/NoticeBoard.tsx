// File: components/notices/NoticeBoard.tsx
// নোটিশ ও ফলাফল বোর্ড — নতুন ডিজাইন (design-wrap/index.html + js/notices.js + custom.css-এর notice-board) হুবহু।
// /notices (সব) আর প্রতিটি ধরনের নিজস্ব পাতা (/notices/results, /notices/exam-schedule …) একই বোর্ড দেখায়।
// SEO: প্রতিটি ধরনের পাতা (?page=N সহ) self-canonical ও ইনডেক্সযোগ্য (তালিকা খালি হলে noindex);
// পুরোনো /notices?filter=… ঠিকানা স্থায়ীভাবে নতুন পাতায় যায়। CollectionPage + ItemList + BreadcrumbList।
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

const PER_PAGE = 10;

export interface NoticeFilter {
  key: string;
  /** নিজস্ব পাতার ঠিকানা */
  path: string;
  label: string;
  heading: string;
  /** <title> (সাল যোগ হয়): মানুষ যে শব্দে খোঁজে — "ফলাফল/রেজাল্ট", "প্রবেশপত্র/অ্যাডমিট কার্ড" */
  seoTitle: string;
  description: string;
  keywords: string[];
  params: Pick<GetNoticesParams, 'type' | 'kind'>;
}
type Filter = NoticeFilter;

export const NOTICE_FILTERS: Filter[] = [
  {
    key: 'all',
    path: '/notices',
    label: 'সকল নোটিশ',
    heading: 'নিয়োগ পরীক্ষার নোটিশ, সময়সূচি, প্রবেশপত্র ও ফলাফল',
    seoTitle: 'নিয়োগ পরীক্ষার নোটিশ, সময়সূচি, প্রবেশপত্র ও ফলাফল',
    description:
      'আজকের সরকারি নিয়োগ পরীক্ষার সময়সূচি, প্রবেশপত্র ডাউনলোড, মৌখিক পরীক্ষা (ভাইভা) ও ফলাফলের নোটিশ — পিএসসি, ব্যাংক, শিক্ষক ও সব সরকারি প্রতিষ্ঠানের, তারিখ ও মূল নোটিশের লিংকসহ।',
    keywords: ['নিয়োগ পরীক্ষার সময়সূচি', 'প্রবেশপত্র ডাউনলোড', 'নিয়োগ পরীক্ষার ফলাফল', 'ভাইভার সময়সূচি', 'সরকারি চাকরির নোটিশ', 'exam result BD', 'admit card download'],
    params: {},
  },
  {
    key: 'exam_schedule',
    path: '/notices/exam-schedule',
    label: 'পরীক্ষার সময়সূচি',
    heading: 'নিয়োগ পরীক্ষার সময়সূচি',
    seoTitle: 'নিয়োগ পরীক্ষার সময়সূচি {year}: সরকারি চাকরির পরীক্ষার তারিখ ও কেন্দ্র',
    description:
      'সরকারি, ব্যাংক ও শিক্ষক নিয়োগের লিখিত ও এমসিকিউ পরীক্ষার সময়সূচি — পরীক্ষার তারিখ, সময়, কেন্দ্র ও প্রতিষ্ঠানের মূল নোটিশের লিংক। আসন্ন পরীক্ষা আগে, প্রতিদিন হালনাগাদ।',
    keywords: ['নিয়োগ পরীক্ষার সময়সূচি', 'পরীক্ষার তারিখ', 'লিখিত পরীক্ষার সময়সূচি', 'এমসিকিউ পরীক্ষার তারিখ', 'exam schedule BD'],
    params: { kind: 'exam_schedule' },
  },
  {
    key: 'admit_card',
    path: '/notices/admit-card',
    label: 'প্রবেশপত্র',
    heading: 'প্রবেশপত্র ডাউনলোডের নোটিশ',
    seoTitle: 'প্রবেশপত্র ডাউনলোড {year}: নিয়োগ পরীক্ষার অ্যাডমিট কার্ড',
    description:
      'সরকারি নিয়োগ পরীক্ষার প্রবেশপত্র (অ্যাডমিট কার্ড) ডাউনলোডের নোটিশ — কবে থেকে, কোন অফিসিয়াল সাইটে ও কীভাবে ডাউনলোড করবেন, পরীক্ষার তারিখসহ।',
    keywords: ['প্রবেশপত্র ডাউনলোড', 'অ্যাডমিট কার্ড ডাউনলোড', 'admit card download', 'teletalk admit card', 'নিয়োগ পরীক্ষার প্রবেশপত্র'],
    params: { kind: 'admit_card' },
  },
  {
    key: 'viva',
    path: '/notices/viva',
    label: 'মৌখিক পরীক্ষা',
    heading: 'মৌখিক পরীক্ষার (ভাইভা) সময়সূচি',
    seoTitle: 'মৌখিক পরীক্ষা (ভাইভা) সময়সূচি {year}: সরকারি নিয়োগ',
    description:
      'সরকারি ও ব্যাংক নিয়োগের মৌখিক পরীক্ষা (ভাইভা) ও কাগজপত্র যাচাইয়ের সময়সূচি — তারিখ, সময়, স্থান ও সাথে যা নিতে হবে, মূল নোটিশের লিংকসহ।',
    keywords: ['ভাইভার সময়সূচি', 'মৌখিক পরীক্ষার সময়সূচি', 'viva schedule', 'মৌখিক পরীক্ষার নোটিশ'],
    params: { kind: 'viva' },
  },
  {
    key: 'result',
    path: '/notices/results',
    label: 'ফলাফল',
    heading: 'নিয়োগ পরীক্ষার ফলাফল',
    seoTitle: 'নিয়োগ পরীক্ষার ফলাফল {year}: সরকারি চাকরির রেজাল্ট',
    description:
      'সরকারি, ব্যাংক ও শিক্ষক নিয়োগ পরীক্ষার ফলাফল (রেজাল্ট) — লিখিত, এমসিকিউ ও চূড়ান্ত ফল কবে প্রকাশ হলো, কোথায় দেখবেন, আর এরপর কী করতে হবে। নতুন ফল আগে।',
    keywords: ['নিয়োগ পরীক্ষার ফলাফল', 'সরকারি চাকরির রেজাল্ট', 'লিখিত পরীক্ষার ফলাফল', 'চূড়ান্ত ফলাফল', 'job exam result BD'],
    params: { type: 'result' },
  },
  {
    key: 'general',
    path: '/notices/general',
    label: 'সাধারণ নোটিশ',
    heading: 'নিয়োগ সংক্রান্ত অন্যান্য নোটিশ',
    seoTitle: 'নিয়োগ সংক্রান্ত অন্যান্য নোটিশ {year}: সংশোধনী, সময় বৃদ্ধি ও বিজ্ঞপ্তি',
    description:
      'সরকারি নিয়োগ সংক্রান্ত অন্যান্য নোটিশ — আবেদনের সময় বৃদ্ধি, সংশোধনী, পরীক্ষা স্থগিত বা বাতিল ও জরুরি বিজ্ঞপ্তি, মূল নোটিশের লিংকসহ।',
    keywords: ['নিয়োগ নোটিশ', 'সময় বৃদ্ধির নোটিশ', 'সংশোধনী বিজ্ঞপ্তি', 'পরীক্ষা স্থগিত নোটিশ'],
    params: { kind: 'general' },
  },
];
const FILTERS = NOTICE_FILTERS;

const STATUS: Record<string, string> = { revised: 'সংশোধিত', postponed: 'স্থগিত', cancelled: 'বাতিল' };

/** পুরোনো ?filter= মান → ধরন (অজানা হলে undefined) */
export function noticeFilterByKey(raw: string | string[] | undefined): Filter | undefined {
  return FILTERS.find((f) => f.key === raw);
}

/** একটি ধরনের তালিকার পাতা: /notices/results, /notices/results?page=2 */
export function noticeFilterHref(page: number, key: string): string {
  const path = (FILTERS.find((f) => f.key === key) ?? FILTERS[0]).path;
  return page > 1 ? `${path}?page=${page}` : path;
}
const hrefFor = noticeFilterHref;

function dhakaYear(): string {
  return toBnDigits(dhakaDateString(new Date()).slice(0, 4));
}

export async function noticeBoardMetadata(filter: Filter, sp: { [key: string]: string | string[] | undefined }): Promise<Metadata> {
  const page = parsePage(sp.page);
  const unknownParam = Object.keys(sp).some((k) => k !== 'page');
  const pageSuffix = page > 1 ? ` — পৃষ্ঠা ${toBnDigits(page)}` : '';
  // খালি তালিকা ইনডেক্সে নয় (একই কোয়েরি পাতাতেও হয়, ক্যাশ থেকে আসে)
  const total = filter.key === 'all' ? 1 : ((await getNotices({ ...filter.params, page: 1, per_page: PER_PAGE }).catch(() => null))?.meta.total ?? 1);
  const meta = pageMetadata({
    title: `${filter.seoTitle.replace('{year}', dhakaYear())}${pageSuffix}`,
    description: filter.description,
    path: hrefFor(page, filter.key),
    index: !unknownParam && total > 0,
  });
  return {
    ...meta,
    keywords: filter.keywords,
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
  const views = Number(n.total_views ?? 0);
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
            {views > 0 && (
              <span className="nb-views" aria-label={`${toBnNumber(views)} বার দেখা হয়েছে`}>
                <Ico k="eye" />
                {toBnNumber(views)}
              </span>
            )}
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

export default async function NoticeBoard({ filter, sp }: { filter: Filter; sp: { [key: string]: string | string[] | undefined } }) {
  const page = parsePage(sp.page);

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
