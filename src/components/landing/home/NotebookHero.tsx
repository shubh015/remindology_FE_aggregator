'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

// One real current-affairs story, shown the way the product treats it:
// mark the page, write the notes, turn the page, answer from memory.
const ARTICLE_HREF = '/current-affairs/0eca7810-74d7-45e7-991e-5b67868b6907';

const PRINTED: { text: string; mark?: number }[] = [
  { text: 'The recommendation comes under ' },
  { text: 'Article 117(3) of the Constitution', mark: 0 },
  { text: ', because the Bill ' },
  { text: 'would need money from the Consolidated Fund of India', mark: 1 },
  { text: '. It only removes a procedural bar. ' },
  { text: 'It does not mean the President or the Government supports the Bill', mark: 2 },
  { text: ', and the Government has not said where it stands. Since Independence, ' },
  { text: "only 14 Private Members' Bills have become law", mark: 3 },
  { text: ', the last of them in 1970.' },
];

const NOTES = [
  'Article 117(3)',
  'Used when a Bill spends from the Consolidated Fund',
  'President must recommend it before a House can pass it',
  'Only 14 passed, last in 1970',
  'Trap: recommending is not supporting',
];

/** Which printed line is marked before each note is written. */
const STEPS: { mark?: number; note: number }[] = [
  { mark: 0, note: 0 }, { mark: 1, note: 1 }, { note: 2 }, { mark: 3, note: 3 }, { mark: 2, note: 4 },
];

const OPTIONS = [
  'The President supports the Bill',
  'The House can now consider and pass it',
  'The Bill has become law',
];
const CORRECT = 1;

const BLUE = '#1B2D72';
const RED = '#B3261E';
const YELLOW = '#F0C800';

function Words({ text }: { text: string }) {
  return text.split(' ').map((w, i) => <span key={i}>{i > 0 && ' '}<span className="nb-word">{w}</span></span>);
}

export function NotebookHero() {
  const book = useRef<HTMLDivElement>(null);
  const pen = useRef<SVGSVGElement>(null);
  const run = useRef(0);
  const [turned, setTurned] = useState(false);
  const [ready, setReady] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);

  const play = useCallback(async () => {
    const root = book.current;
    const nib = pen.current;
    if (!root || !nib) return;
    const me = ++run.current;
    const live = () => run.current === me;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

    root.querySelectorAll('.is-on').forEach((e) => e.classList.remove('is-on'));
    const marks = [...root.querySelectorAll<HTMLElement>('[data-mark]')];
    const notes = [...root.querySelectorAll<HTMLElement>('[data-note]')];
    const loop = root.querySelector('.nb-loop');

    if (still) {
      root.querySelectorAll('.nb-mark, .nb-word, .nb-loop, [data-note]').forEach((e) => e.classList.add('is-on'));
      setReady(true);
      return;
    }

    const moveTo = (x: number, y: number, ms: number) => {
      const b = root.getBoundingClientRect();
      nib.style.transitionDuration = `${ms}ms, 300ms`;
      nib.style.transform = `translate(${x - b.left}px, ${y - b.top}px)`;
    };
    const ink = (colour: string) => nib.style.setProperty('--ink', colour);

    const sweep = async (el: HTMLElement) => {
      const lines = [...el.getClientRects()];
      if (!lines.length) return;
      const total = lines.reduce((n, r) => n + r.width, 0);
      const ms = Math.max(450, total * 1.5);
      ink(YELLOW);
      nib.style.opacity = '1';
      moveTo(lines[0].left, lines[0].bottom - 4, 260);
      await wait(300);
      if (!live()) return;
      el.style.transitionDuration = `${ms}ms`;
      el.classList.add('is-on');
      for (const r of lines) {
        if (r !== lines[0]) moveTo(r.left, r.bottom - 4, 0);
        await wait(16);
        const part = (ms * r.width) / total - 16;
        moveTo(r.right, r.bottom - 4, part);
        await wait(part);
        if (!live()) return;
      }
    };

    const write = async (el: HTMLElement, colour: string) => {
      ink(colour);
      el.classList.add('is-on');
      const words = [...el.querySelectorAll<HTMLElement>('.nb-word')];
      for (const [i, w] of words.entries()) {
        const r = w.getBoundingClientRect();
        if (i === 0) { moveTo(r.left, r.bottom - 8, 280); await wait(300); }
        if (!live()) return;
        w.classList.add('is-on');
        moveTo(r.right, r.bottom - 8, 120);
        await wait(135);
      }
    };

    await wait(900);
    for (const step of STEPS) {
      if (!live()) return;
      if (step.mark !== undefined) await sweep(marks[step.mark]);
      if (!live()) return;
      await wait(120);
      await write(notes[step.note], step.note === 4 ? RED : BLUE);
      await wait(250);
    }
    if (!live()) return;
    loop?.classList.add('is-on');
    nib.style.opacity = '0';
    await wait(900);
    if (live()) setReady(true);
  }, []);

  useEffect(() => {
    const runs = run;
    const id = window.setTimeout(play, 0);
    return () => { window.clearTimeout(id); runs.current++; };
  }, [play]);

  const replay = () => { setTurned(false); setReady(false); setPicked(null); void play(); };
  const turn = () => { if (pen.current) pen.current.style.opacity = '0'; setTurned(true); };

  return (
    <>
      <div ref={book} className={cn('nb-book', turned && 'is-turned')}>
        <div className="nb-page nb-printed">
          <h2>President recommends Private Member&apos;s Bill for consideration</h2>
          <p>
            {PRINTED.map((p, i) => p.mark === undefined
              ? <span key={i}>{p.text}</span>
              : <span key={i} className="nb-mark" data-mark={p.mark}>{p.text}</span>)}
          </p>
        </div>

        <div className="nb-page is-right" inert={!turned}>
          <h2 className="nb-h3">Did it stick?</h2>
          <p className="nb-question">The President recommends a Bill under Article 117(3). What does that tell you?</p>
          {OPTIONS.map((o, i) => (
            <button
              key={o}
              type="button"
              className={cn('nb-option', picked === i && (i === CORRECT ? 'is-correct' : 'is-wrong'))}
              aria-pressed={picked === i}
              onClick={() => setPicked(i)}
            >
              {o}
            </button>
          ))}
          <p className={cn('nb-feedback', picked === CORRECT && 'is-correct')} aria-live="polite">
            {picked === null ? '' : picked === CORRECT
              ? 'It stuck. Now try it with your own chapter.'
              : 'Not quite. Turn back and read the red note.'}
          </p>
        </div>

        <div className="nb-leaf">
          <div className="nb-page is-right nb-notes" inert={turned}>
            <p className="nb-note-title" data-note><Words text={NOTES[0]} /></p>
            <ul>
              {NOTES.slice(1, 4).map((n) => <li key={n} data-note><Words text={n} /></li>)}
            </ul>
            <p className="nb-trap">
              <svg className="nb-loop" viewBox="0 0 360 50" preserveAspectRatio="none" aria-hidden="true">
                <path pathLength={1} d="M14 8C126 0 270 1 354 7C364 20 362 37 350 45C252 53 90 52 7 45C-3 35 -2 15 22 3" />
              </svg>
              <span data-note><Words text={NOTES[4]} /></span>
            </p>
            <button type="button" className={cn('nb-turn', ready && 'is-ready')} onClick={turn}>Test yourself</button>
          </div>
          <div className="nb-page nb-back" inert={!turned}>
            <p className="nb-h2">No peeking.</p>
            <p>Your notes are on the other side of this page. Answer from memory first.</p>
            <button type="button" className="nb-link" onClick={() => setTurned(false)}>Turn back to the notes</button>
          </div>
        </div>

        <div className="nb-rings" aria-hidden="true" />
        <svg ref={pen} className="nb-pen" viewBox="0 0 46 46" aria-hidden="true">
          <path d="M3 43L8 30L34 4a5 5 0 0 1 8 8L16 38Z" fill="var(--ink, #1B2D72)" />
          <path d="M3 43L8 30L16 38Z" fill="#F2D9B0" />
          <path d="M3 43L5 38L8 41Z" fill="#121A36" />
        </svg>
      </div>
      <div className="nb-under">
        <Link href={ARTICLE_HREF}>Read the full article</Link>
        <button type="button" onClick={replay}>Play again</button>
      </div>
    </>
  );
}
