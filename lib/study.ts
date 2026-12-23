// File: lib/study.ts
/** Question pages with fewer questions than this stay readable but are not indexed. */
export const MIN_INDEXABLE_QUESTIONS = 10;

export const QUESTIONS_PER_PAGE = 20;

export function originLabel(origin: string): { label: string; className: string } {
  switch (origin) {
    case 'past_exam':
      return { label: 'বিগত পরীক্ষার প্রশ্ন', className: 'bg-brand-50 text-brand-800 ring-brand-600/25' };
    case 'admin_written':
      return { label: 'সম্পাদকীয় অনুশীলনী', className: 'bg-marigold-50 text-marigold-900 ring-marigold-500/40' };
    default:
      return { label: 'অনুশীলনী প্রশ্ন', className: 'bg-stone-100 text-stone-700 ring-stone-300' };
  }
}

/** These stimuli carry the question's meaning in their image; without it the question is incomplete. */
export function isImageStimulus(kind: string | null | undefined): boolean {
  return kind === 'image' || kind === 'chart';
}

/** schema.org Quiz (Google-এর Education Q&A / Practice problems)। শুধু জানা উত্তরের প্রশ্ন। */
export function quizSchema(input: {
  name: string;
  url: string;
  about?: string;
  questions: { question_text: string; options: Record<string, string>; correct_option?: string | null; explanation?: string | null }[];
}) {
  const parts = input.questions
    .filter((q) => q.correct_option && q.options?.[q.correct_option])
    .map((q) => {
      const keys = ['a', 'b', 'c', 'd'].filter((k) => q.options?.[k]);
      return {
        '@type': 'Question',
        eduQuestionType: 'Multiple choice',
        learningResourceType: 'Practice problem',
        name: q.question_text,
        text: q.question_text,
        suggestedAnswer: keys
          .filter((k) => k !== q.correct_option)
          .map((k) => ({ '@type': 'Answer', position: keys.indexOf(k), text: q.options[k] })),
        acceptedAnswer: {
          '@type': 'Answer',
          position: keys.indexOf(q.correct_option!),
          text: q.options[q.correct_option!],
          ...(q.explanation ? { answerExplanation: { '@type': 'Comment', text: q.explanation.slice(0, 1000) } } : {}),
        },
      };
    });
  if (parts.length === 0) return null;
  return {
    '@context': 'https://schema.org',
    '@type': 'Quiz',
    name: input.name,
    url: input.url,
    inLanguage: 'bn',
    ...(input.about
      ? {
          about: { '@type': 'Thing', name: input.about },
          educationalAlignment: [{ '@type': 'AlignmentObject', alignmentType: 'educationalSubject', targetName: input.about }],
        }
      : {}),
    hasPart: parts,
  };
}
