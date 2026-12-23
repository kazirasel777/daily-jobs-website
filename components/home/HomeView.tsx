// File: components/home/HomeView.tsx
// হোম ও বিভাগের পাতা — নতুন ডিজাইন (design-wrap/home.html + js/home.js) হুবহু, সার্ভারে রেন্ডার।
// বিভাগ বদলালে শুধু তালিকার অংশ বদলায় (HomeListNav), বাকি শেল একই থাকে।
import Link from 'next/link';
import Pagination from '@/components/Pagination';
import { Ico } from '@/components/redesign/Ico';
import HomeCategories from '@/components/home/HomeCategories';
import HomeStudy from '@/components/home/HomeStudy';
import { DjSort, DjCoverImage } from '@/components/home/HomeClientBits';
import { HomeListNavProvider, HomeListRegion } from '@/components/home/HomeListNav';
import { jobTone } from '@/lib/job-tone';
import { daysUntil, formatDateBn, toBnDigits, toBnNumber } from '@/lib/format';
import { jobPath, noticePath, pagedPath } from '@/lib/site';
import { jsonLd, siteSchema } from '@/lib/seo';
import type { JobCategory, JobListItem, PaginatedResponse } from '@/types/job';
import type { PublicNotice } from '@/types/notice';

interface HomeViewProps {
  categories: JobCategory[];
  totalJobs: number | null;
  categoryCounts: number[];
  /** `null` when the job API could not be reached (shown in the list area only). */
  jobsRes: PaginatedResponse<JobListItem> | null;
  page: number;
  selectedCategory?: JobCategory;
  closingSoon?: { job: JobListItem; days: number }[];
  isSiteSchemaNeeded?: boolean;
  notices?: PublicNotice[];
}

function JobCard({ job, index }: { job: JobListItem; index: number }) {
  const kind = jobTone(job.category?.slug);
  const views = Number(job.total_views ?? job.mobile_views ?? 0);
  const org = job.organization_name || job.category?.name || 'নিয়োগ বিজ্ঞপ্তি';
  const published = job.circular_published_date || job.published_at;
  const days = daysUntil(job.deadline);
  const urgent = days !== null && days >= 0 && days <= 3;
  const hasFacts = (job.vacancies ?? 0) > 0 || urgent;

  return (
    <article className="home-panel dj-job" data-tone={kind} data-deadline={job.deadline ?? ''}>
      <Link href={jobPath(job)} aria-label={job.recently_added ? `${job.title} — নতুন` : undefined}>
        <div className="dj-visual" aria-hidden="true">
          <div className="dj-cover">
            <Ico k={kind} />
            <strong>{org}</strong>
          </div>
          {job.thumbnail_url && <DjCoverImage src={job.thumbnail_url} eager={index < 2} />}
        </div>
        <div className="dj-copy">
          <div className="dj-tags">
            <span>{job.category?.name || 'চাকরি'}</span>
            {job.recently_added && (
              <b>
                <i aria-hidden="true">✦</i> নতুন
              </b>
            )}
          </div>
          <h3>{job.title}</h3>
        </div>
        {hasFacts && (
          <div className="dj-facts">
            {(job.vacancies ?? 0) > 0 && (
              <span className="dj-vacancies">
                <Ico k="people" />
                নিয়োগ <strong>{toBnNumber(job.vacancies)} জন</strong>
              </span>
            )}
            {urgent && <span className="dj-left">{days === 0 ? 'আজই শেষ' : `${toBnDigits(days)} দিন বাকি`}</span>}
          </div>
        )}
        <div className="dj-meta">
          {published && (
            <span className="dj-published">
              <Ico k="calendar" />
              প্রকাশ <time dateTime={published}>{formatDateBn(published)}</time>
            </span>
          )}
          <span className="dj-trail">
            {views > 0 && (
              <span className="dj-views" aria-label={`${toBnNumber(views)} বার দেখা হয়েছে`}>
                <Ico k="eye" />
                {toBnNumber(views)}
              </span>
            )}
            <Ico k="arrow" />
          </span>
        </div>
      </Link>
    </article>
  );
}

/** home.js noticeRows() — সাইডবার ও নিচের নোটিশ তালিকা একই সারি। */
export function NoticeRows({ items }: { items: PublicNotice[] }) {
  return (
    <>
      {items.map((n) => {
        const result = n.type === 'result';
        const label = result ? 'ফলাফল' : n.kind_label || 'নোটিশ';
        const when = daysUntil(n.event_date);
        const status =
          n.notice_status_label ||
          (!result && when !== null && when >= 0 ? (when === 0 ? 'আজ পরীক্ষা' : `${toBnDigits(when)} দিন বাকি`) : '');
        return (
          <Link key={n.id} className="dj-notice" href={noticePath(n)}>
            <div>
              <b className={result ? 'is-result' : ''}>{label}</b>
              {status && <span>{status}</span>}
              <time>{formatDateBn(n.notice_date || n.published_at)}</time>
            </div>
            <h3>{n.title}</h3>
          </Link>
        );
      })}
    </>
  );
}

export default function HomeView({
  categories,
  totalJobs,
  categoryCounts,
  jobsRes,
  page,
  selectedCategory,
  closingSoon,
  isSiteSchemaNeeded = false,
  notices = [],
}: HomeViewProps) {
  const listError = jobsRes === null;
  const meta = jobsRes?.meta ?? { current_page: page, last_page: 1, per_page: 12, total: 0 };
  const jobs = jobsRes?.data ?? [];
  const basePath = selectedCategory ? `/category/${selectedCategory.slug}` : '/';
  const title = selectedCategory?.name ?? 'সর্বশেষ বিজ্ঞপ্তি';

  return (
    <div className="dj">
      {isSiteSchemaNeeded && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(siteSchema()) }} />
      )}
      <div className="home-wrap">
        <div className="dj-intro">
          <div>
            <h1>
              {selectedCategory ? (
                <>
                  {selectedCategory.name} <span>নিয়োগ বিজ্ঞপ্তি</span>
                </>
              ) : (
                <>
                  সঠিক খবর। <span>নতুন সুযোগ।</span>
                </>
              )}
            </h1>
            <p>{selectedCategory ? 'আবেদনের শেষ তারিখ, পদসংখ্যা ও মূল বিজ্ঞপ্তিসহ' : 'সরকারি, ব্যাংক ও বেসরকারি চাকরির বিজ্ঞপ্তি'}</p>
          </div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/dhaka.svg" width={440} height={112} alt="" />
        </div>

        <HomeListNavProvider>
          <div id="page">
            <div className="dj-grid">
              <aside className="dj-sidebar">
                <HomeCategories
                  categories={categories}
                  totalJobs={totalJobs}
                  categoryCounts={categoryCounts}
                  selectedCategory={selectedCategory?.slug}
                />
                <section className="dj-alerts home-panel">
                  <h2>
                    <span>
                      <Ico k="bell" />
                    </span>
                    নোটিশ ও ফলাফল
                  </h2>
                  <NoticeRows items={notices.slice(0, 3)} />
                  <Link className="dj-all" href="/notices">
                    সব নোটিশ ও ফলাফল দেখুন
                    <Ico k="arrow" />
                  </Link>
                </section>
                <section className="home-study-short">
                  <span className="mini">
                    <Ico k="book" /> একটু এগিয়ে থাকুন
                  </span>
                  <h2>
                    চাকরির প্রস্তুতিও
                    <br />
                    একই ঠিকানায়
                  </h2>
                  <p>বিগত প্রশ্ন, উত্তর ও ব্যাখ্যা।</p>
                  <Link href="/question-bank/exam/bcs">
                    বিসিএস প্রশ্নব্যাংক
                    <Ico k="arrow" />
                  </Link>
                  <Link href="/question-bank/exam/primary">
                    প্রাথমিক শিক্ষক নিয়োগ
                    <Ico k="arrow" />
                  </Link>
                  <Link href="/question-bank">
                    সাম্প্রতিক পরীক্ষার প্রশ্ন
                    <Ico k="arrow" />
                  </Link>
                </section>
                <p className="home-side-note">
                  <strong>মূল সূত্র মিলিয়ে নিন।</strong>
                  <br />
                  আবেদন করুন নিয়োগকারী প্রতিষ্ঠানের নির্ধারিত মাধ্যমে।
                </p>
              </aside>

              <div className="dj-main">
                <section aria-labelledby="jobs-heading">
                  <HomeListRegion>
                    <div className="dj-bar">
                      <div className="dj-section-title">
                        <h2 id="jobs-heading">{title}</h2>
                        <span className="dj-count" aria-live="polite">
                          {listError ? '—' : `${toBnNumber(meta.total)}টি`}
                        </span>
                      </div>
                      <DjSort />
                    </div>
                    {listError ? (
                      <div className="home-panel dj-loading" role="alert">
                        বিজ্ঞপ্তির তালিকা এই মুহূর্তে লোড করা যায়নি। কিছুক্ষণ পর পাতাটি আবার খুলুন।
                      </div>
                    ) : (
                      <div className="dj-list" id="jobs">
                        {jobs.length > 0 ? (
                          jobs.map((job, i) => <JobCard key={job.id} job={job} index={i} />)
                        ) : (
                          <div className="home-panel dj-loading">
                            কোনো বিজ্ঞপ্তি পাওয়া যায়নি। <Link href="/">সব চাকরি দেখুন</Link>
                          </div>
                        )}
                      </div>
                    )}
                    {page < meta.last_page && (
                      <Link className="dj-more" href={pagedPath(basePath, page + 1)}>
                        আরও বিজ্ঞপ্তি দেখুন <Ico k="arrow" />
                      </Link>
                    )}
                    <Pagination currentPage={page} lastPage={meta.last_page} hrefFor={(p) => pagedPath(basePath, p)} />
                  </HomeListRegion>
                </section>

                {closingSoon && closingSoon.length > 0 && (
                  <section className="dj-block">
                    <div className="dj-section-title">
                      <h2>শেষ সময় ঘনিয়ে আসছে</h2>
                      <Ico k="old" />
                    </div>
                    <div className="dj-soon">
                      {closingSoon.map(({ job, days }) => (
                        <Link key={job.id} className="home-panel" href={jobPath(job)}>
                          <b>{days === 0 ? 'আজই শেষ দিন' : `আর ${toBnDigits(days)} দিন`}</b>
                          <h3>{job.organization_name || job.title}</h3>
                          <p>শেষ তারিখ {formatDateBn(job.deadline)}</p>
                        </Link>
                      ))}
                    </div>
                  </section>
                )}

                {notices.length > 0 && (
                  <section className="dj-block">
                    <div className="dj-section-title">
                      <h2>পরীক্ষার নোটিশ ও ফলাফল</h2>
                      <Link href="/notices">সব নোটিশ দেখুন</Link>
                    </div>
                    <div className="home-panel">
                      <NoticeRows items={notices} />
                    </div>
                  </section>
                )}

                <HomeStudy />
              </div>
            </div>
          </div>
        </HomeListNavProvider>
      </div>
    </div>
  );
}
