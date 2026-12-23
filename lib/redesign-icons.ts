// File: lib/redesign-icons.ts
// নতুন ডিজাইনের (design-wrap) সব আইকন — একই path, একই stroke, যাতে হুবহু মেলে।
// React-এ <Ico k="…" />, আর স্টাডি জোনের ক্লায়েন্ট কোডে iconHtml('…') স্ট্রিং।

/** home.js, notices.js, question-bank.js ও study.js-এর path তালিকা একসাথে। */
export const ICON_PATHS: Record<string, string> = {
  // home.js
  all: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  bank: 'M2 8l10-5 10 5H2z M5 11v6 M10 11v6 M14 11v6 M19 11v6 M3 20h18',
  private: 'M3 7h18v13H3z M8 7V4h8v3 M3 11q9 5 18 0 M12 12v3',
  ngo: 'M12 21L4 13C-3 6 6-1 12 6c6-7 15 0 8 7Z',
  defence: 'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-6',
  old: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  eye: 'M2 12Q12-3 22 12 12 27 2 12z M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  people: 'M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M3 20a7 6 0 0 1 14 0 M17 4q6 3 0 7 M19 14q3 2 3 6',
  bell: 'M6 10a6 6 0 1 1 12 0q0 5 3 7H3q3-2 3-7 M10 20q2 3 4 0 M12 2v2',
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  other: 'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4',
  filter: 'M3 6h18 M6 12h12 M10 18h4',
  // notices.js
  result: 'M6 3h12v18H6z M9 8h6 M9 12l2 2 4-4 M9 17h6',
  admit_card: 'M3 5h18v14H3z M14 10h4 M14 14h3 M6 15c0-3 5-3 5 0 M10 10a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
  viva: 'M4 4h16v13h-9l-5 4v-4H4z M8 9h8 M8 13h5',
  general: 'M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4',
};

/** question-bank.js-এর আলাদা path (একই নামের কিছু আইকন সেখানে ভিন্ন)। */
export const QB_PATHS: Record<string, string> = {
  book: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
  bcs: 'M4 5h16v14H4z M8 9h8 M8 13h4 M8 3v4 M16 3v4 M7 21h10',
  primary: 'M2 9l10-5 10 5-10 5z M6 11v5q6 5 12 0v-5 M22 9v7',
  bank: 'M2 8l10-5 10 5H2z M5 11v6 M10 11v6 M14 11v6 M19 11v6 M3 20h18',
  ntrca: 'M3 4h18v13H3z M12 17v4 M8 21h8 M7 9h5 M7 12h3 M15 11l1 1 2-3',
  other: 'M4 3h11l5 5v13H4z M14 3v6h6 M8 12h8 M8 16h6',
  practice: 'M4 16L17 3l4 4L8 20l-5 1z M14 6l4 4 M13 20h8',
  model: 'M12 6a8 8 0 1 0 .01 0 M12 10v4l3 1 M10 2h4 M12 2v4 M18 8l2-2',
  grid: 'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  arrow: 'M4 12h16 M14 6l6 6-6 6',
  down: 'M6 9l6 6 6-6',
  close: 'M6 6l12 12 M18 6L6 18',
  check: 'M4 12l5 5 11-11',
  lock: 'M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
};

/** study.js-এর marks। */
export const STUDY_MARKS: Record<string, string> = {
  person: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M4 21v-1a7 6 0 0 1 7-6h2a7 6 0 0 1 7 6v1',
  bookmark: 'M6 3h12v18l-6-4-6 4z',
  back: 'M20 12H4m6-6-6 6 6 6',
  plus: 'M5 12h14M12 5v14',
  flash: 'M14 2 4 14h7l-1 8 10-13h-7z',
  reset: 'M4 4v6h6 M4 10a8 8 0 1 1 1 7',
  settings: 'M3 7h4m4 0h10M3 17h10m4 0h4 M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0 M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  flag: 'M5 21V4c5-4 9 4 15 0v10c-6 4-10-4-15 0',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 6v6l4 2',
  target: 'M21 12a9 9 0 1 1-9-9 M17 12a5 5 0 1 1-5-5 M12 12l7-7m-3 3V5l4-3v3h3l-3 3z',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M3 12h18 M12 3c-5 4-5 14 0 18 5-4 5-14 0-18',
  science: 'M9 3h6 M10 3v7L4 19q-1 2 2 2h12q3 0 2-2l-6-9V3 M8 14h8',
  pc: 'M3 4h18v13H3z M12 17v4 M8 21h8 M8 9l-2 2 2 2m8-4 2 2-2 2',
  bulb: 'M9 18h6m-5 3h4 M9 15C2 9 7 3 12 3s10 6 3 12 M12 15v-4',
  math: 'M3 7h7 M6.5 3.5v7 M14 7h7 M4 15l5 5m0-5-5 5 M14 16h7m-7 4h7',
  bd: 'M5 21V3h15v11H5 M15 8.5a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
};

/** common.js-এর HOME_ICONS (ভেতরের আকার path নয়, তাই আলাদা)। */
export const HOME_ICON_HTML = {
  building:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class=""><path d="M3 21h18M5 21V9h14v12M3 9l9-6 9 6M9 13v4m6-4v4"></path></svg>',
  calendar:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class=""><rect x="4" y="5" width="16" height="16" rx="2"></rect><path d="M8 3v4m8-4v4M4 11h16"></path></svg>',
  search:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" class=""><circle cx="10.5" cy="10.5" r="6.5"></circle><path d="m16 16 5 5"></path></svg>',
} as const;

/** common.js icon(): chevron ও টিক (stroke 1.8, ক্লাস সহ)। */
const COMMON_PATHS = { chevronRight: 'M9 6l6 6-6 6', chevronLeft: 'M15 6l-6 6 6 6', check: 'M5 12.5l4.5 4.5L19 7.5' };

export function pathSvg(d: string): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
}

export function commonIconHtml(name: keyof typeof COMMON_PATHS, cls = 'h-4 w-4'): string {
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" class="${cls}" aria-hidden="true" focusable="false"><path d="${COMMON_PATHS[name]}"></path></svg>`;
}

/** home.js icon(): HOME_ICONS আগে, না থাকলে path। */
export function homeIconHtml(key: string): string {
  if (key in HOME_ICON_HTML) return HOME_ICON_HTML[key as keyof typeof HOME_ICON_HTML];
  return pathSvg(ICON_PATHS[key] ?? ICON_PATHS.other);
}

export function qbIconHtml(key: string | undefined): string {
  return pathSvg(QB_PATHS[key ?? ''] ?? QB_PATHS.book);
}

export function studyIconHtml(key: string): string {
  return STUDY_MARKS[key] ? pathSvg(STUDY_MARKS[key]) : qbIconHtml(key);
}
