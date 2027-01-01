'use client';

import {
  isValidElement, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode,
} from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowLeft, ArrowRight, AlertCircle, List, BadgeCheck, Bookmark, Zap, BookOpenText, CheckCircle2,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import {
  useGSArticle, useGSSubjects, useGSCategories, useGSCategoryArticles, useGSSubjectArticles,
} from '@/features/general-studies/hooks/use-general-studies';
import { useStudyProgress, type StudyMode } from '@/features/general-studies/hooks/use-study-progress';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { TableOfContents, type TocItem } from '@/components/content/TableOfContents';
import {
  FactList, FactLines, QuickCheck, RevealCard, StudyText, TopicIcon,
} from '@/features/general-studies/components/StudyKit';
import {
  buildQuickCheck, hasAiOutput, openingFaq, stripHtml, studyOrder, topicHook,
} from '@/features/general-studies/lib/study';
import { markdownH2s } from '@/lib/markdown-text';
import { useAuthStore } from '@/store/use-auth-store';
import { reportHref } from '@/features/general-studies/lib/catalog';
import type { GSArticle } from '@/types/features';

function slugify(heading: string): string {
  return heading.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

/** Plain text of rendered Markdown children, so h2 ids match the TOC built from the source. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (isValidElement<{ children?: ReactNode }>(node)) return textOf(node.props.children);
  return '';
}

// Articles published without AI analysis: the raw Markdown is the whole note.
const RAW_MD: Components = {
  h2: ({ children }) => <h2 id={slugify(textOf(children))}>{children}</h2>,
};

const noopSubscribe = () => () => {};
/** False on the server and during hydration, true after — for localStorage-backed state. */
function useHydrated() {
  return useSyncExternalStore(noopSubscribe, () => true, () => false);
}

function ArticleSkeleton() {
  return (
    <div className="ks-container py-14 space-y-4">
      <Skeleton className="h-9 w-2/3 rounded-[2px]" />
      <Skeleton className="h-4 w-full max-w-[68ch] rounded-[2px]" />
      <Skeleton className="h-4 w-5/6 max-w-[60ch] rounded-[2px]" />
      <Skeleton className="h-40 w-full max-w-[68ch] rounded-[2px] mt-6" />
    </div>
  );
}

function ProgressBar({ value, total, label }: { value: number; total: number; label: string }) {
  const pct = total > 0 ? Math.round((value / total) * 100) : 0;
  return (
    <div className="gs-progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={label}>
      <div className="gs-progress-track"><div className="gs-progress-fill" style={{ width: `${pct}%` }} /></div>
      <span className="gs-progress-label">{label}</span>
    </div>
  );
}

function ModeToggle({ mode, onChange }: { mode: StudyMode; onChange: (m: StudyMode) => void }) {
  const opts: { id: StudyMode; label: string; Icon: typeof Zap }[] = [
    { id: 'quick', label: 'Quick revise', Icon: Zap },
    { id: 'full', label: 'Full notes', Icon: BookOpenText },
  ];
  return (
    <div className="gs-mode" role="group" aria-label="Reading mode">
      {opts.map(({ id, label, Icon }) => (
        <button key={id} type="button" aria-pressed={mode === id} onClick={() => onChange(id)}>
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />{label}
        </button>
      ))}
    </div>
  );
}

export function GSArticleDetailClient() {
  const { slug } = useParams<{ slug: string }>();
  const { data: article, isLoading, isError } = useGSArticle(slug);
  const { data: subjects } = useGSSubjects();
  const hydrated = useHydrated();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated) && hydrated;
  const progress = useStudyProgress();
  const mode: StudyMode = hydrated ? progress.mode : 'full';

  const subject = subjects?.find((s) => s.id === article?.subjectId);
  const { data: categories } = useGSCategories(subject?.slug ?? '');
  const category = categories?.find((c) => c.id === article?.categoryId);

  // Siblings in the same category; subjects with no categories (Ethics, Art &
  // Culture, ...) fall back to subject-level articles.
  const { data: categoryArticles } = useGSCategoryArticles(subject?.slug ?? '', category?.slug ?? '');
  const { data: subjectArticles } = useGSSubjectArticles(subject?.slug ?? '', !category);
  const path = useMemo<GSArticle[]>(
    () => studyOrder((category ? categoryArticles : subjectArticles) ?? []),
    [category, categoryArticles, subjectArticles],
  );
  const position = article ? path.findIndex((a) => a.id === article.id) : -1;
  const nextArticle = position >= 0
    ? path.slice(position + 1).find((a) => !progress.isRead(a.slug)) ?? path[position + 1]
    : undefined;
  const readCount = hydrated ? path.filter((a) => progress.isRead(a.slug)).length : 0;

  const opener = useMemo(() => (article ? openingFaq(article) : null), [article]);
  const otherFaqs = useMemo(
    () => (article?.faqs ?? []).filter((f) => f !== opener),
    [article, opener],
  );
  const quickCheck = useMemo(() => (article ? buildQuickCheck(article) : []), [article]);

  // Sections the reader has scrolled through, for the "x of n" bar.
  const [seen, setSeen] = useState<Set<string>>(() => new Set());
  const endRef = useRef<HTMLDivElement>(null);

  const aiOutput = article ? hasAiOutput(article) : true;

  const tocItems: TocItem[] = useMemo(() => {
    if (!article) return [];
    if (!aiOutput) return markdownH2s(article.rawContent).map((label) => ({ id: slugify(label), label }));
    const items: TocItem[] = [];
    if (mode === 'full') {
      items.push({ id: 'summary', label: 'In short' });
      if ((article.keyPoints?.length ?? 0) > 0) items.push({ id: 'key-points', label: 'Key points' });
      (article.sections ?? []).forEach((s) => items.push({ id: slugify(s.heading), label: s.heading }));
      if ((article.mainsAngles?.length ?? 0) > 0) items.push({ id: 'mains-angles', label: 'Mains questions' });
    } else if ((article.keyPoints?.length ?? 0) > 0) {
      items.push({ id: 'key-points', label: 'Remember these' });
    }
    if (otherFaqs.length > 0) items.push({ id: 'faqs', label: 'Test yourself' });
    if (quickCheck.length > 0) items.push({ id: 'quick-check', label: 'Quick check' });
    return items;
  }, [article, aiOutput, mode, otherFaqs.length, quickCheck.length]);

  useEffect(() => {
    if (tocItems.length === 0) return;
    const els = tocItems
      .map((t) => document.getElementById(t.id))
      .filter((el): el is HTMLElement => !!el);
    const observer = new IntersectionObserver((entries) => {
      const hits = entries.filter((e) => e.isIntersecting).map((e) => e.target.id);
      if (hits.length) setSeen((prev) => (hits.every((h) => prev.has(h)) ? prev : new Set([...prev, ...hits])));
    }, { rootMargin: '0px 0px -40% 0px' });
    els.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [tocItems]);

  // Reaching the end of the notes counts as read.
  const { markRead } = progress;
  useEffect(() => {
    const el = endRef.current;
    if (!el || !article) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) markRead(article.slug);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [article, markRead]);

  if (isLoading) {
    return <section><ArticleSkeleton /></section>;
  }

  if (isError || !article) {
    return (
      <section className="min-h-[60vh]">
        <div className="max-w-3xl mx-auto px-6 py-20 flex flex-col items-center gap-4 text-center">
          <AlertCircle className="h-10 w-10 text-[oklch(52%_.16_35)]" />
          <p className="doc-h3">Article not found</p>
          <Link href="/general-studies" className="btn-ink btn-sm gap-2">
            <ArrowLeft className="h-4 w-4" />Back to General Studies
          </Link>
        </div>
      </section>
    );
  }

  const updatedDate = new Date(article.updatedAt || article.publishedAt).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'long', year: 'numeric',
  });
  const paper = article.gsPaperTags?.[0];
  const parentName = category?.name ?? subject?.name;
  const parentHref = subject
    ? category ? `/general-studies/${subject.slug}/${category.slug}` : `/general-studies/${subject.slug}`
    : '/general-studies';
  const seenCount = tocItems.filter((t) => seen.has(t.id)).length;
  const saved = hydrated && progress.isRevise(article.slug);

  return (
    <div className="gs-study font-ui text-ink-soft">

      {/* ── Short title area ── */}
      <header className="ks-container pt-8 pb-6">
        <div className="flex items-center gap-3 flex-wrap mb-4 text-sm">
          <Link href={parentHref} className="gs-back">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {parentName ?? 'General Studies'}
          </Link>
          {position >= 0 && path.length > 1 && (
            <span className="gs-hand-label m-0!">Topic {position + 1} of {path.length}</span>
          )}
        </div>

        <div className="flex items-start gap-4">
          <TopicIcon title={article.title} className="hidden sm:inline-flex mt-1" />
          <div className="min-w-0 flex-1">
            <h1 className="gs-title">{article.title}</h1>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <p className="gs-meta">
                {article.readTimeMins > 0 && <span>{article.readTimeMins} min</span>}
                {paper && <span>{paper}</span>}
                <span>Prelims + Mains</span>
              </p>
              {aiOutput && <ModeToggle mode={mode} onChange={progress.setMode} />}
            </div>
            {path.length > 1 && parentName && (
              <div className="mt-4 max-w-md">
                <ProgressBar value={readCount} total={path.length} label={`${readCount} of ${path.length} done in ${parentName}`} />
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Content ── */}
      <div className="ks-container pb-14">
        <div className="grid lg:grid-cols-[minmax(0,1fr)_240px] gap-12 items-start">

          <article className="chalk-reading min-w-0 max-w-[820px] space-y-12">

            {/* Opening question */}
            {opener && (
              <RevealCard className="is-opener" label="Can you answer this?" question={opener.question} answer={opener.answer} />
            )}

            {/* Mobile table of contents — the sidebar version is desktop-only */}
            {tocItems.length > 1 && (
              <details className="lg:hidden gs-mobile-toc">
                <summary className="flex items-center gap-2 cursor-pointer select-none">
                  <List className="h-4 w-4" aria-hidden="true" />
                  On this page
                </summary>
                <div className="pt-3"><TableOfContents items={tocItems} /></div>
              </details>
            )}

            {!aiOutput && (
              <div className="doc-prose">
                <ReactMarkdown remarkPlugins={[remarkGfm]} components={RAW_MD}>
                  {article.rawContent ?? ''}
                </ReactMarkdown>
              </div>
            )}

            {aiOutput && mode === 'full' && (
              <section id="summary" className="scroll-mt-24">
                <h2 className="doc-h2">In short</h2>
                <p className="gs-lede"><StudyText text={stripHtml(article.summary)} /></p>
              </section>
            )}

            {(article.keyPoints?.length ?? 0) > 0 && (
              <section id="key-points" className="scroll-mt-24">
                <h2 className="doc-h2">{mode === 'quick' ? 'Remember these' : 'Key points'}</h2>
                <p className="gs-legend">
                  <mark className="gs-date">Yellow</mark> = must-remember date ·{' '}
                  <strong className="gs-name">bold</strong> = name or place
                </p>
                <FactList texts={(article.keyPoints ?? []).map(stripHtml)} className={mode === 'quick' ? 'is-cards' : undefined} />
              </section>
            )}

            {mode === 'full' && (article.sections ?? []).map((s) => (
              <section key={s.heading} id={slugify(s.heading)} className="scroll-mt-24">
                <h2 className="doc-h2">{s.heading}</h2>
                {s.content.includes('<') ? (
                  <div
                    className="rich-editor-content doc-prose"
                    dangerouslySetInnerHTML={{ __html: sanitizeHtml(s.content) }}
                  />
                ) : (
                  <FactLines text={s.content} />
                )}
              </section>
            ))}

            {mode === 'full' && (article.mainsAngles?.length ?? 0) > 0 && (
              <section id="mains-angles" className="scroll-mt-24">
                <h2 className="doc-h2">Mains questions</h2>
                <p className="gs-tip">Tip: outline an answer in 3 points before reading on.</p>
                <ol className="gs-mains">
                  {(article.mainsAngles ?? []).map((angle, i) => (
                    <li key={i}>
                      <span className="gs-mcq-num">{i + 1}</span>
                      <span>{angle}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}

            {otherFaqs.length > 0 && (
              <section id="faqs" className="scroll-mt-24">
                <h2 className="doc-h2">Test yourself</h2>
                <p className="gs-tip">Answer in your head first, then reveal.</p>
                <div className="space-y-3">
                  {otherFaqs.map((faq) => (
                    <RevealCard key={faq.question} question={faq.question} answer={faq.answer} />
                  ))}
                </div>
              </section>
            )}

            {quickCheck.length > 0 && (
              <section id="quick-check" className="scroll-mt-24">
                <h2 className="doc-h2">Quick check: {quickCheck.length} questions</h2>
                <p className="gs-tip">Fill in the missing date.</p>
                <QuickCheck items={quickCheck} onComplete={() => markRead(article.slug)} />
              </section>
            )}

            {/* ── Ending: save / next ── */}
            <div ref={endRef} className="gs-end">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => progress.toggleRevise(article.slug)}
                  aria-pressed={saved}
                  className={cn(saved ? 'btn-outline' : 'btn-ink', 'btn-sm gap-1.5')}
                >
                  <Bookmark className="h-3.5 w-3.5" fill={saved ? 'currentColor' : 'none'} aria-hidden="true" />
                  {saved ? 'Saved to revision' : 'Save to revision'}
                </button>
              ) : (
                <div className="gs-cta">
                  <p className="gs-hand-label m-0!">Want MCQs and daily recall on this?</p>
                  <Link href="/signup" className="btn-ink btn-sm gap-1.5">
                    Try for free<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                </div>
              )}

              {nextArticle && (
                <Link href={`/general-studies/articles/${nextArticle.slug}`} className="gs-next">
                  <TopicIcon title={nextArticle.title} />
                  <span className="min-w-0">
                    <span className="gs-hand-label m-0! block">Next</span>
                    <span className="gs-next-title">{nextArticle.title}</span>
                    <span className="gs-next-hook">{topicHook(nextArticle)}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              )}
              {!nextArticle && position >= 0 && path.length > 1 && (
                <Link href={parentHref} className="gs-next">
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[var(--chalk-mint)]" aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="gs-hand-label m-0! block">Last topic</span>
                    <span className="gs-next-title">Back to all {path.length} topics in {parentName}</span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                </Link>
              )}

              <p className="doc-note flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[12px] m-0">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {aiOutput ? 'AI-written study notes' : 'Study notes'}, last updated {updatedDate}
                <span aria-hidden="true">·</span>
                <a
                  href={reportHref(article.title, `https://www.remindology.com/general-studies/articles/${article.slug}`)}
                  className="underline underline-offset-4 hover:text-[var(--chalk-yellow)]"
                >
                  Report a mistake
                </a>
              </p>
            </div>
          </article>

          {/* ── Sidebar: contents + progress ── */}
          {tocItems.length > 1 && (
            <aside className="hidden lg:block sticky top-24 lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto space-y-6">
              <ProgressBar value={seenCount} total={tocItems.length} label={`${seenCount} of ${tocItems.length} done`} />
              <TableOfContents items={tocItems} label="On this page" />
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
