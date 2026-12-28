'use client';

import { createElement, useMemo, useState } from 'react';
import {
  Axe, BookOpen, Coins, Crown, Globe, Landmark, Scale, ScrollText, Ship, Swords, Wheat,
  Factory, Flag, Flame, Castle, TrainFront, Vote, Check, X, Eye, RotateCcw, type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { getGSIcon } from './gs-icons';
import type { EraIconKey } from '../lib/catalog';
import {
  highlight, toFacts, type QuickCheckItem, type TopicIconKey, topicIcon,
} from '../lib/study';

// ── Highlighted text ─────────────────────────────────────────────

/** Names in bold chalk white, dates in yellow — yellow means "must remember". */
export function StudyText({ text }: { text: string }) {
  const segments = useMemo(() => highlight(text), [text]);
  return (
    <>
      {segments.map((s, i) =>
        s.kind === 'date' ? <mark key={i} className="gs-date">{s.text}</mark>
        : s.kind === 'name' ? <strong key={i} className="gs-name">{s.text}</strong>
        : <span key={i}>{s.text}</span>,
      )}
    </>
  );
}

/** One fact per line; packed lists become indented sub-lines. */
export function FactList({ texts, className }: { texts: string[]; className?: string }) {
  const facts = useMemo(() => texts.flatMap(toFacts), [texts]);
  return (
    <ul className={cn('gs-facts', className)}>
      {facts.map((f, i) => (
        <li key={i}>
          <StudyText text={f.text} />
          {f.items && (
            <ul className="gs-subfacts">
              {f.items.map((it, j) => <li key={j}><StudyText text={it} /></li>)}
            </ul>
          )}
        </li>
      ))}
    </ul>
  );
}

/** A paragraph shown as short lines, one sentence or clause each. */
export function FactLines({ text }: { text: string }) {
  const facts = useMemo(() => toFacts(text), [text]);
  return (
    <div className="gs-lines">
      {facts.map((f, i) => (
        <p key={i}>
          <StudyText text={f.text} />
          {f.items && (
            <span className="gs-subfacts block">
              {f.items.map((it, j) => <span key={j} className="block"><StudyText text={it} /></span>)}
            </span>
          )}
        </p>
      ))}
    </div>
  );
}

// ── Reveal card ──────────────────────────────────────────────────

export function RevealCard({
  question, answer, label, defaultOpen = false, className,
}: {
  question: string;
  answer: string;
  label?: string;
  defaultOpen?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className={cn('gs-reveal', open && 'is-open', className)}>
      {label && <p className="gs-hand-label">{label}</p>}
      <div className="flex items-start justify-between gap-4">
        <p className="gs-reveal-q">{question}</p>
        {!open && (
          <button type="button" className="gs-reveal-btn" onClick={() => setOpen(true)}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />Reveal
          </button>
        )}
      </div>
      {open && (
        <p className="gs-reveal-a">
          <StudyText text={answer} />
        </p>
      )}
    </div>
  );
}

// ── Quick check ──────────────────────────────────────────────────

export function QuickCheck({
  items, onComplete,
}: {
  items: QuickCheckItem[];
  onComplete?: (score: number) => void;
}) {
  const [picked, setPicked] = useState<Record<number, string>>({});
  const answered = Object.keys(picked).length;
  const score = items.reduce((n, q, i) => n + (picked[i] === q.answer ? 1 : 0), 0);
  const done = answered === items.length;

  const pick = (i: number, opt: string) => {
    if (picked[i]) return;
    const next = { ...picked, [i]: opt };
    setPicked(next);
    if (Object.keys(next).length === items.length) {
      const s = items.reduce((n, q, k) => n + (next[k] === q.answer ? 1 : 0), 0);
      onComplete?.(s);
    }
  };

  return (
    <div className="grid gap-4">
      {items.map((q, i) => (
        <div key={i} className="gs-mcq" role="group" aria-labelledby={`gs-mcq-${i}`}>
          <p id={`gs-mcq-${i}`} className="gs-mcq-q">
            <span className="gs-mcq-num">{i + 1}</span>
            <span>{q.question}</span>
          </p>
          <div className="grid grid-cols-2 gap-2 mt-3">
            {q.options.map((opt) => {
              const chosen = picked[i] === opt;
              const reveal = !!picked[i];
              const correct = opt === q.answer;
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={reveal}
                  onClick={() => pick(i, opt)}
                  aria-pressed={chosen}
                  className={cn(
                    'gs-mcq-opt',
                    reveal && correct && 'is-correct',
                    reveal && chosen && !correct && 'is-wrong',
                  )}
                >
                  {reveal && correct && <Check className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {reveal && chosen && !correct && <X className="h-4 w-4 shrink-0" aria-hidden="true" />}
                  {opt}
                </button>
              );
            })}
          </div>
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 flex-wrap" aria-live="polite">
        <p className="gs-hand-label m-0!">
          {done
            ? score === items.length ? `${score} / ${items.length} — perfect recall!` : `${score} / ${items.length} — revisit the yellow dates above`
            : `${answered} of ${items.length} answered`}
        </p>
        {done && (
          <button type="button" className="btn-outline btn-sm gap-1.5" onClick={() => setPicked({})}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />Try again
          </button>
        )}
      </div>
    </div>
  );
}

// ── Topic icon ───────────────────────────────────────────────────

const ICONS: Record<TopicIconKey, LucideIcon> = {
  coins: Coins, scroll: ScrollText, axe: Axe, wheat: Wheat, landmark: Landmark,
  crown: Crown, swords: Swords, ship: Ship, scale: Scale, globe: Globe,
  flame: Flame, flag: Flag, factory: Factory, book: BookOpen,
};

export function TopicIcon({ title, className }: { title: string; className?: string }) {
  const Icon = ICONS[topicIcon(title)];
  return (
    <span className={cn('gs-topic-icon', className)} aria-hidden="true">
      <Icon strokeWidth={1.6} />
    </span>
  );
}

const ERA_ICONS: Record<EraIconKey, LucideIcon> = {
  coins: Coins, castle: Castle, train: TrainFront, vote: Vote, globe: Globe,
};

export function EraIcon({ icon, className }: { icon: EraIconKey; className?: string }) {
  const Icon = ERA_ICONS[icon];
  return (
    <span className={cn('gs-topic-icon', className)} aria-hidden="true">
      <Icon strokeWidth={1.6} />
    </span>
  );
}

const SUBJECT_ICONS: Record<string, LucideIcon> = { history: Crown, polity: Scale };

export function SubjectIcon({ slug, name, className }: { slug: string; name: string; className?: string }) {
  // Looked up, not created — createElement keeps the compiler rule happy.
  const icon = SUBJECT_ICONS[slug] ?? getGSIcon(slug || name);
  return (
    <span className={cn('gs-topic-icon', className)} aria-hidden="true">
      {createElement(icon, { strokeWidth: 1.6 })}
    </span>
  );
}
