// স্টাডি জোনের নিচের অংশ, সার্ভারে রেন্ডার: কীভাবে কাজ করে, বিষয় ও প্রশ্নপত্রের পাতার লিংক, নমুনা প্রশ্ন।
// পরীক্ষার ইঞ্জিন (#page) থেকে আলাদা; পরীক্ষা বা ফলাফলের পর্দায় লুকানো থাকে (next-glue.css)।
import Link from 'next/link';
import { PaperCards, SubjectCards } from '@/components/qb/QbParts';
import { QbIco } from '@/components/redesign/Ico';
import { stripHtml, toBnDigits, toBnNumber } from '@/lib/format';
import { OPTION_LABELS, type PaperGroup } from '@/lib/qb';
import type { Question, Subject } from '@/types/job';

const STEPS: [string, string][] = [
  ['পরীক্ষা সাজান', 'বিষয় ও অধ্যায়, একটি বিগত প্রশ্নপত্র বা মডেল টেস্ট বেছে নিন।'],
  ['সময় ও নিয়ম ঠিক করুন', 'প্রশ্নের সংখ্যা, সময় আর ভুল উত্তরে নম্বর কাটার নিয়ম নিজেই ঠিক করুন।'],
  ['ফলাফল দেখুন', 'জমা দিলেই নম্বর, বিষয়ভিত্তিক ফল, সঠিক উত্তর ও ব্যাখ্যা; ভুল প্রশ্নগুলো আবার দেওয়া যায়।'],
];

export default function StudyGuide({ subjects, groups, samples }: { subjects: Subject[]; groups: PaperGroup[]; samples: Question[] }) {
  const papers = groups.flatMap((g) => g.papers.slice(0, 2)).slice(0, 6);
  const total = subjects.reduce((n, s) => n + s.question_count, 0);
  return (
    <section className="home-wrap qb study-guide" aria-label="স্টাডি জোন সম্পর্কে">
      <div className="home-panel study-guide-how">
        <h2>স্টাডি জোন যেভাবে কাজ করে</h2>
        <p>
          বিসিএস, ব্যাংক, প্রাথমিক শিক্ষক ও অন্যান্য নিয়োগ পরীক্ষার প্রস্তুতির জন্য বিনামূল্যে অনলাইন MCQ পরীক্ষা
          {total > 0 && <> — {toBnNumber(subjects.length)}টি বিষয়ে {toBnNumber(total)}টি প্রশ্ন</>}।
        </p>
        <ol>
          {STEPS.map(([title, text]) => (
            <li key={title}>
              <strong>{title}</strong> {text}
            </li>
          ))}
        </ol>
      </div>

      {subjects.length > 0 && (
        <div className="study-guide-cards">
          <div className="qb-group-head">
            <h2 className="qb-section">
              <QbIco k="book" />
              বিষয় ধরে প্রশ্ন পড়ুন
            </h2>
            <Link href="/question-bank">
              প্রশ্নব্যাংক <QbIco k="arrow" />
            </Link>
          </div>
          <div className="qb-papers">
            <SubjectCards list={subjects} />
          </div>
        </div>
      )}

      {papers.length > 0 && (
        <div className="study-guide-cards">
          <div className="qb-group-head">
            <h2 className="qb-section">
              <QbIco k="layers" />
              বিগত পরীক্ষার প্রশ্নপত্র
            </h2>
          </div>
          <div className="qb-papers">
            <PaperCards list={papers} />
          </div>
        </div>
      )}

      {samples.length > 0 && (
        <>
          <div className="qb-group-head">
            <h2 className="qb-section">
              <QbIco k="practice" />
              নমুনা প্রশ্ন
            </h2>
          </div>
          <div className="study-guide-samples">
            {samples.map((q, i) => {
              const answer = q.correct_option as keyof Question['options'] | null | undefined;
              return (
                <article key={q.id} className="home-panel">
                  <h3>
                    {toBnDigits(i + 1)}. {stripHtml(q.question_text)}
                  </h3>
                  <ul>
                    {Object.entries(q.options ?? {}).map(([k, v]) =>
                      v ? (
                        <li key={k}>
                          <b>{OPTION_LABELS[k] ?? k})</b> {stripHtml(v)}
                        </li>
                      ) : null,
                    )}
                  </ul>
                  {answer && q.options?.[answer] && (
                    <details>
                      <summary>উত্তর দেখুন</summary>
                      <p>
                        <strong>
                          সঠিক উত্তর: {OPTION_LABELS[answer]}) {stripHtml(q.options[answer])}
                        </strong>{' '}
                        {q.explanation ? stripHtml(q.explanation) : null}
                      </p>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
}
