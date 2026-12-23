// File: lib/sitemap-builder.ts
// Core production sitemap generation, bounded freshness, and resilience logic.
// Separated from the Next.js route entrypoint so it can be tested directly and
// reliably without framework-internal mocks.
import type { MetadataRoute } from 'next';
import type { JobCategory, JobListItem, QuestionCollection, SitemapJobItem, Subject } from '@/types/job';
import type { SitemapNoticeItem } from '@/types/notice';

/** Target revalidation interval for search engine discovery (15 minutes). */
export const SITEMAP_REVALIDATE_SECONDS = 900;

/**
 * Maximum allowable age of a stale snapshot before it is considered expired (24 hours).
 * Stale-while-revalidate must not serve severely outdated data indefinitely.
 */
export const MAX_STALE_AGE_MS = 24 * 60 * 60 * 1000;

/** lib/qb.ts-এর GROUP_DEFS-এর মতো (এই ফাইল আলাদা করে টেস্ট হয়, তাই এখানে আলাদা): প্রকাশিত প্রশ্নপত্রের বিভাগ। */
function examGroupKeys(
  collections: Array<{ slug: string; question_count: number; name?: string; type?: string; exam_category?: { slug: string } | null }>,
): string[] {
  const aliases: Record<string, string> = { 'govt-other': 'other', 'primary-teacher': 'primary', 'teacher-registration': 'ntrca' };
  const defs: [string, RegExp][] = [
    ['bcs', /বিসিএস|বি\.? সি\.? এস|bcs/i],
    ['primary', /প্রাথমিক|primary/i],
    ['bank', /ব্যাংক|bank|bscs/i],
    ['ntrca', /নিবন্ধন|এনটিআরসিএ|ntrca/i],
  ];
  const keys = new Set<string>();
  for (const c of collections) {
    if (c.question_count <= 0 || ['practice', 'model_test'].includes(c.type ?? '')) continue;
    const slug = c.exam_category?.slug;
    keys.add(slug ? (aliases[slug] ?? slug) : (defs.find(([, re]) => re.test(`${c.name ?? ''} ${c.slug}`))?.[0] ?? 'other'));
  }
  return [...keys];
}

/** components/qb/QbQuestionsPage-এর QB_PAGE_SIZE (এই ফাইল আলাদা করে টেস্ট হয়, তাই এখানে আলাদা)। */
const QB_PAGE_SIZE = 20;

/** Threshold below which study questions, subjects, and collections remain unindexed. */
export const MIN_INDEXABLE_QUESTIONS = 10;

export interface StudySitemapData {
  subjects: Array<Pick<Subject, 'slug' | 'question_count'>>;
  collections: Array<
    Pick<QuestionCollection, 'slug' | 'question_count'> &
      Partial<Pick<QuestionCollection, 'name' | 'type' | 'reading_only_count' | 'updated_at'>> & { exam_category?: { slug: string } | null }
  >;
  questionTotal: number;
  affairsTotal: number;
  affairsLatestDate: string | null;
  updatedAt: number;
}

export interface SitemapPayload {
  entries: MetadataRoute.Sitemap;
  /** Actual timestamp when the data was successfully fetched from the primary upstream API. */
  generatedAt: number;
}

export interface SitemapCacheEntry<T> {
  data: T;
  createdAt: number;
}

export interface SitemapCacheAdapter {
  get<T>(key: string): Promise<SitemapCacheEntry<T> | null>;
  set<T>(key: string, data: T, createdAt: number): Promise<void>;
}

/** In-memory cache adapter for process-level fallback and test verification. */
export class MemoryCacheAdapter implements SitemapCacheAdapter {
  private store = new Map<string, SitemapCacheEntry<unknown>>();

  async get<T>(key: string): Promise<SitemapCacheEntry<T> | null> {
    const entry = this.store.get(key);
    if (!entry) return null;
    return entry as SitemapCacheEntry<T>;
  }

  async set<T>(key: string, data: T, createdAt: number): Promise<void> {
    this.store.set(key, { data, createdAt });
  }

  clear(): void {
    this.store.clear();
  }
}

export function validDate(value?: string | null): Date | undefined {
  if (!value) return undefined;
  const d = new Date(value);
  return isNaN(d.getTime()) ? undefined : d;
}

export function latest(dates: (Date | undefined)[]): Date | undefined {
  return dates.reduce<Date | undefined>((max, d) => (d && (!max || d > max) ? d : max), undefined);
}

export interface BuildSitemapDataParams {
  jobs: JobListItem[];
  /** Expired circulars still in the /old-jobs list (same canonical /job/ URLs, index-eligible). */
  oldJobs?: JobListItem[];
  /**
   * Every once-published job from /sitemap/jobs (no archive-window limit). When given, job URLs
   * come from here (only `indexable` ones, so the sitemap never lists a noindex page) and
   * `oldJobs` is not needed.
   */
  indexJobs?: SitemapJobItem[] | null;
  categories: JobCategory[];
  studyData?: StudySitemapData | null;
  /** Every visible notice (/sitemap/notices); only `indexable` ones get a detail URL. */
  notices?: SitemapNoticeItem[] | null;
  siteUrl?: string;
}

/**
 * Pure generator: constructs the sitemap URL array from in-memory inputs.
 * If jobs is empty (genuine 0 published jobs from API), static pages and other
 * eligible content are still emitted as a valid sitemap.
 */
export function buildSitemapData({
  jobs,
  oldJobs = [],
  indexJobs = null,
  categories,
  studyData,
  notices = null,
  siteUrl = 'https://dailyjobs.bd',
}: BuildSitemapDataParams): MetadataRoute.Sitemap {
  const cleanSiteUrl = siteUrl.replace(/\/+$/, '');
  const toUrl = (path: string) => `${cleanSiteUrl}${path.startsWith('/') ? path : `/${path}`}`;

  const entries: MetadataRoute.Sitemap = [];

  // Home page: last change is the newest published job (omitted if no published jobs)
  entries.push({
    url: toUrl('/'),
    ...(jobs.length > 0 ? { lastModified: latest(jobs.map((j) => validDate(j.published_at))) } : {}),
  });

  // Categories with at least one active job (in-memory filtering: 0 extra API calls)
  for (const c of categories) {
    const categoryJobs = jobs.filter((j) => j.category?.slug === c.slug);
    if (categoryJobs.length === 0) continue;
    const newest = latest(categoryJobs.map((j) => validDate(j.published_at)));
    entries.push({
      url: toUrl(`/category/${c.slug}`),
      ...(newest ? { lastModified: newest } : {}),
    });
  }

  // Job detail pages. With the full list every once-published, indexable job is listed for as
  // long as its page stays live, not only while it is in the /old-jobs window. Without it
  // (older API): active first, then old circulars from the archive list. Same URL never twice.
  const jobSources: Array<Pick<JobListItem, 'id' | 'slug' | 'published_at'> & { updated_at?: string | null }> = indexJobs
    ? [...jobs, ...indexJobs.filter((j) => j.indexable).map((j) => ({ ...j, slug: j.slug ?? '' }))]
    : [...jobs, ...oldJobs];
  const seen = new Set<string>();
  for (const job of jobSources) {
    const url = toUrl(`/job/${job.slug || job.id}`);
    if (seen.has(url)) continue;
    seen.add(url);
    const modified = validDate(job.updated_at) ?? validDate(job.published_at);
    entries.push({
      url,
      ...(modified ? { lastModified: modified } : {}),
    });
  }

  // Archive list: only the unfiltered first page (filter and page URLs stay out of the sitemap)
  const hasOldJobs = indexJobs ? indexJobs.some((j) => j.availability !== 'active') : oldJobs.length > 0;
  if (hasOldJobs) {
    entries.push({ url: toUrl('/old-jobs') });
  }

  // Study pages follow the threshold (MIN_INDEXABLE_QUESTIONS = 10)
  if (studyData) {
    if (studyData.questionTotal >= MIN_INDEXABLE_QUESTIONS) {
      entries.push({ url: toUrl('/question-bank') });
    }
    studyData.subjects
      .filter((s) => s.question_count >= MIN_INDEXABLE_QUESTIONS)
      .forEach((s) => {
        entries.push({ url: toUrl(`/question-bank/subject/${s.slug}`) });
        // পরের পাতাগুলোও আলাদা প্রশ্নের, self-canonical ও ইনডেক্সযোগ্য (প্রতি পাতায় QB_PAGE_SIZE প্রশ্ন)
        const pages = Math.min(Math.ceil(s.question_count / QB_PAGE_SIZE), 50);
        for (let p = 2; p <= pages; p++) entries.push({ url: toUrl(`/question-bank/subject/${s.slug}?page=${p}`) });
      });
    studyData.collections
      .filter((c) => c.question_count >= MIN_INDEXABLE_QUESTIONS)
      .forEach((c) => {
        const modified = validDate(c.updated_at);
        const lastMod = modified ? { lastModified: modified } : {};
        entries.push({ url: toUrl(`/question-bank/set/${c.slug}`), ...lastMod });
        // বিষয়ের পাতার মতোই: প্রশ্নপত্রের পরের পাতাগুলোও আলাদা প্রশ্নের
        const pages = Math.min(Math.ceil((c.question_count + Number(c.reading_only_count ?? 0)) / QB_PAGE_SIZE), 50);
        for (let p = 2; p <= pages; p++) entries.push({ url: toUrl(`/question-bank/set/${c.slug}?page=${p}`), ...lastMod });
      });
    // পরীক্ষার বিভাগ (বিসিএস, ব্যাংক…) — অন্তত একটি প্রকাশিত প্রশ্নপত্র থাকলে
    examGroupKeys(studyData.collections).forEach((key) => entries.push({ url: toUrl(`/question-bank/exam/${key}`) }));
    // স্টাডি জোন (অনলাইন পরীক্ষা)
    if (studyData.questionTotal >= MIN_INDEXABLE_QUESTIONS) {
      entries.push({ url: toUrl('/study') });
    }

    if (studyData.affairsTotal >= MIN_INDEXABLE_QUESTIONS) {
      entries.push({
        url: toUrl('/current-affairs'),
        ...(studyData.affairsLatestDate ? { lastModified: validDate(studyData.affairsLatestDate) } : {}),
      });
    }
  }

  // Notices: the list (last change = newest notice) and every indexable detail page.
  // Filtered list views are noindex and stay out; paginated pages are reached by links.
  const noticeRows = notices ?? [];
  const newestNotice = latest(noticeRows.map((n) => validDate(n.updated_at) ?? validDate(n.published_at)));
  entries.push({ url: toUrl('/notices'), ...(newestNotice ? { lastModified: newestNotice } : {}) });
  // ধরনভিত্তিক তালিকা (/notices/results …): সেই ধরনের অন্তত একটি নোটিশ থাকলে, শেষ পরিবর্তন = সেই ধরনের নতুনতম।
  // পুরোনো API (kind নেই) হলে শুধু ফলাফলের পাতা — বাকিগুলো /notices থেকে লিংকে পাওয়া যায়।
  const typePages: [string, (n: SitemapNoticeItem) => boolean][] = [
    ['/notices/results', (n) => n.type === 'result'],
    ['/notices/exam-schedule', (n) => n.kind === 'exam_schedule'],
    ['/notices/admit-card', (n) => n.kind === 'admit_card'],
    ['/notices/viva', (n) => n.kind === 'viva'],
    ['/notices/general', (n) => n.kind === 'general'],
  ];
  for (const [path, match] of typePages) {
    const rows = noticeRows.filter(match);
    if (rows.length === 0) continue;
    const newest = latest(rows.map((n) => validDate(n.updated_at) ?? validDate(n.published_at)));
    entries.push({ url: toUrl(path), ...(newest ? { lastModified: newest } : {}) });
  }
  for (const n of noticeRows) {
    if (!n.indexable) continue;
    const modified = validDate(n.updated_at) ?? validDate(n.published_at);
    entries.push({ url: toUrl(`/notices/${n.slug || n.id}`), ...(modified ? { lastModified: modified } : {}) });
  }

  // Static informational pages are always indexable, even if jobs = 0
  for (const path of ['/about', '/contact', '/privacy', '/disclaimer', '/sources']) {
    entries.push({ url: toUrl(path) });
  }

  return entries;
}

export const STUDY_CACHE_KEY = 'dailyjobs-study-sitemap-v1';

/**
 * Fetches live study data across endpoints.
 * Throws an explicit error if any endpoint fails so Next.js unstable_cache does NOT
 * overwrite valid cached data during background revalidation.
 */
export async function fetchLiveStudySitemapData({
  fetchStudySubjects,
  fetchStudyCollections,
  fetchStudyQuestions,
  fetchCurrentAffairs,
}: {
  fetchStudySubjects: () => Promise<Subject[]>;
  fetchStudyCollections: () => Promise<QuestionCollection[]>;
  fetchStudyQuestions: () => Promise<{ meta: { total: number } }>;
  fetchCurrentAffairs: () => Promise<{ data: Array<{ affair_date?: string | null }>; meta: { total: number } }>;
}): Promise<StudySitemapData> {
  const [subjectsRes, collectionsRes, questionsRes, affairsRes] = await Promise.allSettled([
    fetchStudySubjects(),
    fetchStudyCollections(),
    fetchStudyQuestions(),
    fetchCurrentAffairs(),
  ]);

  const failures = [subjectsRes, collectionsRes, questionsRes, affairsRes].filter(
    (r): r is PromiseRejectedResult => r.status === 'rejected'
  );

  if (failures.length > 0) {
    const errorDetails = failures.map((f) => f.reason?.message || String(f.reason)).join(', ');
    throw new Error(`Optional study endpoints failed (${failures.length} errors): ${errorDetails}`);
  }

  return {
    subjects: (subjectsRes as PromiseFulfilledResult<Subject[]>).value,
    collections: (collectionsRes as PromiseFulfilledResult<QuestionCollection[]>).value,
    questionTotal: (questionsRes as PromiseFulfilledResult<{ meta: { total: number } }>).value.meta.total,
    affairsTotal: (affairsRes as PromiseFulfilledResult<{ meta: { total: number } }>).value.meta.total,
    affairsLatestDate:
      (affairsRes as PromiseFulfilledResult<{ data: Array<{ affair_date?: string | null }> }>).value.data[0]
        ?.affair_date ?? null,
    updatedAt: Date.now(),
  };
}

export interface ResolveStudyDataParams {
  fetchLiveStudy: () => Promise<StudySitemapData>;
  cache?: SitemapCacheAdapter | null;
  now?: number;
  maxStaleAgeMs?: number;
}

/**
 * Resolves study metadata.
 * Evaluates study data age using its true updatedAt timestamp.
 * If fetchLiveStudy returns an expired snapshot or fails with an expired cache,
 * the outdated study data is omitted while jobs discovery continues normally.
 * When saving to cache, preserves the true updatedAt timestamp to avoid resetting age.
 */
export async function resolveStudySitemapData({
  fetchLiveStudy,
  cache = null,
  now = Date.now(),
  maxStaleAgeMs = MAX_STALE_AGE_MS,
}: ResolveStudyDataParams): Promise<StudySitemapData> {
  const emptyStudyData: StudySitemapData = {
    subjects: [],
    collections: [],
    questionTotal: 0,
    affairsTotal: 0,
    affairsLatestDate: null,
    updatedAt: now,
  };

  try {
    const studyData = await fetchLiveStudy();
    // 1. Verify study data age using its actual updatedAt timestamp
    const actualTimestamp = typeof studyData.updatedAt === 'number' ? studyData.updatedAt : now;
    const age = now - actualTimestamp;

    if (age > maxStaleAgeMs) {
      console.warn(
        `[Sitemap] Received study snapshot is expired: age ${Math.round(age / 1000)}s > max ${Math.round(
          maxStaleAgeMs / 1000
        )}s. Omission to keep jobs discovery clean.`
      );
      // Exceeded allowable age: omit outdated study data; jobs sitemap remains active
      return emptyStudyData;
    }

    // 2. Preserve original timestamp when storing in cache (do not reset age to now!)
    if (cache) {
      await cache.set(STUDY_CACHE_KEY, studyData, actualTimestamp).catch(() => {});
    }

    return {
      ...studyData,
      updatedAt: actualTimestamp,
    };
  } catch (err) {
    console.warn('[Sitemap] Live study fetch failed. Checking durable cache for fallback snapshot...', err);
    if (cache) {
      const cached = await cache.get<StudySitemapData>(STUDY_CACHE_KEY).catch(() => null);
      if (cached) {
        const actualTimestamp =
          typeof cached.data?.updatedAt === 'number' ? cached.data.updatedAt : cached.createdAt;
        const age = now - actualTimestamp;
        if (age <= maxStaleAgeMs) {
          console.warn('[Sitemap] Reusing cached study snapshot within allowable age.');
          return {
            ...cached.data,
            updatedAt: actualTimestamp,
          };
        } else {
          console.warn(
            `[Sitemap] Cached study snapshot expired: age ${Math.round(age / 1000)}s > max ${Math.round(
              maxStaleAgeMs / 1000
            )}s.`
          );
        }
      }
    }
    // Cold start with no cache or expired: return empty study data without failing jobs discovery
    return emptyStudyData;
  }
}


export interface GenerateSitemapParams {
  fetchJobs: () => Promise<JobListItem[]>;
  /** Optional: an outage or an older API simply leaves old circulars out of this snapshot. */
  fetchOldJobs?: () => Promise<JobListItem[]>;
  /**
   * Optional full list of once-published jobs (/sitemap/jobs). `null` = endpoint not deployed yet,
   * then `fetchOldJobs` is used instead.
   */
  fetchSitemapJobs?: () => Promise<SitemapJobItem[] | null>;
  fetchCategories: () => Promise<JobCategory[]>;
  fetchStudyData?: () => Promise<StudySitemapData>;
  /** Optional: `null` = older API without /sitemap/notices (detail URLs omitted). A failure serves the last complete snapshot. */
  fetchSitemapNotices?: () => Promise<SitemapNoticeItem[] | null>;
  cache?: SitemapCacheAdapter | null;
  siteUrl?: string;
  now?: number;
  maxStaleAgeMs?: number;
}

export const SITEMAP_CACHE_KEY = 'dailyjobs-sitemap-v2';

/**
 * Production sitemap orchestrator.
 * Distinguishes genuine zero-job results from API failures.
 * On API failure: uses durable cache fallback if age <= maxStaleAgeMs; otherwise throws honest error.
 * Preserves the original generation timestamp so fallback data does not reset its age to zero.
 */
export async function generateSitemapWithResilience({
  fetchJobs,
  fetchOldJobs,
  fetchSitemapJobs,
  fetchCategories,
  fetchStudyData,
  fetchSitemapNotices,
  cache = null,
  siteUrl,
  now = Date.now(),
  maxStaleAgeMs = MAX_STALE_AGE_MS,
}: GenerateSitemapParams): Promise<SitemapPayload> {
  try {
    // 1. Mandatory Core: Fetch jobs
    // If API is down / network fails -> throws ApiUnavailableError (caught below)
    // If API succeeds with 0 jobs -> returns [] (valid empty array, handled cleanly)
    const jobs = await fetchJobs();

    // 2. Fetch categories (Safe: falls back to extracting unique categories from jobs if taxonomy API fails)
    let categories: JobCategory[] = [];
    try {
      categories = await fetchCategories();
    } catch {
      categories = [];
    }
    if (categories.length === 0 && jobs.length > 0) {
      const catMap = new Map<string, JobCategory>();
      for (const j of jobs) {
        if (j.category?.slug && j.category?.name) {
          catMap.set(j.category.slug, j.category);
        }
      }
      categories = Array.from(catMap.values());
    }

    // 3. Optional study data
    let studyData: StudySitemapData | null = null;
    if (fetchStudyData) {
      try {
        studyData = await fetchStudyData();
      } catch (err) {
        console.warn('[Sitemap] Study data resolver failed:', err);
      }
    }

    // 3b. Old circulars: the full once-published list first, the /old-jobs window as fallback
    let indexJobs: SitemapJobItem[] | null = null;
    let oldJobs: JobListItem[] = [];
    let oldCoverageFailed = false;
    if (fetchSitemapJobs) {
      try {
        indexJobs = await fetchSitemapJobs();
      } catch (err) {
        oldCoverageFailed = true;
        console.warn('[Sitemap] Full job list unavailable:', err);
      }
    }
    if (indexJobs === null && fetchOldJobs) {
      try {
        oldJobs = await fetchOldJobs();
      } catch (err) {
        oldCoverageFailed = true;
        console.warn('[Sitemap] Old jobs list unavailable:', err);
      }
    }

    // 3c. Notices (an outage counts like the old-job list: serve the last complete snapshot)
    let notices: SitemapNoticeItem[] | null = null;
    if (fetchSitemapNotices) {
      try {
        notices = await fetchSitemapNotices();
      } catch (err) {
        oldCoverageFailed = true;
        console.warn('[Sitemap] Notice list unavailable:', err);
      }
    }

    // Last known good: an outage of the old-job lists must not quietly drop hundreds of live
    // pages from the sitemap. A recent complete snapshot is served instead when there is one.
    if (oldCoverageFailed && cache) {
      const cached = await cache.get<SitemapPayload>(SITEMAP_CACHE_KEY).catch(() => null);
      const generatedAt = cached ? (typeof cached.data.generatedAt === 'number' ? cached.data.generatedAt : cached.createdAt) : 0;
      if (cached && now - generatedAt <= maxStaleAgeMs) {
        console.warn('[Sitemap] Serving the last complete snapshot while the old-job list is down.');
        return { entries: cached.data.entries, generatedAt };
      }
    }

    // 4. Build sitemap entries
    const entries = buildSitemapData({
      jobs,
      oldJobs,
      indexJobs,
      categories,
      studyData,
      notices,
      siteUrl,
    });

    const payload: SitemapPayload = {
      entries,
      generatedAt: now, // True successful generation timestamp
    };

    // 5. Store only a complete sitemap as the last-known-good snapshot
    if (cache && !oldCoverageFailed) {
      await cache.set(SITEMAP_CACHE_KEY, payload, now).catch(() => {});
    }

    return payload;
  } catch (error) {
    // Jobs API failed! Check cache for fallback snapshot
    if (cache) {
      const cached = await cache.get<SitemapPayload>(SITEMAP_CACHE_KEY).catch(() => null);
      if (cached) {
        const payload = cached.data;
        // CRITICAL: Preserve the original generatedAt timestamp of the snapshot!
        const originalGeneratedAt =
          typeof payload.generatedAt === 'number' ? payload.generatedAt : cached.createdAt;
        const age = now - originalGeneratedAt;

        if (age <= maxStaleAgeMs) {
          console.warn(
            `[Sitemap] Jobs API failed; serving cached sitemap snapshot (age: ${Math.round(
              age / 1000
            )}s, generatedAt: ${originalGeneratedAt}).`
          );
          // Return the payload with the ORIGINAL generatedAt! DO NOT reset age to 0!
          return {
            entries: payload.entries,
            generatedAt: originalGeneratedAt,
          };
        } else {
          console.error(
            `[Sitemap] Cached snapshot expired (age: ${Math.round(age / 1000)}s > max: ${Math.round(
              maxStaleAgeMs / 1000
            )}s). Aborting fallback.`
          );
          throw new Error(`Sitemap snapshot expired: age ${age}ms exceeds maximum allowed ${maxStaleAgeMs}ms`);
        }
      }
    }

    // Cold start with no cache or expired snapshot: rethrow honest retryable error
    throw error;
  }
}

/**
 * Route-level handler: verifies the actual age of the cached payload before returning.
 * Ensures that even if the framework cache served stale data, snapshots exceeding
 * MAX_STALE_AGE_MS are strictly rejected.
 */
export async function handleSitemapRoute({
  fetchPayload,
  now = Date.now(),
  maxStaleAgeMs = MAX_STALE_AGE_MS,
}: {
  fetchPayload: () => Promise<SitemapPayload>;
  now?: number;
  maxStaleAgeMs?: number;
}): Promise<MetadataRoute.Sitemap> {
  const payload = await fetchPayload();
  const age = now - payload.generatedAt;

  if (age > maxStaleAgeMs) {
    console.error(
      `[Sitemap Route] Cached sitemap payload expired: age ${Math.round(age / 1000)}s exceeds maximum allowed ${Math.round(
        maxStaleAgeMs / 1000
      )}s.`
    );
    throw new Error(`Sitemap payload expired: age ${age}ms exceeds maximum allowable ${maxStaleAgeMs}ms`);
  }

  return payload.entries.map((entry) => ({
    ...entry,
    ...(entry.lastModified ? { lastModified: new Date(entry.lastModified) } : {}),
  }));
}
