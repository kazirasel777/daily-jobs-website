'use client';
// নোটিশ পাতার ছোট ক্লায়েন্ট আচরণ (design-wrap js/notices.js-এর মতো):
// মোবাইলের বিভাগ-select বদলালে সেই পাতায় যায়, ৯০০px-এর নিচে পাশের প্যানেল শুরুতে বন্ধ থাকে।
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

export function NoticeBoardClient() {
  const router = useRouter();
  useEffect(() => {
    const root = document.getElementById('page');
    if (!root) return;
    const select = root.querySelector<HTMLSelectElement>('.nb-select');
    const onChange = () => select && router.push(select.value);
    select?.addEventListener('change', onChange);
    if (window.matchMedia('(max-width: 900px)').matches) {
      root.querySelectorAll<HTMLDetailsElement>('.nb-agenda').forEach((panel) => {
        panel.open = false;
      });
    }
    return () => select?.removeEventListener('change', onChange);
  }, [router]);
  return null;
}

/** ছবি না খুললে সরে যায়, তখন প্রতিষ্ঠানের নাম দেখা যায়। */
export function NoticeThumbImage({ src }: { src: string }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} />;
}
