// File: lib/qb-data.ts
// প্রশ্নব্যাংকের সার্ভার-ডেটা: প্রকাশিত প্রশ্নপত্র বিভাগে ভাগ করা, বিষয়ের তালিকা। API বন্ধ থাকলে খালি তালিকা।
import { getStudyCollections, getStudySubjects } from '@/lib/api';
import { availableSubjects, groupPapers, publishedPapers, type Paper, type PaperGroup } from '@/lib/qb';
import type { Subject } from '@/types/job';

export async function getQbCatalog(): Promise<{ papers: Paper[]; groups: PaperGroup[]; subjects: Subject[]; allSubjects: Subject[] }> {
  const [collections, subjects] = await Promise.all([
    getStudyCollections().catch(() => []),
    getStudySubjects().catch(() => []),
  ]);
  const papers = publishedPapers(collections);
  return { papers, groups: groupPapers(papers), subjects: availableSubjects(subjects), allSubjects: subjects };
}
