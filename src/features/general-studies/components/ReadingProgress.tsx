'use client';

import { useEffect, useRef, type RefObject } from 'react';

/** Thin line at the top of the window showing how far through `target` the reader is. */
export function ReadingProgress({ target }: { target: RefObject<HTMLElement | null> }) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => {
      const el = target.current;
      if (!el || !bar.current) return;
      const r = el.getBoundingClientRect();
      const distance = Math.max(1, r.height - window.innerHeight + 200);
      const done = Math.min(1, Math.max(0, (120 - r.top) / distance));
      bar.current.style.transform = `scaleX(${done})`;
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [target]);
  return <div ref={bar} className="gs-read-bar" aria-hidden="true" />;
}
