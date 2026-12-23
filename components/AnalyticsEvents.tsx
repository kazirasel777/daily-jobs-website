'use client';
// ক্লিকের GA4 ইভেন্ট: পুরো সাইটে একটাই listener। যে লিংকে data-dj-action আছে শুধু সেটিই গোনা হয়।
import { useEffect } from 'react';
import { track } from '@/lib/analytics';

const EVENTS: Record<string, string> = {
  apply: 'job_apply_click',
  notice: 'official_notice_click',
  circular: 'circular_view',
  download: 'circular_download',
};

export default function AnalyticsEvents() {
  useEffect(() => {
    let last: { el: Element; at: number } | null = null;

    const onClick = (event: MouseEvent) => {
      if (event.type === 'auxclick' && event.button !== 1) return; // শুধু মাঝের বোতামে নতুন ট্যাব
      const el = (event.target as Element | null)?.closest?.('[data-dj-action]');
      const name = el && EVENTS[el.getAttribute('data-dj-action') ?? ''];
      if (!el || !name) return;
      // দ্রুত দুইবার চাপলে একবারই
      if (last && last.el === el && event.timeStamp - last.at < 1500) return;
      last = { el, at: event.timeStamp };

      const scope = el.closest<HTMLElement>('[data-dj-item]');
      let host: string | undefined;
      try {
        host = new URL((el as HTMLAnchorElement).href).hostname;
      } catch {}
      track(name, { content_type: scope?.dataset.djType, item_id: scope?.dataset.djItem, target_host: host });
    };

    document.addEventListener('click', onClick, true);
    document.addEventListener('auxclick', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('auxclick', onClick, true);
    };
  }, []);

  return null;
}
