'use client';
// হোমের ছোট ক্লায়েন্ট অংশ: সাজানোর নিয়ম (design-wrap-এর মতো শেষ তারিখ আগে) ও ভাঙা ছবি সরানো।
import { useState } from 'react';
import { Ico } from '@/components/redesign/Ico';

/** তালিকার কার্ডগুলো CSS order দিয়ে সাজায়; সার্ভারের HTML (SEO) অপরিবর্তিত থাকে। */
export function DjSort() {
  const [value, setValue] = useState('new');
  return (
    <label className="dj-sort">
      <Ico k="filter" />
      <select
        id="sort"
        aria-label="সাজানোর নিয়ম"
        value={value}
        onChange={(e) => {
          const next = e.target.value;
          setValue(next);
          const cards = Array.from(document.querySelectorAll<HTMLElement>('#jobs > .dj-job'));
          const sorted = [...cards].sort((a, b) =>
            (a.dataset.deadline || '9999').localeCompare(b.dataset.deadline || '9999'),
          );
          cards.forEach((card) => {
            card.style.order = next === 'deadline' ? String(sorted.indexOf(card)) : '';
          });
        }}
      >
        <option value="new">নতুন প্রকাশিত</option>
        <option value="deadline">শেষ তারিখ আগে</option>
      </select>
    </label>
  );
}

/** ছবি না খুললে সরিয়ে দেয়, তখন রঙিন কভার দেখা যায় (home.js-এর error handler)। */
export function DjCoverImage({ src, eager }: { src: string; eager: boolean }) {
  const [broken, setBroken] = useState(false);
  if (broken) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      loading={eager ? 'eager' : 'lazy'}
      alt=""
      width={240}
      height={180}
      onError={() => setBroken(true)}
    />
  );
}
