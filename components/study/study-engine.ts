/* eslint-disable @typescript-eslint/no-explicit-any */
// File: components/study/study-engine.ts
// স্টাডি জোন — design-wrap js/study.js-এর হুবহু পোর্ট (একই HTML, একই ক্লাস, একই আচরণ), আসল ডেটায়:
//   • প্রশ্ন আসে অ্যাডমিন API থেকে (/api/study/pool), বিষয়/অধ্যায়/টপিক অনুযায়ী
//   • লগইন শুধু Google দিয়ে (ডেমো লগইনের জায়গায়), ফলাফল লগইন-করা ব্যবহারকারীর নামে এই ব্রাউজারে থাকে
//   • লাইভ পরীক্ষা (অ্যাডমিনে নির্ধারিত) একই পরীক্ষার পর্দায়, সার্ভারের সময় ও জমা দেওয়ার ব্যবস্থায়
// ডিজাইন থেকে পার্থক্য শুধু লেখায়: "ডেমো" → Google লগইন, "নমুনা" → "অনুশীলন"।
import { track } from '@/lib/analytics';
import { toBnDigits as bn } from '@/lib/format';
import { HOME_ICON_HTML, qbIconHtml, studyIconHtml } from '@/lib/redesign-icons';

export interface PoolQuestion {
  id: number;
  question_text: string;
  options: Record<string, string>;
  correct_option?: string;
  explanation?: string | null;
  stimulus?: { title?: string | null; body?: string | null; image?: { url?: string; alt?: string } | null } | null;
  /** বিষয়ের slug ও নাম; অধ্যায়/টপিক লাগলে পরে যোগ হয় */
  tags: string[];
  subject: string;
  chapter?: string;
  topic?: string;
}

export interface PoolSubject {
  slug: string;
  name: string;
  question_count: number;
  topics: { id: number; name: string; slug: string; parent_id: number | null }[];
  preview: PoolQuestion[];
}

export interface PoolPaper {
  slug: string;
  name: string;
  preview: PoolQuestion[];
}

export interface PoolGroup {
  key: string;
  title: string;
  papers: PoolPaper[];
}

export interface LiveExam {
  id: number;
  name: string;
  starts_at: string;
  ends_at: string;
  duration_minutes: number;
  question_count: number;
  negative_marking: boolean;
  negative_mark_value: number | null;
  state: 'scheduled' | 'live' | 'finished' | 'result_published';
}

export interface StudyUser {
  id: number;
  name: string;
  email?: string | null;
}

export interface StudyDeps {
  root: HTMLElement;
  subjects: PoolSubject[];
  groups: PoolGroup[];
  exams: LiveExam[];
  /** null = লগইন করা নেই */
  user: StudyUser | null;
  /** Google লগইন চালু (চাবি বসানো) কিনা */
  loginEnabled: boolean;
  /** একটি এলিমেন্টে Google-এর বোতাম বসায়; লগইন হলে onUser ডাকে */
  renderGoogleButton: (el: HTMLElement, onUser: (u: StudyUser) => void) => void;
  logout: () => Promise<void>;
  /** অধ্যায়/টপিকের প্রশ্নের id আনে (topic id-গুলো) */
  loadTopicQuestionIds: (topicIds: number[]) => Promise<number[]>;
  /** লাইভ পরীক্ষার API (/api/exams/{id}/{action}) */
  examApi: (id: number, action: 'start' | 'submit' | 'result', body?: unknown) => Promise<{ status: number; json: any }>;
  param: (name: string) => string | null;
}

const keys: Record<string, string> = { a: 'ক', b: 'খ', c: 'গ', d: 'ঘ' };

function esc(s: unknown): string {
  return String(s === null || s === undefined ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function stripHtml(h: unknown) {
  return String(h || '').replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ');
}

const BN_MONTHS = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
const dhaka = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka', year: 'numeric', month: '2-digit', day: '2-digit' });
const day = (d: string | number) => dhaka.format(new Date(d));
function dateBn(v: string) {
  const p = day(v).split('-').map(Number);
  return `${bn(p[2])} ${BN_MONTHS[p[1] - 1]} ${bn(p[0])}`;
}
const count = (v: number) => bn(new Intl.NumberFormat('en-IN').format(v));

/** বাস্তব বিষয়ের slug → design-wrap-এর আইকন ও রং */
const SUBJECT_ICONS: [RegExp, [string, number]][] = [
  [/^bangla(-|$)/, ['অ', 148]],
  [/^english/, ['A', 211]],
  [/math/, ['math', 32]],
  [/^bangladesh/, ['bd', 155]],
  [/^international/, ['globe', 205]],
  [/science/, ['science', 269]],
  [/computer|ict/, ['pc', 184]],
  [/mental/, ['bulb', 36]],
  [/geography/, ['globe', 120]],
  [/ethics/, ['person', 300]],
];

export function mountStudy(deps: StudyDeps): () => void {
  const { root, subjects, groups } = deps;
  const $ = (selector: string) => root.querySelector(selector) as any;
  const icon = qbIconHtml;
  const sym = studyIconHtml;

  // ---------- question-bank.js থেকে: schedule() ও illustration() ----------
  function illustration(q: PoolQuestion) {
    const stim: any = q.stimulus || {};
    const src = stim.image?.url;
    const photo =
      typeof src === 'string' && /^(https?:\/\/|\/(?!\/))/.test(src)
        ? `<img loading="lazy" src="${esc(src)}" alt="${esc(stim.image?.alt || 'প্রশ্নের চিত্র')}">`
        : '';
    return stim.body || stim.title || photo
      ? `<div class="qb-stim"><strong>${esc(stim.title)}</strong>${photo}${esc(stripHtml(stim.body))}</div>`
      : '';
  }

  const today = day(Date.now());
  const startOfToday = Date.parse(today + 'T00:00:00Z');
  const weekStart = startOfToday - ((new Date(startOfToday).getUTCDay() + 1) % 7) * 86400000;
  function schedule() {
    const panel = $('#qb-exams');
    if (!panel) return;
    const exams = deps.exams
      .filter((e) => ['live', 'scheduled'].includes(e.state))
      .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at));
    panel.innerHTML = `<h2>${HOME_ICON_HTML.calendar}পরীক্ষার সূচি</h2>
      <div class="qb-period"><button>এই সপ্তাহ</button><button>এই মাস</button></div>
      <div class="qb-dates" aria-live="polite"></div>`;
    const buttons = panel.querySelectorAll('button');
    function show(month: number) {
      buttons.forEach((b: Element, i: number) => b.setAttribute('aria-pressed', String(i === month)));
      const events = exams.filter((e) => {
        const date = day(e.starts_at);
        return month ? date.slice(0, 7) === today.slice(0, 7) : Date.parse(date) >= weekStart && Date.parse(date) < weekStart + 7 * 86400000;
      });
      panel.querySelector('.qb-dates').innerHTML =
        events
          .map((e) => {
            const [num, mon] = dateBn(e.starts_at).split(' ');
            const time = new Date(e.starts_at).toLocaleTimeString('bn-BD', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', hour12: true });
            // চলমান পরীক্ষায় ক্লিক করলে অংশ নেওয়া যায় (দেখতে একই সারি)
            const live = e.state === 'live' ? ` data-live-exam="${e.id}" role="button" tabindex="0" style="cursor:pointer"` : '';
            return `<div${live}><time datetime="${esc(e.starts_at)}"><b>${num}</b>${mon}</time><div>
          <h3>${esc(e.name)}</h3><p>${e.state === 'live' ? 'চলছে' : time} · ${count(e.duration_minutes)} মিনিট</p>
          </div></div>`;
          })
          .join('') || '<p class="qb-message">কোনো পরীক্ষা নির্ধারিত নেই।</p>';
    }
    buttons.forEach((b: HTMLButtonElement, i: number) => (b.onclick = () => show(i)));
    show(0);
  }

  // ---------- study.js ----------
  const art = `<svg class="sz-art" viewBox="0 0 238 96" aria-hidden="true" fill="none" stroke-linejoin="round" stroke-linecap="round">
    <path d="M18 80Q9 48 54 46C99 44 99 4 160 22Q216 33 218 80" fill="#e3efe4"/>
    <path d="M8 80H230M44 86H178M187 86h13" stroke="#a4c7ae"/>
    <g transform="translate(66 14) rotate(-9 39 36)" stroke="#398064" stroke-width="1.6">
      <rect width="71" height="65" rx="5" fill="#a2ceaf"/><rect x="5" y="5" width="61" height="60" rx="3" fill="#fffef6"/>
      <rect x="22" y="-3" width="27" height="11" rx="4" fill="#539779"/>
      <path d="M15 18h8v8h-8zM15 34h8v8h-8zM15 50h8v8h-8z" fill="#e3f4e5"/>
      <path d="M17 21l3 3 7-8m-10 21 3 3 7-8" stroke-width="2.2"/>
      <path d="M32 22h21M32 38h21M32 54h14" stroke="#96bfa3" stroke-width="3"/>
    </g>
    <g transform="translate(137 6) rotate(31)" stroke="#976f35" stroke-width="1.3">
      <rect width="10" height="54" rx="3" fill="#ffda8a"/><path d="M0 9h10M5 10v42M0 53h10L5 64Z" fill="#fff5dc"/><path d="M4 62h2L5 65Z" fill="#625338"/>
    </g>
    <g stroke="#226951" stroke-width="2"><path d="M167 26v10m-6-10h12m12 12 5-5" stroke-width="4"/>
      <circle cx="167" cy="57" r="23" fill="#90c4a6"/><circle cx="167" cy="57" r="19" fill="#fffef5"/>
      <path d="M167 42v2m0 26v2m-15-15h2m26 0h2M167 47v10l8 4"/>
      <circle cx="167" cy="57" r="2" fill="#28654d"/></g>
    <path d="M45 25v11m-5-6h10M203 44v8m-4-4h8" stroke="#73ae88" stroke-width="2"/><circle cx="191" cy="17" r="3" fill="#e8ad48"/>
  </svg>`;
  const subjectIcon = (slug: string): [string, number] => SUBJECT_ICONS.find(([re]) => re.test(slug))?.[1] ?? ['grid', 153];
  const modes = [
    ['custom', 'নিজের মতো', 'settings', 'বিষয় ও অধ্যায় বাছুন'],
    ['paper', 'বিগত প্রশ্নপত্র', 'layers', 'পরীক্ষা ও সাল বাছুন'],
    ['model', 'মডেল টেস্ট', 'model', 'তৈরি প্রশ্নসেট বাছুন'],
  ];
  /** [নাম, বিভাগ, প্রশ্ন, মিনিট, ভুলে কাটা, প্রশ্নপত্র না থাকলে কোন বিষয়ের প্রশ্ন] */
  const models: [string, string, number, number, number, RegExp][] = [
    ['বিসিএস প্রিলিমিনারি', 'bcs', 20, 15, 0.5, /.*/],
    ['প্রাথমিক শিক্ষক নিয়োগ', 'primary', 10, 10, 0.25, /bangla|english|math|science/],
    ['ব্যাংক নিয়োগ', 'bank', 10, 8, 0.25, /bangla|english|math|computer/],
  ];
  const all = subjects.flatMap((s) => s.preview);
  const first = subjects.find((s) => s.slug === deps.param('subject'));
  const defaults = () => ({
    mode: 'custom', slugs: [] as string[], chapter: '', topic: '', group: 0, paper: 0, model: 0,
    chosen: null as PoolQuestion[] | null, split: null as Record<string, number> | null,
    amount: 10, preferred: 10, minutes: 10 as number | null, minus: 0, shuffle: true,
  });
  let cfg: any = defaults();
  let user = deps.user;
  let loggedIn = !!user;
  let session: any, timer: any, draft: Set<number>, quickTest: any, lastAttempt: any;
  /** লগইনের পরে কী চালু হবে */
  let afterLogin: (() => void) | null = null;
  const savedModes = new Map();
  if (first) cfg.slugs = [first.slug];
  const group = () => groups[cfg.group];
  const paper = () => group()?.papers[cfg.paper];
  const selected = () => subjects.filter((s) => cfg.slugs.includes(s.slug));
  const modelPool = (i: number) => {
    const m = models[i];
    const g = groups.find((x) => x.key === m[1]);
    if (g?.papers[0]?.preview.length) return g.papers[0].preview;
    return all.filter((q) => m[5].test(q.tags[0]));
  };
  const source = (): PoolQuestion[] => {
    if (cfg.mode === 'paper') return paper()?.preview ?? [];
    if (cfg.mode === 'model') return modelPool(cfg.model);
    return all.filter(
      (q) => (!cfg.slugs.length || cfg.slugs.includes(q.tags[0])) && (!cfg.chapter || q.chapter === cfg.chapter) && (!cfg.topic || q.topic === cfg.topic),
    );
  };
  const pool = () => cfg.chosen || source();
  const size = () => Math.min(cfg.amount, pool().length);
  const challenge = { name: '৫ মিনিটের চ্যালেঞ্জ', questions: all, amount: Math.min(5, all.length), minutes: 5 };
  const pick = (re: RegExp, amount: number) => {
    const questions = all.filter((q) => re.test(q.tags[0]));
    return { questions, amount: Math.min(amount, questions.length) };
  };
  const quickSets = [
    { name: 'সাধারণ জ্ঞান', glyph: 'globe', hue: 34, ...pick(/^(bangladesh|international|general-science|geography)/, 4), minutes: 4 },
    { name: 'বাংলা ও ইংরেজি', glyph: 'book', hue: 207, ...pick(/^(bangla|english)/, 8), minutes: 8 },
    { name: 'গণিত অনুশীলন', glyph: 'math', hue: 153, ...pick(/math/, 5), minutes: 0 },
  ].filter((t) => t.amount > 0);
  const title = () =>
    cfg.mode === 'paper'
      ? paper()?.name ?? ''
      : cfg.mode === 'model'
        ? models[cfg.model][0]
        : cfg.topic || cfg.chapter || selected().map((s) => s.name).join(', ') || 'সব বিষয়';
  const duration = (minutes: number) => (minutes === 0 ? 'সীমাহীন' : bn(minutes) + ' মিনিট');
  const elapsedText = (seconds: number) =>
    seconds < 60 ? bn(seconds) + ' সেকেন্ড' : bn(Math.floor(seconds / 60)) + ' মিনিট ' + bn(seconds % 60) + ' সেকেন্ড';
  function pace(amount: number, minutes: number) {
    if (!minutes) return 'সময়ের কোনো সীমা নেই';
    const seconds = Math.round((minutes * 60) / amount);
    const value = seconds % 60 === 0 ? bn(seconds / 60) + ' মিনিট' : elapsedText(seconds);
    return 'প্রতি প্রশ্নে গড়ে ' + value;
  }
  const valid = () => size() > 0 && cfg.amount <= pool().length && cfg.minutes !== null;
  const configError = () =>
    valid()
      ? ''
      : !pool().length
        ? 'এই বাছাইয়ে এখনো কোনো প্রশ্ন নেই।'
        : !cfg.amount || cfg.amount > pool().length
          ? 'প্রশ্নসংখ্যা ১ থেকে ' + bn(pool().length) + ' পর্যন্ত দিন।'
          : 'সময় ১ থেকে ৯৯৯ মিনিট দিন অথবা সীমাহীন বাছুন।';
  const options = (list: [any, string][], value: any) =>
    list.map(([v, text]) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(text)}</option>`).join('');
  const menu = (key: string, label: string, list: [any, string][], value: any) =>
    `<label>${label}<select data-menu="${key}">${options(list, value)}</select></label>`;
  const choice = (key: string, v: any, label: string, active: boolean) => `<button data-${key}="${v}" aria-pressed="${active}">${label}</button>`;
  const dialog = () => $('#sz-dialog') as HTMLDialogElement;
  function pop(label: string, html: string) {
    dialog().innerHTML = `<div class="sz-line"><h2 id="sz-modal-title">${label}</h2>
      <button data-do="close" aria-label="বন্ধ করুন">${icon('close')}</button></div>${html}`;
    if (!dialog().open) dialog().showModal();
  }
  function page(html: string) {
    root.innerHTML = html + '<dialog id="sz-dialog" aria-labelledby="sz-modal-title"></dialog>';
  }

  // সংরক্ষিত প্রশ্নসেট: এই ব্রাউজারে (design-wrap-এর মতো)
  const storageKey = 'dailyjobs.study.sets.v1';
  const questionsById = new Map(all.map((q) => [q.id, q]));
  let saved: any[] = [];
  let category = 0;
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) || '[]');
    saved = data.filter(
      (s: any) =>
        typeof s?.name === 'string' && Array.isArray(s.ids) && s.ids.length && s.ids.every((id: number) => questionsById.has(id)) &&
        Number.isInteger(s.minutes) && s.minutes >= 0 && s.minutes <= 999 && [0, 0.25, 0.5, 1].includes(s.minus),
    );
  } catch {
    /* ব্রাউজার স্টোরেজ বন্ধ থাকতে পারে */
  }
  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(saved));
      return true;
    } catch {
      return false;
    }
  }
  // ফলাফল: লগইন-করা ব্যবহারকারীর নামে এই ব্রাউজারে (সার্ভারে রাখার API এলে সেখানে যাবে)
  const attemptsKey = () => `dailyjobs.study.attempts.v1.${user?.id ?? 'guest'}`;
  let attempts: any[] = [];
  function saveProgress() {
    try {
      if (loggedIn) localStorage.setItem(attemptsKey(), JSON.stringify(attempts));
    } catch {
      /* স্টোরেজ না থাকলে শুধু এই পাতায় থাকে */
    }
  }
  function retrySet(record: any) {
    if (!record) return null;
    const questions = record.ids.map((id: number) => questionsById.get(id)).filter((q: any, i: number) => q && q.correct_option !== record.answers[i]);
    return questions.length ? { name: 'ভুল ও বাদ দেওয়া প্রশ্ন', glyph: 'reset', hue: 35, questions, amount: questions.length, minutes: 0 } : null;
  }
  function loadAttempts() {
    attempts = [];
    lastAttempt = null;
    if (!loggedIn) return;
    try {
      const recent = JSON.parse(localStorage.getItem(attemptsKey()) || '[]');
      if (Array.isArray(recent)) {
        attempts = recent
          .filter(
            (r: any) =>
              typeof r?.name === 'string' && Array.isArray(r.ids) && r.ids.length && r.ids.every((id: number) => questionsById.has(id)) &&
              Array.isArray(r.answers) && r.answers.every((a: any) => a === null || Object.hasOwn(keys, a)) &&
              Number.isFinite(r.result) && Number.isFinite(r.at) && Number.isFinite(r.elapsed) && [0, 0.25, 0.5, 1].includes(r.minus),
          )
          .slice(0, 5);
        lastAttempt = retrySet(attempts[0]);
      }
    } catch {
      /* নষ্ট ডেটা উপেক্ষা */
    }
  }
  loadAttempts();
  const attemptTime = (at: number) =>
    new Date(at).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

  const signInButton = () => `<button class="sz-enter" data-do="signIn">${icon('lock')}Google দিয়ে লগইন</button>`;
  function preparation() {
    const last = attempts[0];
    const head = `<div class="sz-line"><h2>${sym('person')}আমার প্রস্তুতি</h2>
      ${loggedIn ? '<button class="sz-link" data-do="signOut">লগআউট</button>' : ''}</div>`;
    if (!last)
      return `<section class="home-panel sz-prep">${head}
      ${
        loggedIn
          ? `<p>${esc(user?.name || '')}, লগইন হয়েছে। প্রথম পরীক্ষা শেষে এখানে ফলাফল দেখবেন।</p>`
          : `<p>আগের ফলাফল দেখুন আর ভুল প্রশ্নগুলো আবার অনুশীলন করুন।</p>
         ${signInButton()}`
      }
      </section>`;
    const right = last.ids.length - (lastAttempt?.amount || 0);
    return `<section class="home-panel sz-prep">${head}
      <div class="sz-last"><div class="sz-ring" style="--done:${(100 * right) / last.ids.length}%">
        <b>${bn(Math.round((100 * right) / last.ids.length))}%</b></div>
        <div><small>সর্বশেষ পরীক্ষা</small><h3>${esc(last.name)}</h3>
        <p>${bn(last.ids.length)}টির মধ্যে ${bn(right)}টি সঠিক</p></div></div>
      <button class="sz-link sz-history-link" data-do="history">${sym('clock')}ফলাফল দেখুন (${bn(attempts.length)}) ${icon('arrow')}</button>
      </section>`;
  }
  function historyList() {
    pop(
      'সাম্প্রতিক ফলাফল',
      `<p>এই ব্রাউজারে আপনার সর্বশেষ পাঁচটি পরীক্ষার ফল থাকে।</p>
      <div class="sz-history">${attempts
        .map(
          (r, i) => `<button data-review="${i}">
        <span><b>${esc(r.name)}</b><small>${esc(attemptTime(r.at))}</small></span>
        <strong>${bn(r.result)} / ${bn(r.ids.length)}</strong>${icon('arrow')}</button>`,
        )
        .join('')}</div>`,
    );
  }
  function shelf() {
    return `<section id="sz-saved" class="sz-shelf home-panel"><h2>${sym('bookmark')}আমার প্রশ্নসেট <small>${bn(saved.length)}</small></h2>
      ${
        saved.length
          ? saved
              .map(
                (s, i) => `<div class="sz-saved">
        <button data-saved="${i}"><b>${esc(s.name)}</b><small>${bn(s.ids.length)}টি প্রশ্ন · ${duration(s.minutes)}</small></button>
        <button data-remove="${i}" aria-label="${esc(s.name)} মুছুন">${icon('close')}</button></div>`,
              )
              .join('')
          : '<p>নিজের প্রশ্নসেট সংরক্ষণ করলে এখান থেকে আবার পরীক্ষা দিতে পারবেন।</p>'
      }
      <button class="sz-link" data-do="selectQuestions">${sym('plus')}প্রশ্ন বেছে সেট বানান</button>
    </section>`;
  }
  function saveSet() {
    if (!valid()) return;
    pop(
      'প্রশ্নসেট সংরক্ষণ',
      `<form id="sz-save">
      <label>সেটের নাম<input class="sz-search" required maxlength="60" value="${esc(title().slice(0, 60))}"></label>
      <p>${bn(size())}টি প্রশ্ন · ${duration(cfg.minutes)} · এই ব্রাউজারে থাকবে</p>
      <button class="sz-primary">${sym('bookmark')}সংরক্ষণ করুন</button></form>`,
    );
    const form = $('#sz-save'),
      input = form.querySelector('input');
    input.select();
    form.onsubmit = (e: Event) => {
      e.preventDefault();
      const name = input.value.trim();
      if (!name) {
        input.value = '';
        input.reportValidity();
        return;
      }
      const questions = buildSet();
      saved.unshift({ name, ids: questions.map((q: PoolQuestion) => q.id), minutes: cfg.minutes, minus: cfg.minus });
      const ok = persist();
      cfg.chosen = questions;
      cfg.split = null;
      fields();
      if ($('#sz-saved')) $('#sz-saved').outerHTML = shelf();
      dialog().innerHTML = `<h2 id="sz-modal-title">প্রশ্নসেট তৈরি হয়েছে</h2>
        <p>${ok ? 'স্টাডি জোনে “আমার প্রশ্নসেট” থেকে আবার খুলতে পারবেন।' : 'ব্রাউজার সংরক্ষণ করতে দেয়নি। পাতা রিফ্রেশ করলে সেটটি চলে যাবে।'}</p>
        <div class="sz-line"><button class="sz-link" data-do="savedSets">আমার সেট দেখুন</button>
        <button class="sz-primary" data-saved="0">পরীক্ষা দিন ${icon('arrow')}</button></div>`;
    };
  }
  function libraryRows() {
    const box = $('#sz-library');
    if (!box) return;
    if (!groups.length) {
      box.innerHTML = '';
      return;
    }
    const rows = groups[category].papers;
    box.innerHTML = `<div class="sz-line"><h2 class="sz-heading">বিগত প্রশ্নপত্র</h2>
        <select aria-label="পরীক্ষার বিভাগ" id="sz-category">${options(groups.map((g, i) => [i, g.title]), category)}</select></div>
      <div class="home-panel sz-exam-list">${rows
        .map(
          (p, i) => `
        <button data-configure="${i}"><span class="sz-glyph" style="--hue:154">${icon(groups[category].key)}</span>
        <span><b>${esc(p.name)}</b><small>${bn(p.preview.length)}টি প্রশ্ন</small></span>
        ${icon('arrow')}</button>`,
        )
        .join('')}</div>`;
  }

  function intro() {
    const test = lastAttempt || challenge;
    return `<div class="home-intro sz-intro">
      <div><h1>স্টাডি জোন</h1>
        <p class="sub">নিজের মতো পরীক্ষা সাজিয়ে প্রস্তুতি যাচাই করুন</p>
      </div>
      <button class="sz-feature" data-quick="${lastAttempt ? 'retry' : 'challenge'}">
        ${art}
        <span><b>${lastAttempt ? 'আবার চেষ্টা করুন' : test.name}</b>
          <small>${lastAttempt ? 'ভুল ও বাদ দেওয়া ' + bn(test.amount) + 'টি প্রশ্ন' : bn(test.amount) + 'টি মিশ্র প্রশ্ন · ' + duration(test.minutes)}</small>
        </span>
        <i>${lastAttempt ? sym('reset') : icon('arrow')}</i>
      </button>
    </div>`;
  }
  function dashboard() {
    clearInterval(timer);
    quickTest = session = null;
    page(`${intro()}
      <div class="qb-layout sz-home sz-layout">
        <div class="sz-main">
          <section class="home-panel sz-builder">
          <div class="sz-tabs" role="group" aria-label="পরীক্ষার ধরন">${modes
            .map(([k, label, i, hint]) => choice('mode', k, `<span class="sz-symbol">${sym(i)}</span><span>${label}<small>${hint}</small></span>`, k === cfg.mode))
            .join('')}</div>
          <div id="sz-fields"></div>
          <div class="sz-dock"><div aria-live="polite" id="sz-mobile"></div>
            <button class="sz-primary" data-do="start">${icon(loggedIn ? 'arrow' : 'lock')}${loggedIn ? 'পরীক্ষা দিন' : 'লগইন করে শুরু'}</button></div>
        </section>
          <section><div class="sz-line sz-fast"><h2 class="sz-heading">দ্রুত পরীক্ষা</h2>
            ${lastAttempt ? `<button class="sz-link" data-quick="challenge">${sym('flash')}${challenge.name}</button>` : ''}
          </div>
          <div class="sz-tiles">${quickSets
            .map(
              (t, i) => `<button class="home-panel" data-quick="${i}" style="--hue:${t.hue}">
            <span class="sz-glyph">${sym(t.glyph)}</span><b>${t.name}</b>
            <small>${bn(t.amount)}টি প্রশ্ন · ${duration(t.minutes)}</small>${icon('arrow')}</button>`,
            )
            .join('')}</div>
          <section id="sz-library"></section>
        </section>
        </div>
        <aside class="qb-side">
          <section class="home-panel sz-ticket" aria-label="পরীক্ষার সারাংশ">
          <h2>${sym('target')}আপনার পরীক্ষা <small>অনুশীলন</small></h2>
          <div id="sz-summary" aria-live="polite"></div>
          <div class="sz-go"><button class="sz-primary" data-do="start">${loggedIn ? 'পরীক্ষা শুরু করুন' : 'লগইন করে পরীক্ষা দিন'} ${icon('arrow')}</button></div>
        </section>
          ${preparation()}
          ${shelf()}
          <section id="qb-exams" class="home-panel"></section>
        </aside>
      </div>`);
    fields();
    libraryRows();
    schedule();
  }
  function openBuilder(mode: string, index: number) {
    savedModes.set(cfg.mode, cfg);
    cfg = { ...defaults(), mode };
    if (mode === 'model') chooseModel(index);
    if (mode === 'paper') {
      cfg.group = category;
      cfg.paper = index;
      cfg.amount = source().length;
      cfg.shuffle = false;
    }
    if (!$('.sz-builder')) return dashboard();
    fields();
    $('.sz-builder').scrollIntoView({ block: 'start' });
  }
  function subjectTiles(slugs: string[]) {
    return [{ slug: 'all', name: 'সব বিষয়' } as any, ...subjects]
      .map((s) => {
        const [glyph, hue] = s.slug === 'all' ? ['grid', 153] : subjectIcon(s.slug);
        const on = s.slug === 'all' ? !slugs.length : slugs.includes(s.slug);
        return choice(
          'subject',
          s.slug,
          `<span class="sz-glyph" style="--hue:${hue}">${glyph.length === 1 ? glyph : sym(glyph)}</span>
        <span>${esc(s.name)}<small>${bn(s.preview?.length ?? all.length)}টি প্রশ্ন</small></span><i>${icon('check')}</i>`,
          on,
        );
      })
      .join('');
  }
  function sources() {
    if (cfg.mode === 'paper') {
      if (!groups.length) return '<p class="qb-message">এখনো কোনো প্রশ্নপত্র প্রকাশিত হয়নি।</p>';
      return `<div class="sz-selects sz-paper-pick">
      ${menu('group', 'পরীক্ষার বিভাগ', groups.map((g, i) => [i, g.title]), cfg.group)}
      ${menu('paper', 'প্রশ্নপত্র', group().papers.map((p, i) => [i, p.name]), cfg.paper)}</div>`;
    }
    if (cfg.mode === 'model')
      return `<div class="sz-models">${models
        .map(([name, key, n, m], i) => choice('model', i, `${icon(key)}<span>${name}<small>${bn(n)} প্রশ্ন · ${bn(m)} মিনিট</small></span>`, cfg.model === i))
        .join('')}</div>`;
    const tiles = subjectTiles(cfg.slugs);
    let filters = '';
    if (cfg.slugs.length === 1) {
      const s = selected()[0];
      const chapters = s.topics.filter((t) => !t.parent_id);
      const chapter = chapters.find((t) => t.name === cfg.chapter);
      const topics = chapter ? s.topics.filter((t) => t.parent_id === chapter.id) : s.topics.filter((t) => t.parent_id);
      filters = `<div class="sz-selects">${menu('chapter', 'অধ্যায়', [['', 'সব অধ্যায়'], ...chapters.map((t) => [t.name, t.name] as [string, string])], cfg.chapter)}
        ${menu('topic', 'টপিক', [['', 'সব টপিক'], ...topics.map((t) => [t.name, t.name] as [string, string])], cfg.topic)}</div>`;
    }
    return `<div class="sz-subjects">${tiles}</div>${filters}`;
  }
  function distribution() {
    if (cfg.mode !== 'custom' || cfg.chosen || cfg.slugs.length < 2) return '';
    return `<div class="sz-allocation">
      <label class="qb-switch"><input id="sz-split" type="checkbox" role="switch" ${cfg.split ? 'checked' : ''}>প্রতি বিষয়ের প্রশ্নসংখ্যা আলাদা করে দিন</label>
      ${
        cfg.split
          ? selected()
              .map(
                (s) => `<div class="sz-line"><span>${esc(s.name)}</span>
        <div class="sz-step">
          <button data-adjust="${s.slug}" data-delta="-1" aria-label="${esc(s.name)} থেকে কমান" ${cfg.split[s.slug] <= 1 ? 'disabled' : ''}>−</button>
          <b>${bn(cfg.split[s.slug])} / ${bn(s.preview.length)}</b>
          <button data-adjust="${s.slug}" data-delta="1" aria-label="${esc(s.name)} থেকে বাড়ান" ${cfg.split[s.slug] >= s.preview.length ? 'disabled' : ''}>+</button>
        </div></div>`,
              )
              .join('')
          : ''
      }</div>`;
  }
  // প্রতিটি বাছাই করা বিষয় থেকে পালাক্রমে একটি করে
  function allocate(list: PoolSubject[], amount: number) {
    const limits: Record<string, number> = Object.fromEntries(list.map((s) => [s.slug, 0]));
    for (let pass = 0; amount > 0; pass++) {
      const available = list.filter((s) => s.preview.length > pass);
      if (!available.length) break;
      for (const s of available) {
        limits[s.slug]++;
        if (--amount === 0) break;
      }
    }
    return limits;
  }
  function numberRow(key: string, label: string, values: number[], unit: string) {
    const max = key === 'amount' ? pool().length : 999;
    const presets = values.filter((v) => v <= max);
    const custom = !presets.includes(cfg[key]);
    return `<div class="sz-row"><h3>${label}</h3><div class="sz-picks" role="group" aria-label="${label}">
      <div class="sz-spin">
        <button data-step="${key}" data-by="-1" aria-label="${label} কমান" ${cfg[key] <= 1 ? 'disabled' : ''}>−</button>
        <label class="sz-custom ${custom ? 'is-set' : ''}"><input inputmode="numeric" maxlength="3" aria-label="${label} নিজে লিখুন" data-number="${key}" placeholder="${cfg[key] === 0 ? '∞' : '–'}" value="${bn(cfg[key] || '')}"><span>${unit}</span></label>
        <button data-step="${key}" data-by="1" aria-label="${label} বাড়ান" ${cfg[key] >= max ? 'disabled' : ''}>+</button>
      </div>
      ${presets.map((v) => choice(key, v, v === 0 ? 'সীমাহীন' : key === 'amount' && v === max ? 'সব (' + bn(v) + ')' : bn(v), cfg[key] === v)).join('')}
    </div></div>`;
  }
  function fields() {
    const advanced = $('.sz-extra')?.open;
    const focused = document.activeElement as HTMLElement | null;
    const controls = '#sz-fields button, #sz-fields input, #sz-fields select';
    const focusKey = focused?.matches(controls) ? JSON.stringify(focused.dataset) : null;
    root.querySelectorAll('[data-mode]').forEach((b) => b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.mode === cfg.mode)));
    const n = source().length;
    const values = [...[5, 10, 15].filter((v) => v < n), n].filter((v) => v > 0);
    $('#sz-fields').innerHTML = `<div class="sz-line"><h2>${({ custom: 'বিষয় বাছুন', paper: 'প্রশ্নপত্র বাছুন', model: 'মডেল টেস্ট বাছুন' } as any)[cfg.mode]}
      ${cfg.mode === 'custom' ? '<small>এক বা একাধিক</small>' : ''}</h2>
      <button class="sz-link" data-do="reset">${sym('reset')}রিসেট</button></div>
      ${sources()}
      <div class="sz-line sz-available"><p aria-live="polite">${cfg.chosen ? bn(cfg.chosen.length) + 'টি প্রশ্ন বাছাই করেছেন' : cfg.loading ? 'প্রশ্ন আনা হচ্ছে…' : bn(n) + 'টি প্রশ্ন আছে'}</p>
        <div class="sz-tools"><button class="sz-link" data-do="pick">${icon('practice')}${cfg.chosen ? 'বাছাই বদলান' : 'নিজে প্রশ্ন বাছুন'}</button>
        <button class="sz-link" data-do="save">${sym('bookmark')}সেট সংরক্ষণ</button></div></div>
      <div class="sz-rules">
      ${cfg.chosen || cfg.split ? '' : numberRow('amount', 'প্রশ্নসংখ্যা', values, 'টি')}
      ${distribution()}
      ${numberRow('minutes', 'সময়', [5, 10, 15, 30, 0], 'মিনিট')}
      </div>
      <details class="sz-extra" ${advanced ? 'open' : ''}><summary>${sym('settings')}নম্বর ও প্রশ্নের ক্রম ${icon('down')}</summary>
        <p>প্রতি সঠিক উত্তরে ১ নম্বর। উত্তর না দিলে নম্বর কাটবে না।</p>
        <div class="sz-row"><h3>ভুলে কাটা যাবে</h3><div class="sz-picks">${[0, 0.25, 0.5, 1]
          .map((v) => choice('minus', v, v ? bn(v) : 'কাটবে না', v === cfg.minus))
          .join('')}</div></div>
        <label class="qb-switch"><input type="checkbox" role="switch" id="sz-shuffle" ${cfg.shuffle ? 'checked' : ''}>প্রশ্ন এলোমেলো করুন</label>
      </details>`;
    summary();
    if (focusKey) {
      const target = Array.from(root.querySelectorAll(controls)).find(
        (el) => el.id === focused!.id && JSON.stringify((el as HTMLElement).dataset) === focusKey,
      ) as HTMLElement | undefined;
      target?.focus({ preventScroll: true });
    }
  }
  function summary() {
    const error = configError();
    $('#sz-summary').innerHTML = `<p>${esc(title())}</p>
      <div class="sz-stats"><span><b>${bn(cfg.amount) || '–'}</b>প্রশ্ন</span>
        <span><b>${cfg.minutes === 0 ? '∞' : bn(cfg.minutes) || '–'}</b>${cfg.minutes === 0 ? 'সীমাহীন' : 'মিনিট'}</span>
        <span><b>${bn(cfg.amount) || '–'}</b>পূর্ণমান</span></div>
      ${!error ? `<p class="sz-pace">${sym('clock')}${pace(cfg.amount, cfg.minutes)}</p>` : ''}
      <p class="sz-scoring">${cfg.minus ? 'প্রতি ভুলে −' + bn(cfg.minus) + ' নম্বর' : 'ভুল উত্তরে নম্বর কাটবে না'}</p>
      ${error ? `<p class="sz-error">${error}</p>` : ''}`;
    $('#sz-mobile').innerHTML = error
      ? `<p class="sz-error">${error}</p>`
      : `<b>${bn(cfg.amount)}টি প্রশ্ন · ${duration(cfg.minutes)}</b><small>অনুশীলন · ${cfg.minus ? 'ভুলে −' + bn(cfg.minus) : 'নম্বর কাটা নেই'}</small>`;
    root.querySelectorAll('[data-do="start"],[data-do="save"]').forEach((b) => ((b as HTMLButtonElement).disabled = !!error));
  }
  function picker() {
    draft = new Set((cfg.chosen || []).map((q: PoolQuestion) => q.id));
    pop(
      'প্রশ্ন বাছাই করুন',
      `
      <input type="search" class="sz-search" placeholder="বিষয়, অধ্যায় বা প্রশ্ন খুঁজুন" aria-label="প্রশ্ন খুঁজুন">
      <div class="sz-line sz-pickbar">
        <label><input type="checkbox" id="sz-pick-all"> <span></span></label>
        <label><input type="checkbox" id="sz-picked-only"> শুধু বাছাই করা</label>
      </div>
      <div class="sz-list">${source()
        .map(
          (q) => `<label><input type="checkbox" value="${q.id}" ${draft.has(q.id) ? 'checked' : ''}>
      <span><small>${esc([q.subject, q.chapter, q.topic].filter(Boolean).join(' · '))}</small>${esc(q.question_text)}${illustration(q)}</span></label>`,
        )
        .join('')}</div>
      <div class="sz-line"><button class="sz-link" data-do="unpick">বাছাই সরান</button><button class="sz-primary" data-do="apply"></button></div>`,
    );
    updatePicker();
  }
  function updatePicker() {
    const term = $('.sz-search').value.trim().normalize().toLowerCase();
    const pickedOnly = $('#sz-picked-only').checked;
    const toggle = $('#sz-pick-all');
    let visible = 0,
      checked = 0;
    root.querySelectorAll('.sz-list label').forEach((row: any) => {
      const sel = row.querySelector('input').checked;
      row.hidden = (pickedOnly && !sel) || !row.textContent.normalize().toLowerCase().includes(term);
      if (!row.hidden) {
        visible++;
        if (sel) checked++;
      }
    });
    toggle.disabled = !visible;
    toggle.checked = !!visible && visible === checked;
    toggle.indeterminate = checked > 0 && checked < visible;
    toggle.nextElementSibling.textContent = (toggle.checked ? 'বাছাই সরান' : 'সব বাছুন') + ' (' + bn(visible) + ')';
    const apply = $('[data-do="apply"]');
    apply.disabled = !draft.size;
    apply.textContent = bn(draft.size) + 'টি প্রশ্ন নিন';
  }
  function resetPool() {
    cfg.chosen = null;
    cfg.split = null;
    cfg.amount = cfg.mode === 'paper' ? source().length : Math.min(cfg.preferred, source().length);
    fields();
  }
  /** অধ্যায়/টপিক বাছলে সেই প্রশ্নগুলো চিহ্নিত করা (API থেকে একবার, তারপর মনে থাকে) */
  const tagged = new Set<string>();
  async function tagTopic(name: string, level: 'chapter' | 'topic') {
    const s = selected()[0];
    if (!s || !name) return;
    const key = `${s.slug}:${level}:${name}`;
    if (tagged.has(key)) return;
    const t = s.topics.find((x) => x.name === name && (level === 'chapter' ? !x.parent_id : x.parent_id));
    if (!t) return;
    const ids = level === 'chapter' ? [t.id, ...s.topics.filter((c) => c.parent_id === t.id).map((c) => c.id)] : [t.id];
    cfg.loading = true;
    fields();
    try {
      const found = new Set(await deps.loadTopicQuestionIds(ids));
      const chapterName = level === 'chapter' ? name : s.topics.find((x) => x.id === t.parent_id)?.name;
      for (const q of s.preview) {
        if (!found.has(q.id)) continue;
        if (chapterName) q.chapter = chapterName;
        if (level === 'topic') q.topic = name;
      }
      tagged.add(key);
      if (level === 'topic' && chapterName) tagged.add(`${s.slug}:chapter:${chapterName}:partial`);
    } finally {
      cfg.loading = false;
    }
  }
  function chooseModel(i: number) {
    const [, , amount, minutes, minus] = models[i];
    const n = Math.min(amount, modelPool(i).length);
    Object.assign(cfg, { model: i, amount: n, preferred: n, minutes, minus, chosen: null, shuffle: false });
  }

  // ---------- লগইন (শুধু Google) ----------
  function loginBox(note: string) {
    if (!deps.loginEnabled) {
      return `<p class="sz-demo-note">Google লগইন এখনো চালু হয়নি। সাইটের চাবি বসানো হলেই এখানে বোতাম আসবে।</p>`;
    }
    return `<p class="sz-demo-note">${note}</p><div id="sz-google" style="display:flex;justify-content:center;min-height:44px"></div>`;
  }
  function mountGoogle(next: () => void) {
    afterLogin = next;
    const el = $('#sz-google');
    if (!el) return;
    deps.renderGoogleButton(el, (u) => {
      user = u;
      loggedIn = true;
      loadAttempts();
      const run = afterLogin;
      afterLogin = null;
      if (dialog()?.open) dialog().close();
      if (run) run();
      else dashboard();
    });
  }

  function start(test: any = null) {
    if (!test && !valid()) return;
    quickTest = test;
    const { name, amount, minutes } = test || { name: title(), amount: size(), minutes: cfg.minutes };
    const minus = test ? test.minus : cfg.minus;
    pop(
      loggedIn ? 'পরীক্ষা শুরু করবেন?' : 'পরীক্ষা দিতে লগইন করুন',
      `
      <div class="sz-test-summary"><h3>${esc(name)}</h3>
        <div class="sz-stats"><span><b>${bn(amount)}</b>প্রশ্ন</span>
        <span><b>${minutes ? bn(minutes) : '∞'}</b>${minutes ? 'মিনিট' : 'সীমাহীন'}</span>
        <span><b>${bn(amount)}</b>পূর্ণমান</span></div>
        <p>${minus ? 'প্রতি ভুলে −' + bn(minus) + ' নম্বর' : 'ভুল উত্তরে নম্বর কাটবে না'}</p>
      </div>
      <p class="sz-demo-note">${minutes ? pace(amount, minutes) + '। শুরু করলেই সময় গণনা শুরু হবে।' : 'নিজের সময় নিয়ে উত্তর দিন।'}</p>
      ${loggedIn ? `<button class="sz-primary" data-do="login">পরীক্ষা শুরু করুন ${icon('arrow')}</button>` : loginBox('শুধু Google অ্যাকাউন্ট লাগবে, আলাদা পাসওয়ার্ড নয়।')}`,
    );
    if (!loggedIn) {
      const keep = quickTest;
      mountGoogle(() => {
        quickTest = keep;
        begin();
      });
    }
  }
  function shuffle<T>(list: T[]): T[] {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function buildSet(test?: any): PoolQuestion[] {
    if (test) return test.saved ? [...test.questions] : shuffle([...test.questions]).slice(0, test.amount);
    if (cfg.mode === 'custom' && !cfg.chosen && !cfg.chapter && !cfg.topic && (!cfg.slugs.length || cfg.slugs.length > 1)) {
      const list = cfg.slugs.length ? selected() : [...subjects];
      if (cfg.shuffle) shuffle(list);
      const limits = cfg.split || allocate(list, size());
      const questions = list.flatMap((s) => {
        const fromSubject = [...s.preview];
        if (cfg.shuffle) shuffle(fromSubject);
        return fromSubject.slice(0, limits[s.slug]);
      });
      return cfg.shuffle ? shuffle(questions) : questions;
    }
    const questions = [...pool()];
    return (cfg.shuffle ? shuffle(questions) : questions).slice(0, size());
  }
  function examScreen(name: string) {
    page(`<div class="sz-line sz-exam-head"><h1>${esc(name)}</h1><button class="sz-link" data-do="leave">বের হন</button></div>
      <div class="qb-layout"><section class="home-panel qb-card sz-paper">
        <div class="sz-line"><b id="sz-index"></b><span class="sz-clock">${sym('clock')}<span></span></span></div>
        <div id="sz-question"></div></section>
        <aside class="home-panel sz-nav"><h2>প্রশ্ন তালিকা</h2><div id="sz-progress"></div>
        <button class="sz-primary" data-do="finish">উত্তর জমা দিন ${icon('check')}</button></aside></div>`);
  }
  function begin(retry?: PoolQuestion[]) {
    const qs = retry ? shuffle([...retry]) : buildSet(quickTest);
    const minutes = retry ? 0 : (quickTest?.minutes ?? cfg.minutes);
    const name = retry ? 'ভুল ও বাদ দেওয়া প্রশ্ন' : quickTest?.name || title();
    const minus = retry ? 0 : quickTest ? (quickTest.minus ?? 0) : cfg.minus;
    quickTest = null;
    const started = Date.now();
    session = { name, minus, qs, i: 0, answers: [], flags: new Set(), started, end: minutes ? started + minutes * 60000 : null };
    track('quiz_start', { item_name: name, question_count: qs.length, quiz_type: retry ? 'retry' : 'practice' });
    examScreen(name);
    renderQuestion();
    root.scrollIntoView({ block: 'start' });
    tick();
    if (session.end) timer = setInterval(tick, 500);
  }
  function tick() {
    if (!session?.qs) return;
    const left = session.end ? Math.ceil((session.end - Date.now()) / 1000) : null;
    if (left !== null && left <= 0) return finish(true);
    const clock = $('.sz-clock span');
    if (clock) clock.textContent = left === null ? 'সীমাহীন' : bn([Math.floor(left / 60), left % 60].map((v) => String(v).padStart(2, '0')).join(':'));
  }
  function renderQuestion() {
    const { i, qs, answers, flags } = session,
      q = qs[i];
    $('#sz-index').textContent = 'প্রশ্ন ' + bn(i + 1) + ' / ' + bn(qs.length);
    $('#sz-question').innerHTML = `<h2 tabindex="-1">${esc(q.question_text)}</h2>${illustration(q)}
      <div class="qb-options">${Object.entries(keys)
        .filter(([k]) => q.options?.[k])
        .map(([k, v]) => choice('answer', k, `<b>${v}</b>${esc(q.options[k])}`, k === answers[i]))
        .join('')}</div>
      <div class="sz-line sz-actions"><button data-do="prev" ${i ? '' : 'disabled'}>আগেরটি</button>
      ${choice('flag', i, sym('flag') + 'চিহ্নিত', flags.has(i))}
      <button class="sz-primary" data-do="${i === qs.length - 1 ? 'finish' : 'next'}">${i === qs.length - 1 ? 'জমা দিন' : 'পরেরটি'}${icon('arrow')}</button></div>`;
    progress();
  }
  function progress() {
    const { i, qs, answers, flags } = session;
    $('#sz-progress').innerHTML = `<p>${bn(answers.filter(Boolean).length)}টির উত্তর দিয়েছেন · ${bn(flags.size)}টি চিহ্নিত</p>
      <div class="qb-numbers">${qs
        .map(
          (q: any, j: number) => `<button data-jump="${j}" ${i === j ? 'aria-current="step"' : ''}
      class="${answers[j] ? 'done' : ''} ${flags.has(j) ? 'flagged' : ''}" aria-label="প্রশ্ন ${bn(j + 1)} ${answers[j] ? 'উত্তর দেওয়া হয়েছে' : ''} ${flags.has(j) ? 'চিহ্নিত' : ''}">${bn(j + 1)}</button>`,
        )
        .join('')}</div>`;
  }
  function move(i: number) {
    session.i = i;
    renderQuestion();
    $('#sz-question h2').focus({ preventScroll: true });
    $('.sz-paper').scrollIntoView({ block: 'nearest' });
  }
  function finish(timeout = false) {
    clearInterval(timer);
    if (dialog()?.open) dialog().close();
    if (session.live) return finishLive(timeout);
    const { qs, answers } = session;
    const elapsed = Math.floor((Math.min(Date.now(), session.end ?? Infinity) - session.started) / 1000);
    const result = qs.reduce((total: number, q: PoolQuestion, i: number) => total + (!answers[i] ? 0 : answers[i] === q.correct_option ? 1 : -session.minus), 0);
    const record = {
      name: session.name, ids: qs.map((q: PoolQuestion) => q.id), answers: qs.map((q: PoolQuestion, i: number) => answers[i] || null),
      minus: session.minus, result, at: Date.now(), elapsed,
    };
    track('quiz_complete', { item_name: record.name, question_count: qs.length, score: result, quiz_type: 'practice' });
    attempts = [record, ...attempts].slice(0, 5);
    lastAttempt = retrySet(record);
    saveProgress();
    review(record, timeout);
  }
  function review(record: any, timeout = false) {
    const { answers, result, elapsed, minus, name } = record;
    const qs: PoolQuestion[] = record.ids.map((id: number) => questionsById.get(id));
    const correct = (q: PoolQuestion, i: number) => q.correct_option === answers[i];
    const right = qs.filter(correct).length;
    const wrong = answers.filter(Boolean).length - right;
    session = { retry: qs.filter((q, i) => !correct(q, i)) };
    const report = new Map<string, { hits: number; total: number }>();
    qs.forEach((q, i) => {
      if (!report.has(q.subject)) report.set(q.subject, { hits: 0, total: 0 });
      const row = report.get(q.subject)!;
      row.total++;
      if (correct(q, i)) row.hits++;
    });
    page(`<section class="home-panel sz-result"><h1>${timeout ? 'সময় শেষ · ' : ''}পরীক্ষার ফলাফল</h1>
      <p>${esc(name)}</p><strong>${bn(result)} / ${bn(qs.length)}</strong>
      <p>সময় লেগেছে ${elapsedText(elapsed)}${minus && wrong ? ' · ভুলে কাটা গেছে ' + bn(minus * wrong) + ' নম্বর' : ''}</p>
      <div class="sz-stats"><span><b>${bn(right)}</b>সঠিক</span><span><b>${bn(wrong)}</b>ভুল</span><span><b>${bn(qs.length - right - wrong)}</b>অনুত্তরিত</span></div>
      ${
        report.size > 1
          ? `<details class="sz-report"><summary>${sym('target')}বিষয়ভিত্তিক সঠিক উত্তর ${icon('down')}</summary>
        ${[...report]
          .sort((a, b) => a[1].hits / a[1].total - b[1].hits / b[1].total)
          .map(([subject, r]) => `<div><span>${esc(subject)}</span><progress value="${r.hits}" max="${r.total}"></progress><b>${bn(r.hits)} / ${bn(r.total)}</b></div>`)
          .join('')}</details>`
          : ''
      }
      <div class="sz-actions"><button class="sz-link" data-do="dashboard">${sym('back')}স্টাডি জোন</button>
      ${session.retry.length ? `<button class="sz-primary" data-do="retry">ভুল ও বাদ দেওয়া ${bn(session.retry.length)}টি প্রশ্ন আবার দিন</button>` : ''}</div></section>
      <section class="qb-stack sz-review"><h2>উত্তর ও ব্যাখ্যা</h2>${qs
        .map(
          (q, i) => `<article class="home-panel qb-card">
        <h3>${bn(i + 1)}. ${esc(q.question_text)}</h3>${illustration(q)}
        ${!correct(q, i) ? `<p class="sz-error">${answers[i] ? 'আপনার উত্তর · ' + esc(q.options[answers[i]]) : 'উত্তর দেননি'}</p>` : ''}
        <p class="sz-correct">সঠিক উত্তর · ${keys[q.correct_option!]}) ${esc(q.options[q.correct_option!])}</p>
        ${q.explanation ? `<details class="qb-explain"><summary>${icon('book')}ব্যাখ্যা ${icon('down')}</summary><div>${esc(q.explanation)}</div></details>` : ''}
      </article>`,
        )
        .join('')}</section>`);
    root.scrollIntoView();
  }

  // ---------- লাইভ পরীক্ষা (অ্যাডমিনে নির্ধারিত) ----------
  async function joinLive(id: number) {
    const exam = deps.exams.find((e) => e.id === id);
    if (!exam) return;
    if (!loggedIn) {
      pop('পরীক্ষা দিতে লগইন করুন', `<div class="sz-test-summary"><h3>${esc(exam.name)}</h3></div>${loginBox('শুধু Google অ্যাকাউন্ট লাগবে, আলাদা পাসওয়ার্ড নয়।')}`);
      mountGoogle(() => joinLive(id));
      return;
    }
    pop('পরীক্ষা খুলছে…', '<p>একটু অপেক্ষা করুন।</p>');
    const res = await deps.examApi(id, 'start');
    if (res.status === 409) return showLiveResult(id, exam.name);
    if (res.status === 401) {
      loggedIn = false;
      user = null;
      return joinLive(id);
    }
    const data = res.json?.data;
    if (!data?.questions?.length) {
      pop('পরীক্ষা খোলা যায়নি', `<p>${esc(res.json?.error?.message || 'কিছুক্ষণ পর আবার চেষ্টা করুন।')}</p>`);
      return;
    }
    dialog().close();
    const serverNow = Date.parse(res.json?.meta?.server_time) || Date.now();
    const endsAt = Date.parse(res.json?.meta?.ends_at);
    const skew = Date.now() - serverNow;
    const started = Date.now();
    session = {
      live: id, name: exam.name, minus: exam.negative_mark_value ?? 0,
      qs: data.questions.map((q: any) => ({ ...q, stimulus: q.stimulus ? { body: q.stimulus } : null })),
      i: 0, answers: [], flags: new Set(), started, end: Number.isFinite(endsAt) ? endsAt + skew : started + exam.duration_minutes * 60000,
    };
    track('quiz_start', { item_name: exam.name, question_count: session.qs.length, quiz_type: 'live' });
    examScreen(exam.name);
    renderQuestion();
    root.scrollIntoView({ block: 'start' });
    tick();
    timer = setInterval(tick, 500);
  }
  async function finishLive(timeout: boolean) {
    const { live, qs, answers, name } = session;
    const body = { answers: Object.fromEntries(qs.map((q: any, i: number) => [q.id, answers[i] || null])) };
    page(`<section class="home-panel sz-result"><h1>উত্তর জমা হচ্ছে…</h1><p>${esc(name)}</p></section>`);
    const res = await deps.examApi(live, 'submit', body);
    if (!res.json?.data) {
      page(`<section class="home-panel sz-result"><h1>জমা দেওয়া যায়নি</h1><p>${esc(res.json?.error?.message || 'ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।')}</p>
        <div class="sz-actions"><button class="sz-link" data-do="dashboard">${sym('back')}স্টাডি জোন</button></div></section>`);
      return;
    }
    track('quiz_complete', { item_name: name, question_count: qs.length, quiz_type: 'live' });
    showLiveResult(live, name, timeout);
  }
  async function showLiveResult(id: number, name: string, timeout = false) {
    if (dialog()?.open) dialog().close();
    clearInterval(timer);
    const res = await deps.examApi(id, 'result');
    const d = res.json?.data;
    const a = d?.attempt;
    const back = `<div class="sz-actions"><button class="sz-link" data-do="dashboard">${sym('back')}স্টাডি জোন</button></div>`;
    if (!d || !a) {
      page(`<section class="home-panel sz-result"><h1>উত্তর জমা হয়েছে</h1><p>${esc(name)}</p>${back}</section>`);
      return;
    }
    if (!d.results_published || a.score === null) {
      page(`<section class="home-panel sz-result"><h1>${timeout ? 'সময় শেষ · ' : ''}উত্তর জমা হয়েছে</h1><p>${esc(name)}</p>
        <p>${bn(a.answered_count ?? 0)}টি প্রশ্নের উত্তর দিয়েছেন। ফল প্রকাশ হলে এখানেই দেখবেন।</p>${back}</section>`);
      return;
    }
    page(`<section class="home-panel sz-result"><h1>পরীক্ষার ফলাফল</h1>
      <p>${esc(name)}</p><strong>${bn(a.score)}</strong>
      <p>${d.rank ? `মেধাক্রম ${bn(d.rank)}${d.participants ? ' / ' + bn(d.participants) : ''}` : ''}</p>
      <div class="sz-stats"><span><b>${bn(a.correct_count ?? 0)}</b>সঠিক</span><span><b>${bn(a.wrong_count ?? 0)}</b>ভুল</span><span><b>${bn(a.skipped_count ?? 0)}</b>অনুত্তরিত</span></div>
      ${back}</section>`);
  }

  const actions: Record<string, () => void> = {
    signIn() {
      pop(
        'আমার প্রস্তুতি',
        `<div class="sz-account">${sym('person')}<div><h3>Google অ্যাকাউন্ট</h3>
        <p>নাম ও ইমেইল ছাড়া আর কিছু নেওয়া হয় না।</p></div></div>
        <p>লগইন করলে সর্বশেষ পাঁচটি পরীক্ষার ফলাফল ও উত্তর দেখতে পারবেন, আর লাইভ পরীক্ষায় অংশ নিতে পারবেন।</p>
        ${loginBox('নিচের বোতামে চাপ দিয়ে Google অ্যাকাউন্ট বেছে নিন।')}`,
      );
      mountGoogle(() => dashboard());
    },
    signOut() {
      pop(
        'লগআউট করবেন?',
        `<p>আবার লগইন করলে আপনার ফলাফল ফিরে আসবে। সংরক্ষিত প্রশ্নসেট এই ব্রাউজারে থাকবে।</p>
        <div class="sz-line"><button class="sz-link" data-do="close">ফিরে যান</button>
        <button class="sz-primary" data-do="exitDemo">লগআউট</button></div>`,
      );
    },
    exitDemo() {
      dialog().close();
      deps.logout().finally(() => {
        loggedIn = false;
        user = null;
        attempts = [];
        lastAttempt = null;
        dashboard();
      });
    },
    history: historyList,
    dashboard() {
      dashboard();
      root.scrollIntoView({ block: 'start' });
    },
    selectQuestions: picker,
    savedSets() {
      dialog().close();
      $('#sz-saved').scrollIntoView({ block: 'center' });
    },
    save: saveSet,
    reset() {
      savedModes.clear();
      cfg = defaults();
      fields();
    },
    close() {
      dialog().close();
    },
    pick: picker,
    unpick() {
      dialog().close();
      cfg.chosen = null;
      resetPool();
    },
    apply() {
      dialog().close();
      cfg.split = null;
      cfg.chosen = source().filter((q) => draft.has(q.id));
      cfg.amount = cfg.chosen.length;
      fields();
    },
    start: () => start(),
    login() {
      dialog().close();
      begin();
    },
    prev() {
      move(session.i - 1);
    },
    next() {
      move(session.i + 1);
    },
    finish() {
      const skipped = session.qs.length - session.answers.filter(Boolean).length;
      pop(
        'উত্তর জমা দেবেন?',
        `<p>${skipped ? bn(skipped) + 'টি প্রশ্নের উত্তর বাকি।' : 'সব প্রশ্নের উত্তর দিয়েছেন।'}</p>
      <div class="sz-line"><button class="sz-link" data-do="close">ফিরে যান</button><button class="sz-primary" data-do="submit">জমা দিন</button></div>`,
      );
    },
    leave() {
      pop(
        'পরীক্ষা থেকে বের হবেন?',
        `<p>${session?.live ? 'বের হলেও পরীক্ষার সময় চলতে থাকবে। সময় থাকতে আবার ঢুকতে পারবেন।' : 'এই পরীক্ষার উত্তরগুলো মুছে যাবে।'}</p>
      <div class="sz-line"><button class="sz-link" data-do="close">ফিরে যান</button><button class="sz-primary" data-do="dashboard">বের হন</button></div>`,
      );
    },
    submit() {
      finish();
    },
    retry() {
      begin(session.retry);
    },
  };

  const onClick = (e: MouseEvent) => {
    const liveRow = (e.target as HTMLElement).closest('[data-live-exam]') as HTMLElement | null;
    if (liveRow) return void joinLive(Number(liveRow.dataset.liveExam));
    const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null;
    if (!b || b.disabled || !root.contains(b)) return;
    const d = b.dataset;
    if (d.do) return actions[d.do]?.();
    if (d.review) {
      dialog().close();
      return review(attempts[Number(d.review)]);
    }
    if (d.step) {
      const key = d.step;
      const max = key === 'amount' ? pool().length : 999;
      cfg[key] = Math.max(1, Math.min(max, (cfg[key] || 0) + Number(d.by)));
      if (key === 'amount') cfg.preferred = cfg.amount;
      return fields();
    }
    if (d.configure) return openBuilder('paper', Number(d.configure));
    if (d.saved) {
      if (dialog().open) dialog().close();
      const test = saved[Number(d.saved)];
      return start({ ...test, saved: true, amount: test.ids.length, questions: test.ids.map((id: number) => questionsById.get(id)) });
    }
    if (d.remove) {
      const index = Number(d.remove);
      pop(
        'সেটটি মুছবেন?',
        `<p>${esc(saved[index].name)}</p><div class="sz-line">
        <button class="sz-link" data-do="close">বাতিল</button>
        <button class="sz-primary" data-delete="${index}">মুছুন</button></div>`,
      );
      return;
    }
    if (d.delete) {
      saved.splice(Number(d.delete), 1);
      const ok = persist();
      dashboard();
      if (!ok) pop('ব্রাউজারে পরিবর্তন রাখা যায়নি', '<p>রিফ্রেশ করলে সেটটি আবার দেখা যেতে পারে।</p>');
      return;
    }
    if (d.quick === 'challenge') return start(challenge);
    if (d.quick) return start(d.quick === 'retry' ? lastAttempt : quickSets[Number(d.quick)]);
    if (d.adjust) {
      const n = cfg.split[d.adjust] + Number(d.delta);
      if (n < 1 || n > subjects.find((s) => s.slug === d.adjust)!.preview.length) return;
      cfg.split[d.adjust] = n;
      cfg.amount = Object.values(cfg.split as Record<string, number>).reduce((a, b) => a + b, 0);
      fields();
      return;
    }
    if (d.mode) {
      if (cfg.mode === d.mode) return;
      savedModes.set(cfg.mode, cfg);
      if (savedModes.has(d.mode)) {
        cfg = savedModes.get(d.mode);
        return fields();
      }
      cfg = defaults();
      cfg.mode = d.mode;
      if (d.mode === 'model') chooseModel(0);
      if (d.mode === 'paper') {
        cfg.amount = source().length;
        cfg.shuffle = false;
      }
      return fields();
    }
    if (d.subject) {
      const slugs = new Set(cfg.slugs);
      if (d.subject === 'all') slugs.clear();
      else if (slugs.has(d.subject)) slugs.delete(d.subject);
      else slugs.add(d.subject);
      cfg.slugs = slugs.size === subjects.length ? [] : [...slugs];
      cfg.topic = cfg.chapter = '';
      return resetPool();
    }
    if (d.model) {
      chooseModel(Number(d.model));
      return fields();
    }
    for (const key of ['amount', 'minutes', 'minus']) {
      if (key in d) {
        cfg[key] = Number((d as any)[key]);
        if (key === 'amount') cfg.preferred = cfg.amount;
        fields();
        return;
      }
    }
    if (d.jump) return move(Number(d.jump));
    if (d.answer || d.flag) {
      const { answers, flags, i } = session;
      if (d.answer) {
        answers[i] = answers[i] === d.answer ? undefined : d.answer;
        root.querySelectorAll('[data-answer]').forEach((el) => el.setAttribute('aria-pressed', String((el as HTMLElement).dataset.answer === answers[i])));
      } else {
        if (flags.has(i)) flags.delete(i);
        else flags.add(i);
        b.setAttribute('aria-pressed', String(flags.has(i)));
      }
      progress();
    }
  };
  const onKey = (e: KeyboardEvent) => {
    const row = (e.target as HTMLElement).closest?.('[data-live-exam]') as HTMLElement | null;
    if (row && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      joinLive(Number(row.dataset.liveExam));
    }
  };
  const onChange = async (e: Event) => {
    const el = e.target as any,
      key = el.dataset.menu;
    if (el.id === 'sz-category') {
      category = Number(el.value);
      return libraryRows();
    }
    if (key) {
      cfg[key] = ['group', 'paper'].includes(key) ? Number(el.value) : el.value;
      if (key === 'group') cfg.paper = 0;
      if (key === 'chapter') cfg.topic = '';
      if (key === 'chapter' && cfg.chapter) await tagTopic(cfg.chapter, 'chapter');
      if (key === 'topic' && cfg.topic) await tagTopic(cfg.topic, 'topic');
      resetPool();
    }
    if (el.id === 'sz-shuffle') cfg.shuffle = el.checked;
    if (el.id === 'sz-split') {
      cfg.split = el.checked ? allocate(selected(), Math.max(cfg.slugs.length, size())) : null;
      cfg.amount = cfg.split ? Object.values(cfg.split as Record<string, number>).reduce((a, b) => a + b, 0) : Math.min(cfg.preferred, source().length);
      fields();
    }
    if (el.id === 'sz-picked-only') return updatePicker();
    if (el.id === 'sz-pick-all') {
      root.querySelectorAll('.sz-list label:not([hidden]) input').forEach((item: any) => {
        item.checked = el.checked;
        if (el.checked) draft.add(Number(item.value));
        else draft.delete(Number(item.value));
      });
      return updatePicker();
    }
    if (el.matches('.sz-list input')) {
      if (el.checked) draft.add(Number(el.value));
      else draft.delete(Number(el.value));
      updatePicker();
    }
  };
  const onFocus = (e: FocusEvent) => {
    if ((e.target as HTMLElement).matches('input[data-number]')) (e.target as HTMLInputElement).select();
  };
  const onInput = (e: Event) => {
    const el = e.target as any,
      key = el.dataset.number;
    if (key) {
      const value = el.value.replace(/[০-৯]/g, (n: string) => '০১২৩৪৫৬৭৮৯'.indexOf(n)).replace(/\D/g, '');
      el.value = bn(value);
      el.placeholder = '–';
      cfg[key] = Number(value) || null;
      if (key === 'amount' && cfg.amount && cfg.amount <= pool().length) cfg.preferred = cfg.amount;
      el.closest('.sz-custom').classList.add('is-set');
      const row = el.closest('.sz-picks');
      row.querySelectorAll('button[aria-pressed]').forEach((b: HTMLElement) => b.setAttribute('aria-pressed', String(Number(b.dataset[key]) === cfg[key])));
      row.querySelector('[data-by="-1"]').disabled = cfg[key] <= 1;
      row.querySelector('[data-by="1"]').disabled = cfg[key] >= (key === 'amount' ? pool().length : 999);
      el.setAttribute('aria-invalid', String(!cfg[key] || (key === 'amount' && cfg.amount > pool().length)));
      summary();
    }
    if (el.matches('input[type="search"].sz-search')) updatePicker();
  };

  root.addEventListener('click', onClick);
  root.addEventListener('keydown', onKey);
  root.addEventListener('change', onChange);
  root.addEventListener('focusin', onFocus);
  root.addEventListener('input', onInput);
  root.classList.add('sz');

  const mode = deps.param('mode');
  if (first) {
    cfg.amount = Math.min(cfg.amount, source().length);
    dashboard();
  } else if (mode && modes.some(([m]) => m === mode)) openBuilder(mode, 0);
  else dashboard();
  const liveParam = Number(deps.param('exam'));
  if (liveParam) joinLive(liveParam);

  return () => {
    clearInterval(timer);
    root.removeEventListener('click', onClick);
    root.removeEventListener('keydown', onKey);
    root.removeEventListener('change', onChange);
    root.removeEventListener('focusin', onFocus);
    root.removeEventListener('input', onInput);
  };
}
