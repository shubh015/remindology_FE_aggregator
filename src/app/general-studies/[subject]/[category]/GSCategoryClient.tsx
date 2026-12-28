'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, AlertCircle, Check, Play, Bookmark } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  useGSSubjects, useGSCategories, useGSCategoryArticles,
} from '@/features/general-studies/hooks/use-general-studies';
import { useStudyProgress } from '@/features/general-studies/hooks/use-study-progress';
import { TopicIcon } from '@/features/general-studies/components/StudyKit';
import { studyOrder, topicHook } from '@/features/general-studies/lib/study';

type Filter = 'all' | 'unread' | 'revise';
// Filters only earn their space once the list is long.
const FILTER_THRESHOLD = 7;

const titleCase = (slug: string) =>
  slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

export function GSCategoryClient({
  subjectName, categoryName, paper,
}: {
  subjectName?: string;
  categoryName?: string;
  paper?: string;
} = {}) {
  const { subject: subjectSlug, category: categorySlug } = useParams<{ subject: string; category: string }>();
  const { data: subjects } = useGSSubjects();
  const { data: categories } = useGSCategories(subjectSlug);
  const { data: articles, isLoading, isError } = useGSCategoryArticles(subjectSlug, categorySlug);
  const hydrated = useHydrated();
  const progress = useStudyProgress();
  const [filter, setFilter] = useState<Filter>('all');

  const subject = subjects?.find((s) => s.slug === subjectSlug);
  const category = categories?.find((c) => c.slug === categorySlug);
  const name = category?.name ?? categoryName ?? titleCase(categorySlug);
  const parent = subject?.name ?? subjectName ?? titleCase(subjectSlug);
  const gsPaper = subject?.gsPaperTag ?? paper;

  const ordered = useMemo(() => studyOrder(articles ?? []), [articles]);
  const isRead = (slug: string) => hydrated && progress.isRead(slug);
  const isRevise = (slug: string) => hydrated && progress.isRevise(slug);
  const readCount = ordered.filter((a) => isRead(a.slug)).length;
  const totalMins = ordered.reduce((n, a) => n + (a.readTimeMins || 0), 0);
  const nextIdx = ordered.findIndex((a) => !isRead(a.slug));
  const next = nextIdx >= 0 ? ordered[nextIdx] : undefined;
  const allDone = ordered.length > 0 && readCount === ordered.length;
  const pct = ordered.length ? Math.round((readCount / ordered.length) * 100) : 0;

  const visible = ordered
    .map((a, i) => ({ a, n: i + 1 }))
    .filter(({ a }) => filter === 'all' || (filter === 'unread' ? !isRead(a.slug) : isRevise(a.slug)));

  return (
    <div className="gs-study">

      {/* ── Header: what this is, how long, how far along ── */}
      <section className="ks-container pt-8 pb-8">
        <Link href={`/general-studies/${subjectSlug}`} className="gs-back mb-5">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {parent}
        </Link>

        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <div>
            <h1 className="gs-title">{name}</h1>
            <p className="gs-meta mt-2">
              {gsPaper && <span>{gsPaper}</span>}
              {ordered.length > 0 && <span>{ordered.length} topics</span>}
              {totalMins > 0 && <span>{totalMins} min in all</span>}
            </p>
          </div>
        </div>

        {ordered.length > 0 && (
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
            <div className="gs-progress w-full max-w-sm" role="progressbar" aria-valuemin={0} aria-valuemax={ordered.length} aria-valuenow={readCount} aria-label="Topics done">
              <div className="gs-progress-track"><div className="gs-progress-fill" style={{ width: `${pct}%` }} /></div>
              <span className="gs-progress-label">{readCount} of {ordered.length} done</span>
            </div>
            {next ? (
              <Link href={`/general-studies/articles/${next.slug}`} className="btn-ink btn-sm gap-1.5">
                {readCount === 0 ? 'Start here' : `Continue: Topic ${nextIdx + 1}`}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : allDone ? (
              <span className="gs-hand-label m-0!">All done — revise the bookmarked ones</span>
            ) : null}
          </div>
        )}
      </section>

      {/* ── Study path ── */}
      <section className="ks-container pb-16">
        <div className="chalk-reading max-w-[880px]">
          {ordered.length >= FILTER_THRESHOLD && (
            <div className="gs-filters" role="group" aria-label="Filter topics">
              {([['all', 'All'], ['unread', 'Not read'], ['revise', 'To revise']] as const).map(([id, label]) => (
                <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>
              ))}
            </div>
          )}

          {isLoading ? (
            <ol className="gs-path">
              {[1, 2, 3, 4].map((i) => (
                <li key={i} className="gs-row">
                  <span className="gs-step">{i}</span>
                  <span className="flex-1 space-y-2">
                    <Skeleton className="h-5 w-2/3 rounded-[2px] bg-white/10" />
                    <Skeleton className="h-4 w-1/2 rounded-[2px] bg-white/5" />
                  </span>
                </li>
              ))}
            </ol>
          ) : isError ? (
            <div className="flex items-center gap-2 p-2 text-[#F4A6A6]">
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Could not load topics. Please try again later.
            </div>
          ) : ordered.length > 0 ? (
            <>
              <ol className="gs-path">
                {visible.map(({ a, n }) => {
                  const read = isRead(a.slug);
                  const isNext = a.slug === next?.slug && readCount > 0;
                  const first = a.slug === next?.slug && readCount === 0;
                  return (
                    <li key={a.id}>
                      <Link
                        href={`/general-studies/articles/${a.slug}`}
                        className={cn('gs-row', read && 'is-read', (isNext || first) && 'is-next')}
                      >
                        <span className="gs-step" aria-hidden="true">
                          {read ? <Check className="h-4 w-4" strokeWidth={3} /> : (isNext || first) ? <Play className="h-3.5 w-3.5 fill-current" /> : n}
                        </span>
                        <TopicIcon title={a.title} className="hidden sm:inline-flex" />
                        <span className="min-w-0 flex-1">
                          <span className="gs-row-title">
                            <span className="sr-only">Topic {n}{read ? ', done' : ''}: </span>
                            {a.title}
                          </span>
                          <span className="gs-row-hook">{topicHook(a)}</span>
                        </span>
                        <span className="gs-row-side">
                          {first && <span className="gs-badge">Start here</span>}
                          {isNext && <span className="gs-badge">Next</span>}
                          {isRevise(a.slug) && <Bookmark className="h-3.5 w-3.5 fill-current text-[var(--chalk-yellow)]" aria-label="Saved to revision" />}
                          {a.readTimeMins > 0 && <span className="gs-row-min">{a.readTimeMins} min</span>}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
              {visible.length === 0 && (
                <p className="gs-tip text-center py-6 m-0">Nothing here yet.</p>
              )}

              <Link href="/daily-challenge" className="gs-finish">
                <span className="gs-hand-label m-0!">
                  {allDone ? `Finished all ${ordered.length}?` : `After all ${ordered.length} topics`}
                </span>
                <span className="flex items-center gap-1.5 font-semibold text-white">
                  Test yourself with daily MCQs<ArrowRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </Link>
            </>
          ) : (
            <div className="flex flex-col items-center gap-3 py-10 text-center">
              <TopicIcon title={name} />
              <p className="gs-row-title m-0">{name} notes are on the way</p>
              <p className="gs-hand-label m-0! max-w-sm">
                Topics will appear here as a numbered study path, with your progress.
              </p>
              <Link href={`/general-studies/${subjectSlug}`} className="btn-outline btn-sm gap-1.5 mt-2">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                Browse {parent}
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
