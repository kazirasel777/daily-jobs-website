// হোম ও বিভাগের পাতা একই শেল দেখায়; তালিকার বাইরের অংশের (সাইডবার কাউন্ট, শেষ সময়, নোটিশ) ডেটা এখান থেকে আসে,
// যাতে বিভাগ বদলালে শুধু চাকরির তালিকা বদলায়।
import { ApiUnavailableError, getJobs, getLatestNoticesSafe } from '@/lib/api';
import { daysUntil } from '@/lib/format';
import type { JobCategory, JobListItem, PaginatedResponse } from '@/types/job';
import type { PublicNotice } from '@/types/notice';

export const HOME_PER_PAGE = 12;

export interface HomeExtras {
  closingSoon: { job: JobListItem; days: number }[];
  notices: PublicNotice[];
}

/** Sidebar counts: site-wide total plus one count per category (never the selected category's total). */
export async function getCategoryCounts(
  categories: JobCategory[],
): Promise<{ totalJobs: number | null; categoryCounts: number[] }> {
  try {
    const [all, counts] = await Promise.all([
      getJobs({ page: 1, per_page: 1 }),
      Promise.all(categories.map((c) => getJobs({ category: c.slug, per_page: 1 }).then((r) => r.meta.total))),
    ]);
    return { totalJobs: all.meta.total, categoryCounts: counts };
  } catch (error) {
    // Counts are decoration: an outage shows "—" instead of taking the whole page down.
    if (error instanceof ApiUnavailableError) return { totalJobs: null, categoryCounts: [] };
    throw error;
  }
}

/** Closing-soon cards and latest notices: the same on the home page and every category page. */
export async function getHomeExtras(): Promise<HomeExtras> {
  const [closingSource, notices] = await Promise.all([
    getJobs({ page: 1, per_page: 50 }).catch(() => null),
    getLatestNoticesSafe(5),
  ]);
  const closingSoon = (closingSource?.data ?? [])
    .map((job) => ({ job, days: daysUntil(job.deadline) }))
    .filter((x): x is { job: JobListItem; days: number } => x.days !== null && x.days >= 0 && x.days <= 3)
    .sort((a, b) => a.days - b.days)
    .slice(0, 3);
  return { closingSoon, notices };
}

/**
 * The job list itself, filtered by the API (category and page are sent to the server).
 * An API outage becomes `null`, so the page can show an error in the list area only
 * instead of an empty-category message.
 */
export async function getJobListSafe(params: { category?: string; page: number }): Promise<PaginatedResponse<JobListItem> | null> {
  try {
    return await getJobs({ category: params.category, page: params.page, per_page: HOME_PER_PAGE });
  } catch (error) {
    if (error instanceof ApiUnavailableError) return null;
    throw error;
  }
}
