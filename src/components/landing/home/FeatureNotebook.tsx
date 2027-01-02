'use client';

import { useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { useGSCatalog } from '@/features/general-studies/hooks/use-gs-catalog';
import { totalMinutes } from '@/features/general-studies/lib/catalog';

const delay = (s: number, extra?: CSSProperties) => ({ animationDelay: `${s}s`, ...extra });

const KIT = [
  ['Summary', 'Inclusive growth, digital public infrastructure and climate finance, under one theme.'],
  ['Notes', 'Theme: One Earth, One Family, One Future'],
  ['MCQs', 'Which theme did India choose for its G20 Presidency?'],
  ['Key topics', 'Digital public infrastructure, climate finance, Global South'],
];

function StudyKitDemo() {
  return (
    <div className="nb-deal">
      {KIT.map(([title, text], i) => (
        <div key={title} style={delay(i * 0.13, { '--from': `${-i * 110}px` } as CSSProperties)}>
          <b>{title}</b>
          <p>{text}</p>
        </div>
      ))}
    </div>
  );
}

/** What is ready, read from the live catalogue so it never goes out of date. */
function GeneralStudiesDemo() {
  const { catalog, isLoading } = useGSCatalog();
  const live = catalog.filter((c) => c.live);
  const next = catalog.filter((c) => !c.live).map((c) => c.subject.name);
  return (
    <div className="nb-sheet">
      {live.length === 0 && <p>{isLoading ? 'Checking which subjects are ready.' : 'Short notes, one small topic at a time.'}</p>}
      {live.slice(0, 3).map(({ subject, articles }) => (
        <div key={subject.id} className="nb-shelf">
          <p><b>{subject.name}</b>: {articles.length} topic{articles.length === 1 ? '' : 's'}, {totalMinutes(articles)} minutes in all</p>
          <div aria-hidden="true">
            {articles.slice(0, 22).map((a, i) => <i key={a.id} style={delay(0.15 + i * 0.07)} />)}
          </div>
        </div>
      ))}
      {next.length > 0 && <p>Coming next: {next.slice(0, 4).join(', ')}{next.length > 4 && ' and more'}. You can vote for what comes first.</p>}
    </div>
  );
}

const STATES = ['Maharashtra', 'Rajasthan', 'Punjab', 'Tamil Nadu'];
const ANSWER = 'Rajasthan';

function DailyChallengeDemo() {
  const [picked, setPicked] = useState<string | null>(null);
  return (
    <div className="nb-sheet">
      <p className="font-semibold text-ink">Panchayati Raj was first implemented in which Indian state in 1959?</p>
      <div className="grid sm:grid-cols-2 gap-x-2.5">
        {STATES.map((s) => (
          <button
            key={s}
            type="button"
            className={cn('nb-option', picked === s && (s === ANSWER ? 'is-correct' : 'is-wrong'))}
            aria-pressed={picked === s}
            onClick={() => setPicked(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <p className={cn('nb-feedback is-short', picked === ANSWER && 'is-correct')} aria-live="polite">
        {picked === null ? 'Try it.' : picked === ANSWER ? 'Correct. Rajasthan was first.' : 'Not this one. Try again.'}
      </p>
    </div>
  );
}

function AnswerFeedbackDemo() {
  return (
    <div className="nb-sheet">
      <p className="nb-handwriting">
        The Directive Principles are contained in Part IV of the Constitution.{' '}
        <span className="nb-flag">They are non-justiciable in nature, meaning courts cannot enforce them directly.</span>
      </p>
      <p className="nb-remark">Textbook line. Add an example of your own here.</p>
    </div>
  );
}

const ZONES: [string, number][] = [['Polity', 88], ['History', 74], ['Environment', 52], ['Economy', 30]];

function WeakZonesDemo() {
  return (
    <div className="nb-sheet">
      <div className="nb-zones">
        {ZONES.map(([name, width], i) => (
          <div key={name}><b>{name}</b><i style={delay(i * 0.12, { width: `${width}%` })} /></div>
        ))}
      </div>
      <p className="nb-remark">Start with Economy today.</p>
    </div>
  );
}

interface Feature {
  id: string;
  tab: string;
  title: string;
  demo: ReactNode;
  status: string;
  href: string;
  cta: string;
}

const FEATURES: Feature[] = [
  { id: 'kit', tab: 'Study kit', title: 'Paste a chapter, get four things back', demo: <StudyKitDemo />, status: 'Free account, up to 10 uploads a month', href: '/signup', cta: 'Start free' },
  { id: 'gs', tab: 'General Studies', title: 'GS notes you can finish in one sitting', demo: <GeneralStudiesDemo />, status: 'Ready to read now', href: '/general-studies', cta: 'Open General Studies' },
  { id: 'daily', tab: 'Daily challenge', title: 'Five questions every morning', demo: <DailyChallengeDemo />, status: 'Free account', href: '/signup', cta: 'Start free' },
  { id: 'answers', tab: 'Answer feedback', title: 'Find out which lines need your own thinking', demo: <AnswerFeedbackDemo />, status: 'Example. Coming with Pro', href: '/signup', cta: 'Start with free' },
  { id: 'zones', tab: 'Weak zones', title: 'See where you keep losing marks', demo: <WeakZonesDemo />, status: 'Example. Coming with Pro', href: '/signup', cta: 'Start with free' },
];

const STEP: Record<string, number> = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };

/** Index tabs on the left, the matching page of the notebook on the right. */
export function FeatureNotebook() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const feature = FEATURES[active];

  const onKeyDown = (e: KeyboardEvent) => {
    const step = STEP[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (active + step + FEATURES.length) % FEATURES.length;
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="nb-index">
      <div role="tablist" aria-label="What's inside" onKeyDown={onKeyDown}>
        {FEATURES.map((f, i) => (
          <button
            key={f.id}
            ref={(el) => { tabs.current[i] = el; }}
            type="button"
            role="tab"
            id={`nb-tab-${f.id}`}
            aria-selected={i === active}
            aria-controls="nb-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => setActive(i)}
          >
            {f.tab}
          </button>
        ))}
      </div>
      <div key={feature.id} id="nb-panel" role="tabpanel" aria-labelledby={`nb-tab-${feature.id}`} className="nb-panel">
        <h3 className="nb-h3">{feature.title}</h3>
        {feature.demo}
        <p className="nb-status"><span>{feature.status}</span><Link href={feature.href}>{feature.cta}</Link></p>
      </div>
    </div>
  );
}
