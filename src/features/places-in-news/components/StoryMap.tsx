'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Minus, Pause, Play, Plus } from 'lucide-react';
import type { PlaceInNews } from '@/types/features';
import { CATEGORY_CONFIG, categoryGlyphSvg } from '../category-config';
import { StoryMapEngine, nearIndia, type PinNode, type SceneShape } from '../lib/story-map-engine';
import { INDIA_VIEW, MAP_STORIES, type LngLat, type MapPin, type MapView } from '../map-stories';
import { dedupePlaces, geoFor } from '../place-geo';
import './story-map.css';

interface Step {
  key: string;
  tick: string;
  title: string;
  text: string;
  view: MapView;
  /** Listed in the card. A null position means we could not place it on the map. */
  listed: (Omit<MapPin, 'at'> & { at: LngLat | null })[];
  pins: { pin: MapPin; fresh: boolean }[];
  shapes: SceneShape[];
}
interface Chapter { id: string; name: string; steps: Step[] }

const QUERY = '(prefers-reduced-motion: reduce)';
const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia(QUERY);
  mq.addEventListener('change', cb);
  return () => mq.removeEventListener('change', cb);
};

/** India, widened just enough to hold every pin of the day. */
function viewFor(points: LngLat[]): MapView {
  const view: MapView = [...INDIA_VIEW];
  const outside = points.filter(([x, y]) => x < INDIA_VIEW[0] || x > INDIA_VIEW[2] || y < INDIA_VIEW[1] || y > INDIA_VIEW[3]);
  for (const [x, y] of outside) {
    view[0] = Math.min(view[0], x - 12);
    view[1] = Math.max(-60, Math.min(view[1], y - 8));
    view[2] = Math.max(view[2], x + 12);
    view[3] = Math.min(70, Math.max(view[3], y + 8));
  }
  return view;
}

function newsChapter(places: PlaceInNews[]): Chapter {
  const days = new Map<string, PlaceInNews[]>();
  for (const p of dedupePlaces(places)) days.set(p.newsDate, [...(days.get(p.newsDate) ?? []), p]);
  const steps = [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]): Step => {
    const listed = items.map((p): Step['listed'][number] => {
      const geo = geoFor(p);
      return { id: p.id, name: p.name, category: p.category, note: p.context, articleId: p.currentAffairId, span: geo?.span, at: geo ? ([nearIndia(geo.lng), geo.lat] as LngLat) : null };
    });
    const pins = listed.filter((p): p is MapPin => p.at !== null);
    const d = new Date(`${date}T00:00:00`);
    return {
      key: date,
      tick: String(d.getDate()),
      title: d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' }),
      text: items.length === 1 ? '1 place in the news.' : `${items.length} places in the news. Choose one to fly there.`,
      view: viewFor(pins.map((p) => p.at)),
      listed,
      pins: pins.map((pin) => ({ pin, fresh: true })),
      shapes: [],
    };
  });
  return { id: 'news', name: 'Day by day', steps };
}

const STORY_CHAPTERS: Chapter[] = MAP_STORIES.map((story) => ({
  id: story.id,
  name: story.name,
  steps: story.steps.map((step, i) => {
    const sofar = story.steps.slice(0, i + 1);
    return {
      key: `${story.id}-${i}`,
      tick: String(i + 1),
      title: step.title,
      text: step.text,
      view: step.view,
      listed: step.pins ?? [],
      pins: sofar.flatMap((s) => (s.pins ?? []).map((pin) => ({ pin, fresh: s === step }))),
      shapes: [
        ...sofar.flatMap((s) => (s.shapes ?? []).map((shape) => ({ shape, fresh: s === step }))),
        ...(step.only ?? []).map((shape) => ({ shape, fresh: true })),
      ],
    };
  }),
}));

/** Animated places map: a day-by-day news timeline plus short explainers. */
export function StoryMap({ places }: { places: PlaceInNews[] }) {
  const calm = useSyncExternalStore(subscribeMotion, () => window.matchMedia(QUERY).matches, () => false);
  const chapters = useMemo(() => {
    const news = newsChapter(places);
    return news.steps.length ? [news, ...STORY_CHAPTERS] : STORY_CHAPTERS;
  }, [places]);

  const [chapterId, setChapterId] = useState(chapters[0].id);
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hoverId, setHoverId] = useState<string | null>(null);
  const [terrain, setTerrain] = useState(true);
  const [inView, setInView] = useState(false);
  const [failed, setFailed] = useState(false);

  const chapterIndex = Math.max(0, chapters.findIndex((c) => c.id === chapterId));
  const chapter = chapters[chapterIndex];
  const index = Math.min(stepIndex, chapter.steps.length - 1);
  const step = chapter.steps[index];
  const isLast = index === chapter.steps.length - 1;

  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<StoryMapEngine | null>(null);
  const pinEls = useRef(new Map<string, HTMLDivElement>());
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const engine = new StoryMapEngine(canvasRef.current!, calm, () => setPlaying(false), () => setFailed(true));
    engineRef.current = engine;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.35 });
    io.observe(rootRef.current!);
    return () => { io.disconnect(); engine.destroy(); engineRef.current = null; };
  }, [calm]);

  useEffect(() => {
    const nodes = step.pins.flatMap(({ pin }): PinNode[] => {
      const el = pinEls.current.get(pin.id);
      return el ? [{ el, label: el.querySelector<HTMLElement>('.pm-label')!, at: pin.at }] : [];
    });
    engineRef.current?.setScene(step.view, step.shapes, nodes);
    cardRef.current?.scrollTo({ top: 0 });
  }, [step, calm]);

  useEffect(() => { engineRef.current?.setTerrain(terrain); }, [terrain, calm]);

  const goTo = (next: number, play = playing) => { setStepIndex(next); setActiveId(null); setHoverId(null); setPlaying(play); };
  const openChapter = (id: string) => { setChapterId(id); goTo(0, true); };
  const next = () => {
    if (!isLast) goTo(index + 1);
    else openChapter(chapters[(chapterIndex + 1) % chapters.length].id);
  };
  const togglePlay = () => {
    if (playing) setPlaying(false);
    else goTo(isLast ? 0 : index, true);
  };
  const focusPlace = (pin: { id: string; at: LngLat | null; span?: number }) => {
    if (!pin.at) return;
    const s = pin.span ?? 3.5;
    setPlaying(false);
    setActiveId(pin.id);
    engineRef.current?.flyTo([pin.at[0] - s, pin.at[1] - s * 0.7, pin.at[0] + s, pin.at[1] + s * 0.7]);
  };
  const zoom = (factor: number) => { setPlaying(false); engineRef.current?.zoom(factor); };

  const seconds = chapter.id === 'news' ? 4 + step.listed.length * 1.2 : 7.5;

  return (
    <div className="pm-map" ref={rootRef}>
      <div className="pm-stage">
        <canvas ref={canvasRef} className="pm-canvas" role="img" aria-label={`Map. ${step.title}. ${step.text}`} />
        <div className="pm-pins">
          {step.pins.map(({ pin, fresh }, i) => (
            <div
              key={`${step.key}-${pin.id}`}
              ref={(el) => { if (el) pinEls.current.set(pin.id, el); return () => { if (pinEls.current.get(pin.id) === el) pinEls.current.delete(pin.id); }; }}
              className={fresh ? 'pm-pin pm-pin-new' : 'pm-pin'}
              data-active={pin.id === activeId || pin.id === hoverId}
              style={{ '--pin': CATEGORY_CONFIG[pin.category].pin, '--wait': `${1 + Math.min(i, 8) * 0.25}s` } as React.CSSProperties}
            >
              <button type="button" onClick={() => focusPlace(pin)} aria-label={`Zoom to ${pin.name}`}>
                <svg viewBox="0 0 30 38" aria-hidden="true"><path d="M15 37C7 26 2 21 2 14a13 13 0 0 1 26 0c0 7-5 12-13 23z" /><circle cx="15" cy="14" r="8" /></svg>
                <span className="pm-glyph" dangerouslySetInnerHTML={{ __html: categoryGlyphSvg(pin.category, 10, CATEGORY_CONFIG[pin.category].pin) }} />
              </button>
              <span className="pm-label" aria-hidden="true">{pin.name}</span>
            </div>
          ))}
        </div>

        <div className="pm-chapters" role="group" aria-label="Map stories">
          {chapters.map((c) => (
            <button key={c.id} type="button" aria-pressed={c === chapter} onClick={() => openChapter(c.id)}>{c.name}</button>
          ))}
        </div>

        <div className="pm-tools">
          <button type="button" onClick={() => zoom(0.55)} aria-label="Zoom in"><Plus size={18} /></button>
          <button type="button" onClick={() => zoom(1.8)} aria-label="Zoom out"><Minus size={18} /></button>
          <button type="button" className="pm-look" onClick={() => setTerrain((t) => !t)}>{terrain ? 'Plain map' : 'Terrain map'}</button>
        </div>
        {terrain && <p className="pm-credit">Tiles © Esri, US National Park Service</p>}
      </div>

      <div className="pm-card" ref={cardRef}>
        <h2>{step.title}</h2>
        <p>{step.text}</p>
        {failed && <p role="alert">Borders and rivers could not load. Reload the page to try again.</p>}
        <ul>
          {step.listed.map((p) => (
            <li key={p.id} data-active={p.id === activeId}>
              <button
                type="button"
                disabled={!p.at}
                onClick={() => focusPlace(p)}
                onMouseEnter={() => setHoverId(p.id)}
                onMouseLeave={() => setHoverId(null)}
              >
                <span className="pm-key" title={CATEGORY_CONFIG[p.category].label} dangerouslySetInnerHTML={{ __html: categoryGlyphSvg(p.category, 12, CATEGORY_CONFIG[p.category].pin) }} />
                <span>
                  <strong>{p.name}</strong>
                  <small>{p.note}</small>
                  {!p.at && <small>Not on the map yet</small>}
                </span>
              </button>
              {p.articleId && <Link href={`/current-affairs/${p.articleId}`} aria-label={`Read the article on ${p.name}`}>Read the article</Link>}
            </li>
          ))}
        </ul>
      </div>

      <div className="pm-bar">
        {!calm && (
          <button type="button" className="pm-play" onClick={togglePlay}>
            {playing ? <Pause size={16} /> : <Play size={16} />}{playing ? 'Pause' : 'Play'}
          </button>
        )}
        <div className="pm-ticks">
          {chapter.steps.map((s, i) => (
            <button key={s.key} type="button" onClick={() => goTo(i, false)} aria-label={s.title} aria-current={i === index ? 'step' : undefined}>
              <span className="pm-track">
                {i < index && <i />}
                {i === index && (playing && !calm
                  ? <i
                      key={`${s.key}-run`}
                      className="pm-run"
                      style={{ animationDuration: `${seconds}s`, animationPlayState: inView ? 'running' : 'paused' }}
                      onAnimationEnd={() => (isLast ? setPlaying(false) : goTo(index + 1, true))}
                    />
                  : <i />)}
              </span>
              {s.tick}
            </button>
          ))}
        </div>
        <button type="button" onClick={next}>{isLast ? 'Next story' : 'Next'}</button>
      </div>
    </div>
  );
}

export default StoryMap;
