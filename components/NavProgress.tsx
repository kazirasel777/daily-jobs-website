'use client';
// পাতা বদলের সময় উপরে সরু লোডিং-রেখা। position: fixed আর transform দিয়ে আঁকা — কোনো লেআউট সরে না,
// সার্ভারের HTML-এ কিছু যোগ হয় না (SEO-তে প্রভাব নেই)। শুধু একই সাইটের ভেতরের লিংকে চলে।
import { useEffect, useRef } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

export default function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams()?.toString() ?? '';
  const bar = useRef<HTMLDivElement>(null);
  const timers = useRef<number[]>([]);

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  // নতুন পাতা এসে গেলে রেখা পূর্ণ হয়ে মিলিয়ে যায়
  useEffect(() => {
    const el = bar.current;
    if (!el || el.dataset.state !== 'loading') return;
    clear();
    el.dataset.state = 'done';
    el.style.transform = 'scaleX(1)';
    timers.current.push(
      window.setTimeout(() => {
        el.style.opacity = '0';
      }, 180),
      window.setTimeout(() => {
        el.dataset.state = '';
        el.style.transition = 'none';
        el.style.transform = 'scaleX(0)';
      }, 450),
    );
  }, [pathname, search]);

  useEffect(() => {
    const start = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const a = (event.target as Element | null)?.closest?.('a');
      if (!a || !a.href || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      // একই পাতা বা শুধু #অংশ বদল → নেভিগেশন নয়
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      const el = bar.current;
      if (!el) return;
      clear();
      el.dataset.state = 'loading';
      el.style.transition = 'none';
      el.style.opacity = '1';
      el.style.transform = 'scaleX(0.08)';
      // ধীরে ধীরে এগোয়, শেষ ধাপ নতুন পাতা এলে; ১০ সেকেন্ডে না এলে নিজে মিলিয়ে যায়
      requestAnimationFrame(() => {
        el.style.transition = 'transform 8s cubic-bezier(0.1, 0.7, 0.2, 1), opacity 0.25s ease';
        el.style.transform = 'scaleX(0.85)';
      });
      timers.current.push(
        window.setTimeout(() => {
          el.dataset.state = '';
          el.style.opacity = '0';
        }, 10000),
      );
    };
    // capture: next/link নিজের onClick-এ preventDefault করে, তাই তার আগে শুনতে হয়
    document.addEventListener('click', start, true);
    return () => {
      document.removeEventListener('click', start, true);
      clear();
    };
  }, []);

  return (
    <div
      ref={bar}
      aria-hidden="true"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        height: '3px',
        zIndex: 9999,
        pointerEvents: 'none',
        background: 'var(--home-green, #00634f)',
        transform: 'scaleX(0)',
        transformOrigin: '0 50%',
        opacity: 0,
      }}
    />
  );
}
