// File: lib/job-tone.ts
/** design-wrap home.js tone(): বিভাগের slug → কার্ডের রং ও আইকন */
export function jobTone(slug = ''): string {
  if (/gov|sorkari/.test(slug)) return 'building';
  if (/defen|army|force/.test(slug)) return 'defence';
  if (/priv|company/.test(slug)) return 'private';
  if (/bank/.test(slug)) return 'bank';
  if (/ngo|edu/.test(slug)) return 'ngo';
  return 'other';
}
