'use client';

import { useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, AlertCircle, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Skeleton } from '@/components/ui/skeleton';
import { useGSCatalog, useGSCategoriesFor } from '@/features/general-studies/hooks/use-gs-catalog';
import { useStudyProgress } from '@/features/general-studies/hooks/use-study-progress';
import { RecallCard, useRecallQuestions } from '@/features/general-studies/components/RecallCard';
import { TopicTitle } from '@/features/general-studies/components/TopicTitle';
import {
  buildPaths, mailto, resumePoint, totalMinutes, voteHref, type StudyPath,
} from '@/features/general-studies/lib/catalog';

const PAPERS = ['GS1', 'GS2', 'GS3', 'GS4'] as const;

const noopSubscribe = () => () => {};
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function plural(n: number, word: string) {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export default function GeneralStudiesIndexPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const hydrated = useHydrated();
  const progress = useStudyProgress();
  const isRead = (slug: string) => hydrated && progress.isRead(slug);

  const { catalog, allArticles, isLoading, isError } = useGSCatalog();
  const live = useMemo(() => catalog.filter((c) => c.live), [catalog]);
  const upcoming = useMemo(() => catalog.filter((c) => !c.live), [catalog]);
  const liveSlugs = useMemo(() => live.map((c) => c.subject.slug), [live]);
  const categoriesBySubject = useGSCategoriesFor(liveSlugs);

  const paths = useMemo<StudyPath[]>(
    () => live.flatMap((c) => buildPaths(c.subject, c.articles, categoriesBySubject.get(c.subject.slug) ?? [], allArticles)),
    [live, categoriesBySubject, allArticles],
  );
  const resume = hydrated ? resumePoint(paths, (s) => progress.isRead(s)) : null;

  const questions = useRecallQuestions(allArticles);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) router.push(`/general-studies/search?q=${encodeURIComponent(query.trim())}`);
  };

  return (
    <div className="gs-study">

      {/* ── Header: an honest promise ── */}
      <section className={cn('ks-container gs-hub pt-10 pb-10', questions.length === 0 && 'is-single')}>
        <div>
          <h1 className="gs-title">General Studies, one small topic at a time</h1>
          <p className="gs-sub mt-3">Short notes for UPSC, SSC &amp; State PSC.</p>

          <form onSubmit={handleSearch} className="max-w-md mt-6" role="search">
            <label className="gs-search">
              <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="sr-only">Search General Studies</span>
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search topics, acts, events…"
              />
            </label>
          </form>
        </div>
        {questions.length > 0 && <RecallCard questions={questions} />}
      </section>

      <div className="ks-container pb-20 space-y-16">
        {isError ? (
          <div className="gs-error">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            Could not load subjects. Please try again later.
          </div>
        ) : isLoading ? (
          <div className="gs-subjects">
            {[1, 2].map((i) => <Skeleton key={i} className="h-40 rounded-[4px]" />)}
          </div>
        ) : (
          <>
            {/* ── Continue / New here ── */}
            {resume && (
              <section aria-labelledby="gs-resume">
                <h2 id="gs-resume" className="gs-kicker">
                  {resume.kind === 'continue' ? 'Pick up where you left off' : 'New here?'}
                </h2>
                <Link href={`/general-studies/articles/${resume.article.slug}`} className="gs-resume">
                  <span className="min-w-0 flex-1">
                    <span className="gs-row-title">
                      <span className="gs-sweep">
                        {resume.kind === 'continue' ? resume.article.title : `Start with ${resume.path.name}`}
                      </span>
                    </span>
                    <span className="gs-row-hook">
                      {resume.kind === 'continue'
                        ? `${resume.path.name}, topic ${resume.number}`
                        : <TopicTitle title={resume.article.title} />}
                    </span>
                  </span>
                  {resume.article.readTimeMins > 0 && <span className="gs-row-min">{resume.article.readTimeMins} min</span>}
                  <span className="btn-ink btn-sm gap-1.5 pointer-events-none">
                    {resume.kind === 'continue' ? 'Continue' : 'Start'}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                </Link>
              </section>
            )}

            {/* ── Ready to read ── */}
            {live.length > 0 && (
              <section aria-labelledby="gs-ready">
                <h2 id="gs-ready" className="gs-kicker">Ready to read</h2>
                <div className="gs-subjects">
                  {live.map(({ subject, articles }) => {
                    const done = articles.filter((a) => isRead(a.slug)).length;
                    const pct = Math.round((done / articles.length) * 100);
                    return (
                      <Link key={subject.id} href={`/general-studies/${subject.slug}`} className="gs-subject">
                        <p className="gs-row-title">
                          <span className="gs-sweep">{subject.name}</span>
                          <span className="gs-paper">{subject.gsPaperTag}</span>
                        </p>
                        <p className="gs-meta">
                          <span>{plural(articles.length, 'topic')}</span>
                          <span>{totalMinutes(articles)} min</span>
                        </p>
                        {done > 0 ? (
                          <div className="gs-progress" aria-label={`${done} of ${articles.length} done`}>
                            <div className="gs-progress-track"><div className="gs-progress-fill" style={{ width: `${pct}%` }} /></div>
                            <span className="gs-progress-label">{done} of {articles.length} done</span>
                          </div>
                        ) : (
                          <span className="gs-start">Start here<ArrowRight className="h-4 w-4" aria-hidden="true" /></span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {/* ── Coming next: one compact list ── */}
            {upcoming.length > 0 && (
              <section aria-labelledby="gs-next">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="gs-next" className="gs-kicker">Coming next</h2>
                  <p className="gs-hand-label m-0!">Tell us what you need first</p>
                </div>
                <ul className="gs-upcoming">
                  {PAPERS.map((paper) => {
                    const subjects = upcoming.filter((c) => c.subject.gsPaperTag === paper).map((c) => c.subject.name);
                    if (subjects.length === 0) return null;
                    const names = subjects.join(', ');
                    return (
                      <li key={paper}>
                        <span className="gs-paper-tag">{paper}</span>
                        <span className="flex-1 min-w-0">{names}</span>
                        <a href={voteHref(`${paper}: ${subjects.join(', ')}`)} className="gs-vote">
                          Vote<span className="sr-only"> for {paper}</span>
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* ── How these notes are made ── */}
            <section className="gs-howto" aria-labelledby="gs-how">
              <h2 id="gs-how" className="gs-kicker m-0!">How these notes are made</h2>
              <p className="m-0">
                Each note is AI-written as a short study summary and shows the date it was last updated.
                If something looks wrong, tell us and we&apos;ll fix it.
              </p>
              <a href={mailto('Mistake in General Studies notes')} className="gs-vote justify-self-start">
                Report a mistake
              </a>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
