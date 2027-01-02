'use client';

import { Fragment, isValidElement, useState, type ReactNode } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '@/lib/utils';
import {
  isPracticeHeading, isRevisionHeading, practiceItems, recallFacts, splitByH2,
  type PracticeItem, type RecallFact,
} from '../lib/raw-note';

/** Plain text of rendered Markdown children. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

/** Bold the "Term:" that opens a list item, so a page can be scanned by its terms. */
function withLeadTerm(children: ReactNode): ReactNode {
  const parts = Array.isArray(children) ? children : [children];
  const [first, ...rest] = parts;
  if (typeof first !== 'string') return children;
  const k = first.indexOf(': ');
  if (k < 2 || k > 62) return children;
  return <><strong className="gs-term">{first.slice(0, k + 1)}</strong>{first.slice(k + 1)}{rest.map((r, i) => <Fragment key={i}>{r}</Fragment>)}</>;
}

const MD: Components = {
  li: ({ children }) => <li>{withLeadTerm(children)}</li>,
  p: ({ children }) => {
    const text = textOf(children);
    const cls = /^reference:/i.test(text) ? 'gs-ref' : /^why this matters:/i.test(text) ? 'gs-why' : undefined;
    return <p className={cls}>{children}</p>;
  },
};

/** One-line facts that can be covered with the marker and uncovered one at a time. */
function RecallList({ facts }: { facts: RecallFact[] }) {
  const [testing, setTesting] = useState(false);
  const [shown, setShown] = useState<Set<number>>(() => new Set());
  const toggle = () => { setTesting((t) => !t); setShown(new Set()); };
  const show = (i: number) => setShown((prev) => new Set(prev).add(i));

  return (
    <>
      <p>
        <button type="button" className="gs-link-btn" aria-pressed={testing} onClick={toggle}>
          {testing ? 'Show all answers' : 'Hide the answers and test yourself'}
        </button>
      </p>
      <ul>
        {facts.map((f, i) => {
          const hidden = testing && !!f.term && !shown.has(i);
          return (
            <li key={i}>
              {f.term && <><strong className="gs-term">{f.term}</strong>{' '}</>}
              {hidden ? (
                <button type="button" className="gs-cover is-hidden" aria-label={`Show the answer for ${f.term}`} onClick={() => show(i)}>
                  {f.text}
                </button>
              ) : (
                <span className={cn(f.term && 'gs-cover')}>{f.text}</span>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}

function HiddenAnswer({ answer }: { answer: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div aria-live="polite">
      {open
        ? <span className="gs-answer">{answer}</span>
        : <button type="button" className="gs-link-btn" onClick={() => setOpen(true)}>Show answer</button>}
    </div>
  );
}

function PracticeList({ items }: { items: PracticeItem[] }) {
  return (
    <ol>
      {items.map((q, i) => (
        <li key={i}>
          {q.question}
          {q.answer && <HiddenAnswer answer={q.answer} />}
        </li>
      ))}
    </ol>
  );
}

/** A note published without AI analysis: its Markdown, with the self-test sections made interactive. */
export function RawNote({ markdown, idFor }: { markdown: string; idFor: (heading: string) => string }) {
  return (
    <div className="doc-prose">
      {splitByH2(markdown).map((s, i) => {
        const facts = isRevisionHeading(s.heading) ? recallFacts(s.body) : null;
        const practice = isPracticeHeading(s.heading) ? practiceItems(s.body) : null;
        return (
          <Fragment key={i}>
            {s.heading !== null && <h2 id={idFor(s.heading)}>{s.heading}</h2>}
            {facts ? <RecallList facts={facts} />
              : practice ? <PracticeList items={practice} />
              : <ReactMarkdown remarkPlugins={[remarkGfm]} components={MD}>{s.body}</ReactMarkdown>}
          </Fragment>
        );
      })}
    </div>
  );
}
