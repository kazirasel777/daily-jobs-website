// File: lib/job-position.ts
// Which jobs may carry JobPosting markup, and with which post name and workplace.
// No runtime imports, so tests/contract.test.mjs runs the real rules.
import type { JobDetail } from '@/types/job';

// Titles that announce several different posts in one circular ("৬ পদে", "১০ ক্যাটাগরিতে",
// "বিভিন্ন পদে"). Google asks for one JobPosting per job, so these get no JobPosting.
const MULTI_ROLE_PATTERNS = [
  /বিভিন্ন\s*পদ/,
  /একাধিক\s*পদ/,
  /বহু\s*পদ/,
  /ক্যাটাগরি/,
  /[০-৯0-9]+\s*(?:টি\s*)?পদে/,
  /[০-৯0-9]+\s*টি\s*(?:\S+\s*)?পদ/,
  // "শূন্য পদে" names no post at all
  /শূন্য\s*পদ/,
];

// Locations that describe "anywhere in the country" rather than a workplace.
// Compared in NFC: "য়" can be stored as one character or two.
const NON_SPECIFIC_LOCATIONS = new RegExp(
  '^(?:সারা\\s*দেশ|সারা\\s*বাংলাদেশ|সমগ্র\\s*বাংলাদেশ|বাংলাদেশ$|দেশব্যাপী|দেশের|বাংলাদেশের?\\s*(?:যেকোনো|যে\\s*কোনো|বিভিন্ন)|বিভিন্ন|যেকোনো|যে\\s*কোনো|মাঠ\\s*পর্যায়|উল্লেখ\\s*নেই|বিজ্ঞপ্তি\\s*অনুযায়ী)'.normalize('NFC'),
);

export function isSpecificPlace(place: string | null | undefined): boolean {
  const text = place?.trim().normalize('NFC');
  return Boolean(text) && !NON_SPECIFIC_LOCATIONS.test(text!);
}

export function isMultiRoleTitle(title: string): boolean {
  return MULTI_ROLE_PATTERNS.some((pattern) => pattern.test(title));
}

/**
 * Post name and workplace for the markup. What the editor recorded in the admin panel decides;
 * headline words are read only for jobs where nobody has filled that in yet.
 */
export function jobPosition(
  job: Pick<JobDetail, 'title' | 'location' | 'is_single_position' | 'position_title' | 'workplace_city'>,
): { title: string; city: string } | null {
  if (job.is_single_position === false) return null; // several kinds of post in one circular

  const place = job.workplace_city?.trim() || job.location?.trim() || '';
  if (!isSpecificPlace(place)) return null;

  if (job.is_single_position === true) {
    const name = job.position_title?.trim();
    return name ? { title: name, city: place } : null;
  }

  // Not filled in: only headlines that name one post ("… প্রধান অর্থনীতিবিদ পদে নিয়োগ") qualify.
  // Headcount headlines such as "… ২২ জন নিয়োগ" usually cover several posts.
  const headline = job.title.trim();
  if (!/পদে/.test(headline) || isMultiRoleTitle(headline)) return null;
  return { title: headline, city: place };
}
