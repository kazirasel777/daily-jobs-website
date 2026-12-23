'use client';
// স্টাডি জোনের ক্লায়েন্ট অংশ: প্রশ্নভান্ডার আর লগইনের অবস্থা এনে study-engine চালু করে।
// Google লগইন: Google Identity Services → /api/auth/google → Laravel /auth/google → httpOnly কুকি।
import { useEffect, useRef } from 'react';
import { mountStudy, type PoolGroup, type PoolQuestion, type PoolSubject, type StudyUser } from './study-engine';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID?.trim() || '';

type GoogleId = {
  accounts: {
    id: {
      initialize: (o: { client_id: string; callback: (r: { credential?: string }) => void; ux_mode?: string; itp_support?: boolean }) => void;
      renderButton: (el: HTMLElement, o: Record<string, unknown>) => void;
    };
  };
};

let gsiPromise: Promise<GoogleId> | null = null;
function loadGoogle(): Promise<GoogleId> {
  const w = window as unknown as { google?: GoogleId };
  if (w.google?.accounts?.id) return Promise.resolve(w.google);
  gsiPromise ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => (w.google ? resolve(w.google) : reject(new Error('gsi')));
    s.onerror = () => {
      gsiPromise = null;
      reject(new Error('gsi'));
    };
    document.head.appendChild(s);
  });
  return gsiPromise;
}

export default function StudyZone({ initialHtml }: { initialHtml: string }) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let unmount: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      const [poolRes, meRes] = await Promise.all([
        fetch('/api/study/pool').then((r) => (r.ok ? r.json() : null)).catch(() => null),
        fetch('/api/auth/me', { cache: 'no-store' }).then((r) => r.json()).catch(() => ({ user: null, enabled: false })),
      ]);
      if (cancelled) return;
      if (!poolRes?.subjects) {
        root.innerHTML =
          '<div class="card flex flex-col items-center px-6 py-14 text-center"><h2 class="mt-4 font-serif text-lg font-bold text-ink">স্টাডি জোন লোড করা যায়নি</h2><p class="mt-2 max-w-md text-sm text-muted">কিছুক্ষণ পর পাতাটি আবার খুলুন।</p></div>';
        return;
      }
      const byId = new Map<number, PoolQuestion>();
      const subjects: PoolSubject[] = poolRes.subjects.map((s: PoolSubject) => ({ ...s, preview: [] }));
      const subjectBySlug = new Map(subjects.map((s) => [s.slug, s]));
      for (const raw of poolRes.questions as (PoolQuestion & { s: string })[]) {
        const s = subjectBySlug.get(raw.s);
        if (!s) continue;
        const q: PoolQuestion = { ...raw, tags: [s.slug], subject: s.name };
        byId.set(q.id, q);
        s.preview.push(q);
      }
      const groups: PoolGroup[] = (poolRes.groups as { key: string; title: string; papers: { slug: string; name: string; ids: number[] }[] }[])
        .map((g) => ({
          key: g.key,
          title: g.title,
          papers: g.papers
            .map((p) => ({ slug: p.slug, name: p.name, preview: p.ids.map((id) => byId.get(id)).filter(Boolean) as PoolQuestion[] }))
            .filter((p) => p.preview.length),
        }))
        .filter((g) => g.papers.length);

      const params = new URLSearchParams(window.location.search);
      // শুধু লোকালে (npm run dev) চাবি ছাড়া পরীক্ষার পর্দা দেখার জন্য: /study?preview-login=1
      // production build-এ এই শাখা থাকেই না।
      const previewUser: StudyUser | null =
        process.env.NODE_ENV === 'development' && params.get('preview-login') === '1' ? { id: 0, name: 'লোকাল পরীক্ষক' } : null;
      unmount = mountStudy({
        root,
        subjects: subjects.filter((s) => s.preview.length),
        groups,
        exams: poolRes.exams ?? [],
        user: (meRes?.user as StudyUser) ?? previewUser,
        loginEnabled: Boolean(GOOGLE_CLIENT_ID && meRes?.enabled),
        param: (name) => params.get(name),
        renderGoogleButton(el, onUser) {
          loadGoogle()
            .then((google) => {
              google.accounts.id.initialize({
                client_id: GOOGLE_CLIENT_ID,
                itp_support: true,
                callback: async ({ credential }) => {
                  if (!credential) return;
                  const r = await fetch('/api/auth/google', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ credential }),
                  });
                  const json = await r.json().catch(() => null);
                  if (r.ok && json?.user) onUser(json.user as StudyUser);
                  else el.insertAdjacentHTML('afterend', '<p class="sz-error">লগইন হয়নি। আবার চেষ্টা করুন।</p>');
                },
              });
              google.accounts.id.renderButton(el, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', locale: 'bn', width: 300 });
            })
            .catch(() => {
              el.innerHTML = '<p class="sz-error">Google লগইন খোলা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।</p>';
            });
        },
        async logout() {
          await fetch('/api/auth/logout', { method: 'POST' }).catch(() => null);
        },
        async loadTopicQuestionIds(ids) {
          const r = await fetch(`/api/study/topic-ids?ids=${ids.join(',')}`);
          const json = r.ok ? await r.json() : null;
          return (json?.data as number[]) ?? [];
        },
        async examApi(id, action, body) {
          try {
            const r = await fetch(`/api/exams/${id}/${action}`, {
              method: action === 'result' ? 'GET' : 'POST',
              headers: body ? { 'Content-Type': 'application/json' } : undefined,
              body: body ? JSON.stringify(body) : undefined,
              cache: 'no-store',
            });
            return { status: r.status, json: await r.json().catch(() => null) };
          } catch {
            return { status: 0, json: null };
          }
        },
      });
    })();

    return () => {
      cancelled = true;
      unmount?.();
    };
  }, []);

  return (
    <div
      id="page"
      ref={ref}
      className="home-wrap qb"
      data-zone="study"
      suppressHydrationWarning
      dangerouslySetInnerHTML={{ __html: initialHtml }}
    />
  );
}
