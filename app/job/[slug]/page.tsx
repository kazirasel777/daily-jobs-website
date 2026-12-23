// File: app/job/[slug]/page.tsx
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, permanentRedirect } from 'next/navigation';
import DeadlineBadge from '@/components/DeadlineBadge';
import Icon from '@/components/Icon';
import JobSourceList, { noticeButtonLabel, noticeLink, visibleSources } from '@/components/JobSourceList';
import HomeIcon from '@/components/home/HomeIcons';
import ViewCounter from '@/components/ViewCounter';
import PrepLinks from '@/components/PrepLinks';
import RelatedNotices from '@/components/notices/RelatedNotices';
import { getJobDetail, getRelatedJobs } from '@/lib/api';
import {
  applicationMethodLabel,
  daysUntil,
  formatDateBn,
  isHttpUrl,
  stripHtml,
  toBnDigits,
  toBnNumber,
  truncate,
} from '@/lib/format';
import { examGroupForJob } from '@/lib/qb';
import { getQbCatalog } from '@/lib/qb-data';
import { sanitizeRichText } from '@/lib/sanitize';
import { jobPath } from '@/lib/site';
import { breadcrumbSchema, jobPostingSchema, jsonLd, pageMetadata } from '@/lib/seo';
import type { JobDetail } from '@/types/job';

type Params = Promise<{ slug: string }>;

// Rendered on first visit, then served from cache and refreshed every 5 minutes.
export const revalidate = 300;
export function generateStaticParams() {
  return [];
}

function metaDescription(job: JobDetail): string {
  if (job.seo?.description?.trim()) return job.seo.description.trim();
  const fromBody = stripHtml(job.description);
  if (fromBody.length >= 60) return truncate(fromBody);
  const parts = [
    job.organization_name && `${job.organization_name}-এর নিয়োগ বিজ্ঞপ্তি।`,
    job.vacancies && `পদসংখ্যা ${toBnNumber(job.vacancies)}।`,
    job.location && `কর্মস্থল ${job.location}।`,
    job.deadline && `আবেদনের শেষ তারিখ ${formatDateBn(job.deadline)}।`,
  ].filter(Boolean);
  return parts.length ? parts.join(' ') : 'নিয়োগ বিজ্ঞপ্তির বিস্তারিত, আবেদনের নিয়ম ও মূল বিজ্ঞপ্তির ছবি।';
}

/** API-র SEO শিরোনাম (এজেন্ট/সম্পাদকের যাচাই করা বা সার্ভারে তৈরি) আগে; না থাকলে পদ + প্রতিষ্ঠান। */
function metaTitle(job: JobDetail): string {
  const saved = job.seo?.title?.trim();
  if (saved) return saved;
  const org = job.organization_name?.trim();
  return org && !job.title.includes(org) ? `${job.title} — ${org}` : job.title;
}

function isExpiredJob(job: JobDetail): boolean {
  const days = daysUntil(job.deadline);
  // The API decides availability (Dhaka day, admin thresholds); the date check covers older API builds.
  return (job.availability !== undefined && job.availability !== 'active') || job.application_open === false || (days !== null && days < 0);
}

/**
 * মেয়াদোত্তীর্ণ পেজও একই URL-এ, self-canonical ও index-যোগ্য থাকে (শুধু "archived" হওয়ার কারণে noindex নয়)।
 * ব্যতিক্রম: লেখা বিবরণ ও মূল বিজ্ঞপ্তির ছবি — দুটোই নেই এমন পাতলা মেয়াদোত্তীর্ণ পেজ।
 */
function isIndexable(job: JobDetail): boolean {
  if (!isExpiredJob(job)) return true;
  const hasBody = stripHtml(job.description).length >= 60;
  const hasImages = (job.circular_images ?? []).some((img) => Boolean(img.url));
  return hasBody || hasImages;
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const job = await getJobDetail(slug);
  if (!job) return { title: 'বিজ্ঞপ্তিটি পাওয়া যায়নি', robots: { index: false, follow: true } };

  const images = [job.thumbnail_url, job.circular_images?.[0]?.url].filter((u): u is string => Boolean(u));
  return pageMetadata({
    index: isIndexable(job),
    title: metaTitle(job),
    description: metaDescription(job),
    path: jobPath(job),
    type: 'article',
    images: images.slice(0, 1),
    publishedTime: job.published_at ?? undefined,
    modifiedTime: job.updated_at ?? undefined,
  });
}

function getCategoryClass(slug?: string): string {
  if (slug === 'bank_jobs') return 'tag bank';
  if (slug === 'private_jobs') return 'tag private';
  if (slug === 'ngo_education') return 'tag ngo';
  return 'tag';
}

export default async function JobDetailPage({ params }: { params: Params }) {
  const { slug } = await params;
  const job = await getJobDetail(slug);
  if (!job) notFound();

  // Old links by numeric id point to the canonical slug URL.
  if (job.slug && decodeURIComponent(slug) !== job.slug) permanentRedirect(jobPath(job));

  const expired = isExpiredJob(job);
  const applyLink = !expired && isHttpUrl(job.apply_link) ? job.apply_link : null;
  const method = applicationMethodLabel(job.application_method);
  const images = (job.circular_images ?? []).filter((img): img is { page_number: number; url: string } => Boolean(img.url));
  const schema = expired ? null : jobPostingSchema(job);
  // অ্যাপের মতোই: "যেখানে খবর পেয়েছি" (discovery) মূল উৎস হিসেবে দেখানো হয় না
  const sources = visibleSources(job.sources);
  // মূল বিজ্ঞপ্তির বাটন: মেয়াদ শেষ হলেও দেখায়; "সরাসরি বিজ্ঞপ্তি" আগে, না থাকলে নিয়োগ তালিকা
  const noticeSource =
    sources.find((src) => noticeLink(src) && src.notice_link_type === 'notice') ?? sources.find((src) => noticeLink(src));
  const officialNoticeUrl = noticeSource ? noticeLink(noticeSource) : null;

  // সংশ্লিষ্ট সক্রিয় চাকরি (একই বিভাগ); মেয়াদোত্তীর্ণ পেজে বিভাগে কিছু না থাকলে সর্বশেষ সক্রিয় চাকরি
  const [sameCategory, { groups }] = await Promise.all([
    job.category ? getRelatedJobs({ category: job.category.slug, exclude: job.id }) : Promise.resolve([]),
    getQbCatalog(),
  ]);
  let related = sameCategory;
  const relatedIsCategory = related.length > 0 && Boolean(job.category);
  if (expired && related.length === 0) {
    related = await getRelatedJobs({ exclude: job.id });
  }

  // এই চাকরির নিজের নোটিশ আর একই প্রতিষ্ঠানের অন্য নোটিশ আলাদা শিরোনামে, যাতে এক পরীক্ষার তারিখ অন্যটির বলে ভুল না হয়
  const notices = job.related_notices ?? [];
  const jobNotices = notices.filter((n) => n.relation === 'linked');
  const orgNotices = notices.filter((n) => n.relation !== 'linked');
  const examGroup = examGroupForJob(job, groups);
  const positionName = job.is_single_position ? job.position_title?.trim() : null;
  const city = job.workplace_city?.trim();
  const workplace = city && !job.location?.includes(city) ? [city, job.location].filter(Boolean).join(' · ') : job.location;

  const crumbs = [
    { name: 'প্রথম পাতা', path: '/' },
    ...(job.category ? [{ name: job.category.name, path: `/category/${job.category.slug}` }] : []),
    { name: job.title, path: jobPath(job) },
  ];

  return (
    <article className="detail-wrap wrap" data-dj-item={job.id} data-dj-type="job">
      {schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(schema) }} />}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(breadcrumbSchema(crumbs)) }} />
      {!expired && <ViewCounter id={job.id} />}

      <nav className="detail-breadcrumb" aria-label="অবস্থান">
        <Link href="/">প্রথম পাতা</Link>
        <span>›</span>
        {job.category && (
          <>
            <Link href={`/category/${job.category.slug}`}>{job.category.name}</Link>
            <span>›</span>
          </>
        )}
        <span>{job.title}</span>
      </nav>

      <div className="detail-grid">
        <div className="detail-body">
          <header className="detail-hero">
            <div className="detail-labels">
              {job.category && (
                <Link href={`/category/${job.category.slug}`} className={getCategoryClass(job.category.slug)}>
                  {job.category.name}
                </Link>
              )}
              {job.recently_added && !expired && <span className="new">নতুন বিজ্ঞপ্তি</span>}
              <DeadlineBadge deadline={job.deadline} precision={job.deadline_precision} />
            </div>

            <h1>{job.title}</h1>

            {job.organization_name && (
              <div className="detail-org">
                <HomeIcon name="building" />
                <span>{job.organization_name}</span>
              </div>
            )}

            <dl className="fact-grid">
              <div>
                <dt>পদসংখ্যা</dt>
                <dd>{job.vacancies !== null && job.vacancies > 0 ? `${toBnNumber(job.vacancies)} জন` : 'বিজ্ঞপ্তি অনুযায়ী'}</dd>
              </div>
              <div>
                <dt>কর্মস্থল</dt>
                <dd>{workplace || 'বিজ্ঞপ্তি অনুযায়ী'}</dd>
              </div>
              <div>
                <dt>বিজ্ঞপ্তি প্রকাশ</dt>
                <dd>{job.circular_published_date ? formatDateBn(job.circular_published_date) : job.published_at ? formatDateBn(job.published_at) : 'বিজ্ঞপ্তি অনুযায়ী'}</dd>
              </div>
              <div>
                <dt>আবেদনের মাধ্যম</dt>
                <dd>{method || 'মূল বিজ্ঞপ্তি অনুযায়ী'}</dd>
              </div>
              <div>
                <dt>{job.deadline_precision === 'approximate' ? 'আবেদনের শেষ তারিখ (আনুমানিক)' : 'আবেদনের শেষ তারিখ'}</dt>
                <dd className={expired ? 'text-muted line-through' : 'accent'}>
                  {job.deadline ? formatDateBn(job.deadline) : 'বিজ্ঞপ্তি অনুযায়ী'}
                </dd>
              </div>
              <div>
                <dt>{positionName ? 'পদের নাম' : 'বেতন ও সুযোগ-সুবিধা'}</dt>
                <dd>{positionName || 'বিজ্ঞপ্তি অনুযায়ী'}</dd>
              </div>
            </dl>

            <div className="detail-meta">
              {job.published_at && <span>প্রকাশ: {formatDateBn(job.published_at)}</span>}
              {job.updated_at && job.updated_at !== job.published_at && (
                <span>সর্বশেষ হালনাগাদ: {formatDateBn(job.updated_at)}</span>
              )}
            </div>

            <nav className="section-nav" aria-label="এই বিজ্ঞপ্তিতে">
              <a href="#overview">বিস্তারিত</a>
              {job.application_instructions && <a href="#application">আবেদনের নিয়ম</a>}
              {images.length > 0 && <a href="#circular">মূল বিজ্ঞপ্তি</a>}
              {jobNotices.length > 0 && <a href="#job-notices">পরীক্ষা ও নোটিশ</a>}
              {sources.length > 0 && <a href="#sources">তথ্যের উৎস</a>}
            </nav>
          </header>

          {expired && (
            <div style={{ marginTop: '20px' }}>
              <p role="status" className="flex items-start gap-2 rounded-xl border border-line-strong bg-stone-100 p-4 text-sm text-ink-soft">
                <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
                {job.deadline
                  ? <>এই বিজ্ঞপ্তির আবেদনের সময় {formatDateBn(job.deadline)} তারিখে শেষ হয়েছে।</>
                  : <>এই বিজ্ঞপ্তির আবেদনের সময় শেষ হয়েছে।</>}{' '}
                তথ্যটি শুধু রেফারেন্সের জন্য রাখা হয়েছে — এখন আবেদন করা যাবে না।
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-bold">
                {job.category ? (
                  <Link href={`/category/${job.category.slug}`} className="text-brand-800 hover:underline">
                    {job.category.name}: এখন আবেদন করা যায় এমন বিজ্ঞপ্তি →
                  </Link>
                ) : (
                  <Link href="/" className="text-brand-800 hover:underline">সক্রিয় বিজ্ঞপ্তি দেখুন →</Link>
                )}
                {related.length > 0 && (
                  <a href="#related-heading" className="text-brand-800 hover:underline">সংশ্লিষ্ট সক্রিয় চাকরি ↓</a>
                )}
                <Link href="/old-jobs" className="text-muted hover:underline">পুরোনো বিজ্ঞপ্তির তালিকা</Link>
              </p>
            </div>
          )}

          <RelatedNotices id="job-notices" title="এই চাকরির পরীক্ষা, প্রবেশপত্র ও ফলাফল" notices={jobNotices} />

          <section className="detail-section" id="overview">
            <h2>
              <span className="section-number">০১</span> বিজ্ঞপ্তির বিস্তারিত
            </h2>
            {job.description ? (
              <div className="prose-bn mt-4" dangerouslySetInnerHTML={{ __html: sanitizeRichText(job.description) }} />
            ) : (
              <p className="mt-4 rounded-xl bg-surface p-4 text-sm text-muted">
                লিখিত বিবরণ যোগ করা হয়নি। যোগ্যতা ও শর্তাবলি জানতে নিচের মূল বিজ্ঞপ্তির ছবি দেখুন।
              </p>
            )}
          </section>

          {job.application_instructions && (
            <section className="detail-section" id="application">
              <h2>
                <span className="section-number">০২</span> যেভাবে আবেদন করবেন
              </h2>
              <div className="prose-bn mt-4 whitespace-pre-line [overflow-wrap:anywhere]">
                {job.application_instructions}
              </div>
            </section>
          )}

          {images.length > 0 && (
            <section className="detail-section" id="circular">
              <h2>
                <span className="section-number">{job.application_instructions ? '০৩' : '০২'}</span> মূল বিজ্ঞপ্তি{' '}
                <span style={{ fontSize: '14px', color: 'var(--muted)', fontWeight: 500 }}>
                  ({toBnDigits(images.length)} পাতা)
                </span>
              </h2>
              <p style={{ marginTop: '6px', fontSize: '13px', color: 'var(--muted)' }}>ছবিতে ক্লিক করলে পূর্ণ আকারে খুলবে।</p>
              <div style={{ marginTop: '16px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {images.map((img, idx) => {
                  const n = img.page_number || idx + 1;
                  return (
                    <figure key={`${n}-${idx}`} className="circular-sheet">
                      <a href={img.url} target="_blank" rel="noopener noreferrer" className="block bg-white" data-dj-action="circular">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={img.url}
                          alt={`${job.title} — মূল বিজ্ঞপ্তি, পাতা ${toBnDigits(n)}`}
                          loading="lazy"
                          decoding="async"
                          className="block h-auto w-full"
                        />
                      </a>
                      <figcaption style={{ borderTop: '1px solid var(--line)', padding: '10px 4px 0', marginTop: '10px', fontSize: '12px', color: 'var(--muted)' }}>
                        পাতা {toBnDigits(n)}
                      </figcaption>
                    </figure>
                  );
                })}
              </div>
            </section>
          )}

          {sources.length > 0 && (
            <section className="detail-section" id="sources">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
                <h2>
                  <span className="section-number">{images.length > 0 ? (job.application_instructions ? '০৪' : '০৩') : (job.application_instructions ? '০৩' : '০২')}</span> তথ্যের উৎস
                </h2>
                <Link href="/sources" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--green)' }}>
                  সকল উৎসের তালিকা →
                </Link>
              </div>

              <div className="mt-4">
                <JobSourceList sources={sources} />
              </div>

              <p style={{ marginTop: '12px', fontSize: '12px', lineHeight: 1.7, color: 'var(--muted)' }}>
                দৈনিক চাকরি কোনো সরকারি প্রতিষ্ঠানের প্রতিনিধিত্ব করে না। আবেদনের আগে মূল বিজ্ঞপ্তি মিলিয়ে নিন।
              </p>
            </section>
          )}
        </div>

        <aside className="detail-sidebar" aria-label="আবেদন ও প্রয়োজনীয় তথ্য">
          <section className="apply-panel">
            <h2>পরের ধাপ: আবেদন</h2>
            <p>যোগ্যতা মিলিয়ে মূল বিজ্ঞপ্তির নির্দেশনা অনুসরণ করুন।</p>

            <div className="apply-deadline">
              <span>আবেদনের শেষ তারিখ</span>
              <strong>{job.deadline ? formatDateBn(job.deadline) : 'বিজ্ঞপ্তি অনুযায়ী'}</strong>
            </div>

            {/* "আবেদন করুন" শুধু সক্রিয় চাকরির বৈধ apply_link থাকলে; মেয়াদ শেষ বা লিংক না থাকলে কোনো বাটন নেই */}
            {expired ? (
              <p style={{ fontSize: '13px', color: 'var(--ink)', margin: '12px 0', lineHeight: 1.7 }}>
                আবেদনের সময় শেষ। মূল বিজ্ঞপ্তির লিংক থাকলে নিচে দেখা যাবে।
              </p>
            ) : applyLink ? (
              <>
                <a
                  href={applyLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="primary-action"
                  data-dj-action="apply"
                >
                  আবেদন করুন ↗
                </a>
                <p style={{ marginTop: '8px', textAlign: 'center', fontSize: '11px', color: 'var(--muted)', wordBreak: 'break-all' }}>
                  {new URL(applyLink).hostname}
                </p>
              </>
            ) : (
              <p style={{ fontSize: '13px', color: 'var(--ink)', margin: '12px 0', lineHeight: 1.7 }}>
                অনলাইন আবেদনের লিংক দেওয়া নেই। মূল বিজ্ঞপ্তির নির্দেশনা অনুযায়ী আবেদন করুন।
              </p>
            )}

            {officialNoticeUrl && noticeSource && (
              <a
                className="secondary-action"
                href={officialNoticeUrl}
                target="_blank"
                rel="noopener noreferrer"
                data-dj-action="notice"
              >
                {noticeButtonLabel(noticeSource)} ↗
              </a>
            )}

            {images.length > 0 && (
              <a className="secondary-action" href="#circular">
                মূল বিজ্ঞপ্তি পড়ুন ↓
              </a>
            )}

            <p style={{ fontSize: '11px', marginTop: '16px', color: 'var(--muted)', lineHeight: 1.6, borderTop: '1px solid var(--line)', paddingTop: '12px' }}>
              দৈনিক চাকরি আবেদন গ্রহণ করে না। আবেদনের আগে মূল বিজ্ঞপ্তির যোগ্যতা, ফি ও শর্ত মিলিয়ে নিন।
            </p>
          </section>

          <section className="detail-note">
            <h3>একটু যাচাই, নিশ্চিন্ত সিদ্ধান্ত।</h3>
            <p>
              আবেদন কেবল নিয়োগকারীর নির্ধারিত মাধ্যমে করুন। কোনো ব্যক্তিকে চাকরির নিশ্চয়তার বিনিময়ে টাকা দেবেন না। মূল বিজ্ঞপ্তির শর্তই চূড়ান্ত।
            </p>
            <Link href="/sources">আমাদের তথ্যের উৎস →</Link>
          </section>

          <PrepLinks group={examGroup} />

          {job.category && (
            <Link className="back-link" href={`/category/${job.category.slug}`}>
              ← {job.category.name}-এর সব বিজ্ঞপ্তি
            </Link>
          )}
        </aside>
      </div>

      <RelatedNotices
        id="org-notices"
        title={`${job.organization_name ?? 'একই প্রতিষ্ঠান'}: অন্যান্য নোটিশ`}
        notices={orgNotices}
        block
      />

      {related.length > 0 && (
        <section className="related-block" aria-labelledby="related-heading">
          <div className="related-title">
            <h2 id="related-heading">
              {expired
                ? relatedIsCategory && job.category
                  ? `${job.category.name}: এখন আবেদন চলছে`
                  : 'এখন আবেদন চলছে এমন বিজ্ঞপ্তি'
                : `${job.category?.name ?? 'চাকরি'}: আরও বিজ্ঞপ্তি`}
            </h2>
            <Link href={relatedIsCategory && job.category ? `/category/${job.category.slug}` : '/'}>সব দেখুন →</Link>
          </div>
          <div className="related-jobs">
            {related.map((r) => (
              <Link key={r.id} className="related-job" href={jobPath(r)}>
                <small>{r.organization_name || job.category?.name}</small>
                <h3>{r.title}</h3>
                <span>{r.deadline ? `আবেদন শেষ ${formatDateBn(r.deadline)}` : 'বিজ্ঞপ্তি দেখুন'} →</span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </article>
  );
}
