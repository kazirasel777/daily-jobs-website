// File: app/notices/page.tsx
// নোটিশ ও ফলাফল — সব ধরনের নোটিশ। ধরনভিত্তিক তালিকার নিজস্ব পাতা আছে (/notices/results ইত্যাদি);
// পুরোনো /notices?filter=… ঠিকানা সেখানে স্থায়ীভাবে (308) যায়, যাতে আগের লিংকের মান নতুন পাতায় আসে।
import type { Metadata } from 'next';
import { permanentRedirect } from 'next/navigation';
import NoticeBoard, { NOTICE_FILTERS, noticeBoardMetadata, noticeFilterByKey, noticeFilterHref } from '@/components/notices/NoticeBoard';
import { parsePage } from '@/lib/format';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  return noticeBoardMetadata(NOTICE_FILTERS[0], await searchParams);
}

export default async function NoticesPage({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  if (sp.filter !== undefined) {
    const filter = noticeFilterByKey(sp.filter) ?? NOTICE_FILTERS[0];
    permanentRedirect(noticeFilterHref(parsePage(sp.page), filter.key));
  }
  return <NoticeBoard filter={NOTICE_FILTERS[0]} sp={sp} />;
}
