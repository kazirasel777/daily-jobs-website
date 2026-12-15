// File: app/notices/exam-schedule/page.tsx
// একটি ধরনের নোটিশের নিজস্ব, ইনডেক্সযোগ্য তালিকা — নকশা /notices-এর মতোই (components/notices/NoticeBoard)।
import type { Metadata } from 'next';
import NoticeBoard, { noticeBoardMetadata, noticeFilterByKey } from '@/components/notices/NoticeBoard';

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const filter = noticeFilterByKey('exam_schedule')!;

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  return noticeBoardMetadata(filter, await searchParams);
}

export default async function NoticeFilterPage({ searchParams }: { searchParams: SearchParams }) {
  return <NoticeBoard filter={filter} sp={await searchParams} />;
}
