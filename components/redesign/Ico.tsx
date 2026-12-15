// File: components/redesign/Ico.tsx
// design-wrap-এর আইকন React-এ — একই <svg>/<path>, কোনো বাড়তি মোড়ক নেই।
import { ICON_PATHS, QB_PATHS, STUDY_MARKS } from '@/lib/redesign-icons';

const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

/** home.js / notices.js icon(): building, calendar, search আলাদা আকার; বাকি path। */
export function Ico({ k }: { k: string }) {
  if (k === 'building')
    return (
      <svg {...base} className="">
        <path d="M3 21h18M5 21V9h14v12M3 9l9-6 9 6M9 13v4m6-4v4" />
      </svg>
    );
  if (k === 'calendar' || k === 'exam_schedule')
    return (
      <svg {...base} className="">
        <rect x="4" y="5" width="16" height="16" rx="2" />
        <path d="M8 3v4m8-4v4M4 11h16" />
      </svg>
    );
  if (k === 'search')
    return (
      <svg {...base} className="">
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m16 16 5 5" />
      </svg>
    );
  return (
    <svg {...base}>
      <path d={ICON_PATHS[k] ?? ICON_PATHS.other} />
    </svg>
  );
}

/** question-bank.js icon() */
export function QbIco({ k }: { k?: string }) {
  return (
    <svg {...base}>
      <path d={QB_PATHS[k ?? ''] ?? QB_PATHS.book} />
    </svg>
  );
}

/** study.js sym() */
export function Sym({ k }: { k: string }) {
  if (!STUDY_MARKS[k]) return <QbIco k={k} />;
  return (
    <svg {...base}>
      <path d={STUDY_MARKS[k]} />
    </svg>
  );
}

/** common.js icon('chevronRight' …) — stroke 1.8, ক্লাস সহ। */
export function Chevron({ dir = 'right', className = 'h-4 w-4' }: { dir?: 'right' | 'left'; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path d={dir === 'right' ? 'M9 6l6 6-6 6' : 'M15 6l-6 6 6 6'} />
    </svg>
  );
}
