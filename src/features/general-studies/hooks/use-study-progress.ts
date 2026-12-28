'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * Per-device study progress for GS articles: which ones are read, which are
 * marked for revision, and the preferred reading mode. Kept in localStorage so
 * it works for visitors too; the topic page and the article page share it.
 */

export type StudyMode = 'quick' | 'full';

interface StudyProgress {
  read: Record<string, string>;
  revise: Record<string, string>;
  mode: StudyMode;
}

const KEY = 'remindology-gs-progress';
const EMPTY: StudyProgress = { read: {}, revise: {}, mode: 'full' };

let cache: StudyProgress | null = null;
const listeners = new Set<() => void>();

function load(): StudyProgress {
  if (cache) return cache;
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage.getItem(KEY) : null;
    const parsed = raw ? (JSON.parse(raw) as Partial<StudyProgress>) : {};
    cache = {
      read: parsed.read ?? {},
      revise: parsed.revise ?? {},
      mode: parsed.mode === 'quick' ? 'quick' : 'full',
    };
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function save(next: StudyProgress) {
  cache = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Private mode / quota — progress just won't persist.
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { cache = null; listener(); }
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function useStudyProgress() {
  // Server snapshot is empty, so SSR and the first client render agree.
  const state = useSyncExternalStore(subscribe, load, () => EMPTY);

  const markRead = useCallback((slug: string) => {
    const cur = load();
    if (cur.read[slug]) return;
    save({ ...cur, read: { ...cur.read, [slug]: new Date().toISOString() } });
  }, []);

  const toggleRevise = useCallback((slug: string) => {
    const cur = load();
    const revise = { ...cur.revise };
    if (revise[slug]) delete revise[slug];
    else revise[slug] = new Date().toISOString();
    save({ ...cur, revise });
  }, []);

  const setMode = useCallback((mode: StudyMode) => save({ ...load(), mode }), []);

  return {
    mode: state.mode,
    isRead: (slug: string) => !!state.read[slug],
    isRevise: (slug: string) => !!state.revise[slug],
    markRead,
    toggleRevise,
    setMode,
  };
}
