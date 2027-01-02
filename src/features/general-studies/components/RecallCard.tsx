'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { GSArticle } from '@/types/features';
import { stripHtml } from '../lib/study';
import { rawPractice } from '../lib/raw-note';

interface RecallQuestion {
  question: string;
  answer: string;
  slug: string;
}

const words = (s: string) => s.trim().split(/\s+/).length;

/** One short question per note, so the card samples the library rather than one topic. */
function recallQuestions(articles: GSArticle[]): RecallQuestion[] {
  return articles.flatMap((a) => {
    const all = [
      ...rawPractice(a),
      ...(a.faqs ?? []).filter((f) => f.question && f.answer).map((f) => ({ question: f.question, answer: stripHtml(f.answer) })),
    ].filter((q) => words(q.question) <= 16 && words(q.answer) <= 24);
    const best = all.sort((x, y) => words(x.answer) - words(y.answer))[0];
    return best ? [{ ...best, slug: a.slug }] : [];
  });
}

/** Asks a real question from the notes before the visitor has read anything. */
export function useRecallQuestions(articles: GSArticle[]) {
  return useMemo(() => recallQuestions(articles), [articles]);
}

export function RecallCard({ questions }: { questions: RecallQuestion[] }) {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);
  const q = questions[index % questions.length];
  const next = () => { setIndex((i) => i + 1); setOpen(false); };

  return (
    <aside className="gs-ask" aria-label="Try a question">
      <span>Can you answer this?</span>
      <p className="gs-ask-q">{q.question}</p>
      <div aria-live="polite" className="flex flex-col">
        {open && <p className={words(q.answer) > 8 ? 'gs-ask-a is-long' : 'gs-ask-a'}>{q.answer}</p>}
      </div>
      <div className="gs-ask-actions">
        {!open && <button type="button" className="is-main" onClick={() => setOpen(true)}>Show answer</button>}
        {questions.length > 1 && <button type="button" className={open ? 'is-main' : undefined} onClick={next}>Another question</button>}
        <Link href={`/general-studies/articles/${q.slug}`}>Read the note</Link>
      </div>
    </aside>
  );
}
