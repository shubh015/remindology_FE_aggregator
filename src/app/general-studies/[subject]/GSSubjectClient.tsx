'use client';

import { useMemo, useSyncExternalStore } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, AlertCircle, Mail } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  useGSSubjects, useGSCategories, useGSSubjectArticles,
} from '@/features/general-studies/hooks/use-general-studies';
import { useGSCatalog } from '@/features/general-studies/hooks/use-gs-catalog';
import { useStudyProgress } from '@/features/general-studies/hooks/use-study-progress';
import { StudyPathView } from '@/features/general-studies/components/StudyPathView';
import { EraIcon, SubjectIcon } from '@/features/general-studies/components/StudyKit';
import {
  buildPaths, eraInfo, notifyHref, totalMinutes, type StudyPath,
} from '@/features/general-studies/lib/catalog';

const titleCase = (slug: string) =>
  slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function EraNode({ path, isRead }: { path: StudyPath; isRead: (slug: string) => boolean }) {
  const era = eraInfo(path.categorySlug ?? path.name, path.name);
  const n = path.articles.length;
  const ready = n > 0;
  const done = path.articles.filter((a) => isRead(a.slug)).length;
  const nextIdx = path.articles.findIndex((a) => !isRead(a.slug));
  const pct = n ? Math.round((done / n) * 100) : 0;

  return (
    <li className={cn('gs-era', ready && 'is-ready')}>
      <span className="gs-era-dot" aria-hidden="true" />
      <div className="gs-era-card">
        <div className="gs-era-head">
          <span className="gs-era-label">{era.label}</span>
          {era.span && <span className="gs-era-span">{era.span}</span>}
          <span className={ready ? 'gs-badge' : 'gs-soon'}>{ready ? 'Ready' : 'On the way'}</span>
        </div>

        <div className="flex items-start gap-4 mt-3">
          <EraIcon icon={era.icon} className="hidden sm:inline-flex" />
          <div className="min-w-0 flex-1">
            {ready ? (
              <Link href={path.href} className="gs-era-q is-link">
                {era.question}<span className="sr-only"> — open {path.name}</span>
              </Link>
            ) : (
              <p className="gs-era-q m-0">{era.question}</p>
            )}

            {ready ? (
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-3">
                <p className="gs-meta">
                  <span>{n} topic{n === 1 ? '' : 's'}</span>
                  <span>{totalMinutes(path.articles)} min</span>
                </p>
                {done > 0 && (
                  <div className="gs-progress flex-1 min-w-[160px] max-w-[260px]" aria-label={`${done} of ${n} done`}>
                    <div className="gs-progress-track"><div className="gs-progress-fill" style={{ width: `${pct}%` }} /></div>
                    <span className="gs-progress-label">{done} of {n}</span>
                  </div>
                )}
                {nextIdx >= 0 ? (
                  <Link href={`/general-studies/articles/${path.articles[nextIdx].slug}`} className="btn-ink btn-sm gap-1.5">
                    {done > 0 ? 'Continue' : 'Start'}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <Link href={path.href} className="btn-outline btn-sm">Revise</Link>
                )}
              </div>
            ) : (
              <a href={notifyHref(path.name)} className="gs-vote mt-3">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />Notify me
              </a>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

export function GSSubjectClient({ subjectName, paper }: { subjectName?: string; paper?: string } = {}) {
  const { subject: subjectSlug } = useParams<{ subject: string }>();
  const { data: subjects } = useGSSubjects();
  const { data: categories, isLoading: catsLoading, isError: catsError } = useGSCategories(subjectSlug);
  const { data: subjectArticles, isLoading: artsLoading, isError: artsError } = useGSSubjectArticles(subjectSlug);
  const { allArticles } = useGSCatalog();
  const hydrated = useHydrated();
  const progress = useStudyProgress();
  const isRead = (slug: string) => hydrated && progress.isRead(slug);

  const subject = subjects?.find((s) => s.slug === subjectSlug);
  const name = subject?.name ?? subjectName ?? titleCase(subjectSlug);
  const gsPaper = subject?.gsPaperTag ?? paper;

  const paths = useMemo(
    () => buildPaths({ slug: subjectSlug, name }, subjectArticles ?? [], categories ?? [], allArticles),
    [subjectSlug, name, subjectArticles, categories, allArticles],
  );

  const loading = catsLoading || artsLoading;
  const hasCategories = (categories?.length ?? 0) > 0;

  // ── Subjects without categories: the subject itself is the study path ──
  if (!loading && !hasCategories) {
    return (
      <StudyPathView
        name={name}
        backHref="/general-studies"
        backLabel="General Studies"
        paper={gsPaper}
        articles={paths[0]?.articles ?? []}
        isError={catsError || artsError}
        empty={(
          <div className="flex flex-col items-center gap-3 py-10 text-center">
            <SubjectIcon slug={subjectSlug} name={name} />
            <p className="gs-row-title m-0">{name} notes are on the way</p>
            <p className="gs-hand-label m-0! max-w-sm">Want them sooner? Tell us, and it moves up the list.</p>
            <div className="flex flex-wrap justify-center gap-2 mt-2">
              <a href={notifyHref(name)} className="btn-ink btn-sm gap-1.5">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />Notify me
              </a>
              <Link href="/general-studies" className="btn-outline btn-sm gap-1.5">
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />What&apos;s ready now
              </Link>
            </div>
          </div>
        )}
      />
    );
  }

  // ── Subjects with categories: a timeline of eras ──
  const timeline = paths.filter((p) => !eraInfo(p.categorySlug ?? p.name, p.name).alongside);
  const alongside = paths.filter((p) => eraInfo(p.categorySlug ?? p.name, p.name).alongside);
  const readyCount = paths.filter((p) => p.articles.length > 0).length;

  return (
    <div className="gs-study">
      <section className="ks-container pt-8 pb-8">
        <Link href="/general-studies" className="gs-back mb-5">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          General Studies
        </Link>
        <h1 className="gs-title">{name}</h1>
        <p className="gs-meta mt-2">
          {gsPaper && <span>{gsPaper}</span>}
          {hasCategories && <span>{paths.length} eras</span>}
          {hasCategories && <span>{readyCount} ready to read</span>}
        </p>
      </section>

      <section className="ks-container pb-16">
        {loading ? (
          <div className="space-y-4 max-w-[880px]">
            {[1, 2, 3].map((i) => <Skeleton key={i} className="h-32 rounded-[8px] bg-white/5" />)}
          </div>
        ) : catsError ? (
          <div className="flex items-center gap-2 text-[#F4A6A6]">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Could not load {name}. Please try again later.
          </div>
        ) : (
          <div className="max-w-[880px]">
            <ol className="gs-timeline">
              {timeline.map((p) => <EraNode key={p.href} path={p} isRead={isRead} />)}
            </ol>
            {alongside.length > 0 && (
              <>
                <div className="pt-10"><h2 className="gs-kicker">Alongside</h2></div>
                <ol className="gs-timeline is-loose">
                  {alongside.map((p) => <EraNode key={p.href} path={p} isRead={isRead} />)}
                </ol>
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
