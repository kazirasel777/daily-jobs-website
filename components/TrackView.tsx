'use client';
import { useEffect } from 'react';
import { trackOnce } from '@/lib/analytics';

/** পাতা খোলার GA4 ইভেন্ট (একই জিনিসে প্রতি ভিজিটে একবার)। */
export default function TrackView({ event, id, type }: { event: string; id: string | number; type?: string }) {
  useEffect(() => trackOnce(event, id, { item_id: String(id), content_type: type }), [event, id, type]);
  return null;
}
