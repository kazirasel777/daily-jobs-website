'use client';

// বিভাগ বদলালে লোডিং শুধু চাকরির তালিকার অংশে দেখায়; বাকি হোম (হেডার, সাইডবার, ইন্ট্রো) যেমন আছে তেমন থাকে।
// Next.js-এর নিজস্ব client navigation (router.push) ব্যবহার হয়; URL /category/{slug} থাকে, পূর্ণ reload হয় না।
import { createContext, useContext, useTransition, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';

interface ListNav {
  pending: boolean;
  go: (href: string) => void;
}

const ListNavContext = createContext<ListNav | null>(null);

export function HomeListNavProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const go = (href: string) => startTransition(() => router.push(href, { scroll: false }));
  return <ListNavContext.Provider value={{ pending, go }}>{children}</ListNavContext.Provider>;
}

export function useHomeListNav(): ListNav | null {
  return useContext(ListNavContext);
}

/** Wraps the job list; dims it and marks it busy while a category switch is loading. */
export function HomeListRegion({ children }: { children: ReactNode }) {
  const nav = useHomeListNav();
  const pending = nav?.pending ?? false;
  return (
    <div className={`home-list-region${pending ? ' is-pending' : ''}`} aria-busy={pending}>
      {children}
    </div>
  );
}
