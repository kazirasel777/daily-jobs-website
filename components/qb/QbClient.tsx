'use client';
// প্রশ্নব্যাংকের ক্লায়েন্ট আচরণ (design-wrap js/question-bank.js readEvents(), loadPaperCounts()):
// উত্তর দেখুন সুইচ, প্রশ্ন নম্বরে লাফ, নম্বরের ডায়ালগ, পরিসর বদল, মোবাইলের select, প্রশ্নপত্রে বিষয়ের সংখ্যা।
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toBnNumber } from '@/lib/format';

export default function QbClient() {
  const router = useRouter();
  useEffect(() => {
    const root = document.getElementById('page');
    if (!root) return;
    const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s);
    const dialog = $<HTMLDialogElement>('#qb-dialog');

    const setActive = (id: string) => {
      root.querySelectorAll('[data-jump]').forEach((b) => {
        if ((b as HTMLElement).dataset.jump === id) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
    };

    const onChange = (e: Event) => {
      const el = e.target as HTMLElement;
      if (el.id === 'qb-reveal') $('#qb-cards')?.classList.toggle('show-answers', (el as HTMLInputElement).checked);
      if (el.matches('.qb-range')) {
        dialog?.close();
        router.push((el as HTMLSelectElement).value);
      }
      if (el.matches('select[data-navigate]')) router.push((el as HTMLSelectElement).value);
    };

    const onClick = (e: MouseEvent) => {
      const button = (e.target as HTMLElement).closest('button');
      if (!button || !root.contains(button)) return;
      if (button.dataset.jump) {
        dialog?.close();
        const card = $(`#q-${button.dataset.jump}`);
        if (!card) return;
        setActive(button.dataset.jump);
        card.focus({ preventScroll: true });
        card.scrollIntoView({ block: 'start' });
      }
      if (button.dataset.action === 'jump' && dialog) {
        const body = dialog.querySelector('#qb-dialog-body');
        if (body) body.innerHTML = $('#qb-map')?.innerHTML ?? '';
        if (!dialog.open) dialog.showModal();
      }
    };

    root.addEventListener('change', onChange);
    root.addEventListener('click', onClick);

    // মোবাইলে বিষয়ের তালিকা শুরুতে বন্ধ
    const menu = $<HTMLDetailsElement>('.qb-subjects');
    if (menu && window.matchMedia('(max-width:900px)').matches) menu.open = false;

    // প্রশ্নপত্রের পাতায় প্রতিটি বিষয়ে কতটি প্রশ্ন — মেনু খোলা থাকলে, একসাথে সর্বোচ্চ তিনটি অনুরোধ
    const set = root.dataset.set;
    const current = root.dataset.subject;
    let cancelled = false;
    const start = () => {
      if (!menu?.open || !set) return;
      menu.removeEventListener('toggle', start);
      const pending = Array.from(menu.querySelectorAll<HTMLElement>('[data-count-for]'));
      const worker = async () => {
        while (pending.length && !cancelled) {
          const badge = pending.shift()!;
          const slug = badge.dataset.countFor!;
          try {
            const r = await fetch(`/api/study/questions?collection=${encodeURIComponent(set)}&subject=${encodeURIComponent(slug)}&per_page=1&include=reading_only`);
            const json = r.ok ? await r.json() : null;
            const n = Number(json?.meta?.total);
            if (!Number.isFinite(n)) badge.textContent = '—';
            else if (n === 0 && slug !== current) badge.parentElement?.remove();
            else badge.textContent = toBnNumber(n);
          } catch {
            badge.textContent = '—';
          }
        }
      };
      for (let i = 0; i < 3; i++) worker();
    };
    menu?.addEventListener('toggle', start);
    start();

    return () => {
      cancelled = true;
      root.removeEventListener('change', onChange);
      root.removeEventListener('click', onClick);
      menu?.removeEventListener('toggle', start);
    };
  }, [router]);
  return null;
}
