'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuthStore } from '@/store/use-auth-store';
import { currentAffairsService } from '@/services/current-affairs.service';
import type { EnrichedData, PrelimsFact, KeyTerm, CAKeyFeature } from '@/types/features';
import {
  ArrowLeft, Pencil, Eye, Save, Send, Sparkles,
  Loader2, AlertCircle, CheckCircle2, X, Plus, Trash2,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { sanitizeHtml } from '@/lib/sanitize-html';
import { RichEditor } from '@/components/editor/RichEditor';

// ── Constants ─────────────────────────────────────────────────────

const GS_OPTIONS = ['GS1', 'GS2', 'GS3', 'GS4', 'ESSAY'] as const;

// Monochrome theme: every GS paper renders identically, differing by label only.
const isKnownGsTag = (tag: string) => (GS_OPTIONS as readonly string[]).includes(tag);

// ── Toast ─────────────────────────────────────────────────────────

type ToastType = 'success' | 'error';
interface Toast { id: number; type: ToastType; message: string }

function ToastList({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-[3px] shadow-lift-2 pointer-events-auto text-paper ${t.type === 'success' ? 'bg-ink' : 'bg-[oklch(52%_.16_35)]'}`}
          style={{ minWidth: 280 }}
        >
          {t.type === 'success'
            ? <CheckCircle2 className="h-4 w-4 shrink-0" />
            : <AlertCircle className="h-4 w-4 shrink-0" />}
          <span className="text-sm font-semibold flex-1">{t.message}</span>
          <button onClick={() => onDismiss(t.id)} className="shrink-0 opacity-70 hover:opacity-100 cursor-pointer">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
    </div>
  );
}

function useToast() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const show = useCallback((type: ToastType, message: string) => {
    const id = ++counter.current;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 4000);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, show, dismiss };
}

// ── TagInput (inline copy) ────────────────────────────────────────

function TagInput({
  tags, onChange, placeholder,
}: {
  tags: string[];
  onChange: (tags: string[]) => void;
  placeholder?: string;
}) {
  const [input, setInput] = useState('');

  const add = (value: string) => {
    const trimmed = value.trim().replace(/,+$/, '');
    if (trimmed && !tags.includes(trimmed)) onChange([...tags, trimmed]);
    setInput('');
  };

  const handleKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(input);
    } else if (e.key === 'Backspace' && !input && tags.length) {
      onChange(tags.slice(0, -1));
    }
  };

  return (
    <div className="flex flex-wrap gap-1.5 min-h-9 p-2 rounded-md border border-rule-strong bg-paper-raised focus-within:border-ink">
      {tags.map((tag) => (
        <span
          key={tag}
          className="inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-[3px] bg-paper-gray text-ink"
        >
          {tag}
          <button
            type="button"
            onClick={() => onChange(tags.filter((t) => t !== tag))}
            className="hover:opacity-70 cursor-pointer"
          >
            <X className="h-2.5 w-2.5" />
          </button>
        </span>
      ))}
      <input
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKey}
        onBlur={() => input && add(input)}
        placeholder={tags.length ? '' : placeholder}
        className="flex-1 min-w-24 bg-transparent text-sm outline-none placeholder:text-ink-muted"
      />
    </div>
  );
}

// ── Shared label ──────────────────────────────────────────────────

function Label({ children }: { children: React.ReactNode }) {
  return (
    <label className="block font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted mb-1.5">
      {children}
    </label>
  );
}

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-label text-[11px] uppercase tracking-[0.14em] text-ink mb-4">
      {children}
    </h3>
  );
}

function Divider() {
  return <div className="border-t border-rule my-6" />;
}

const inputCls =
  'w-full px-3 py-2 rounded-md border border-rule-strong bg-paper-raised text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink transition-colors';

const textareaCls =
  'w-full px-3 py-2 rounded-md border border-rule-strong bg-paper-raised text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink transition-colors resize-y';

// ── Form state type ───────────────────────────────────────────────

interface FormState {
  title: string;
  publishedDate: string;
  gsPaperTags: string[];
  topicTags: string[];
  mainsAngle: string;
  summary: string;
  keyFactsRaw: string;         // textarea: one fact per line
  whyInNews: string;
  keyFeatures: CAKeyFeature[];
  syllabusDetail: string;
  mainsAnglesRaw: string;      // textarea: one per line
  wayForwardRaw: string;       // textarea: one per line
  constitutionalProvisionsRaw: string; // textarea: one per line
  prelimsFacts: PrelimsFact[];
  keyTerms: KeyTerm[];
}

function emptyForm(): FormState {
  return {
    title: '',
    publishedDate: '',
    gsPaperTags: [],
    topicTags: [],
    mainsAngle: '',
    summary: '',
    keyFactsRaw: '',
    whyInNews: '',
    keyFeatures: [],
    syllabusDetail: '',
    mainsAnglesRaw: '',
    wayForwardRaw: '',
    constitutionalProvisionsRaw: '',
    prelimsFacts: [],
    keyTerms: [],
  };
}

// ── Preview section components ────────────────────────────────────

function PreviewSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <h4 className="doc-h3">{title}</h4>
      {children}
    </div>
  );
}

function BulletList({ items, html = false }: { items: string[]; html?: boolean }) {
  if (!items.length) return null;
  return (
    <ul className="space-y-1 list-none pl-0">
      {items.map((item, i) => (
        <li key={i} className="flex items-start gap-2 text-sm text-ink-soft">
          <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 bg-ink-muted" />
          {html
            ? <span dangerouslySetInnerHTML={{ __html: sanitizeHtml(item) }} />
            : <span>{item}</span>}
        </li>
      ))}
    </ul>
  );
}

// Extract individual facts from a rich-text HTML string (handles bullet lists + bare paragraphs)
function extractHtmlFacts(html: string): string[] {
  if (typeof document === 'undefined' || !html) return [];
  const div = document.createElement('div');
  // Sanitize before assigning to innerHTML — even on a detached, never-
  // attached element, browsers still fire things like <img onerror> as
  // soon as the element is parsed, so this isn't just a rendering concern.
  div.innerHTML = sanitizeHtml(html);
  const items = div.querySelectorAll('li');
  if (items.length > 0) {
    return Array.from(items).map((li) => {
      const p = li.querySelector('p');
      return (p ? p.innerHTML : li.innerHTML).trim();
    }).filter(Boolean);
  }
  return Array.from(div.querySelectorAll('p')).map((p) => p.innerHTML.trim()).filter(Boolean);
}

// Build bullet-list HTML from an array of fact strings (plain or HTML)
function factsToHtml(facts: string[]): string {
  if (!facts.length) return '';
  return `<ul>${facts.map((f) => `<li><p>${f}</p></li>`).join('')}</ul>`;
}

// ── Main page ─────────────────────────────────────────────────────

export default function DraftEditPage() {
  const { user }  = useAuthStore();
  const router    = useRouter();
  const params    = useParams<{ id: string }>();
  const id        = params.id;
  const { toasts, show: showToast, dismiss } = useToast();

  const [mode, setMode] = useState<'edit' | 'preview'>('edit');
  const [form, setForm] = useState<FormState>(emptyForm());
  const [generatedMcqCount, setGeneratedMcqCount] = useState<number | null>(null);

  // Admin guard
  useEffect(() => {
    if (user !== null && !user.is_admin && !user.isAdmin) {
      router.replace('/dashboard');
    }
  }, [user, router]);

  // Fetch draft
  const { data: article, isLoading, isError } = useQuery({
    queryKey: ['draft', id],
    queryFn: () => currentAffairsService.getById(id),
    enabled: !!id && (!!user?.is_admin || !!user?.isAdmin),
    staleTime: 0,
    retry: false,
  });

  // Populate form when article loads
  useEffect(() => {
    if (!article) return;
    const ed = article.enrichedData;
    setForm({
      title:                       article.title,
      publishedDate:               article.publishedDate?.slice(0, 10) ?? '',
      gsPaperTags:                 [...article.gsPaperTags],
      topicTags:                   [...article.topicTags],
      mainsAngle:                  article.mainsAngle ?? '',
      summary:                     article.summary ?? '',
      keyFactsRaw:                 factsToHtml(article.keyFacts ?? []),
      whyInNews:                   ed?.whyInNews ?? '',
      keyFeatures:                 ed?.keyFeatures ? [...ed.keyFeatures] : [],
      syllabusDetail:              ed?.syllabusDetail ?? '',
      mainsAnglesRaw:              (ed?.mainsAngles ?? []).join('\n'),
      wayForwardRaw:               (ed?.wayForward ?? []).join('\n'),
      constitutionalProvisionsRaw: (ed?.constitutionalProvisions ?? []).join('\n'),
      prelimsFacts:                ed?.prelimsFacts ? [...ed.prelimsFacts] : [],
      keyTerms:                    ed?.keyTerms ? [...ed.keyTerms] : [],
    });
  }, [article]);

  // Save mutation
  const saveMutation = useMutation({
    mutationFn: () => {
      const enrichedData: EnrichedData = {
        whyInNews:                form.whyInNews || undefined,
        keyFeatures:              form.keyFeatures.filter((f) => f.heading.trim() || f.content.trim()),
        syllabusDetail:           form.syllabusDetail || undefined,
        mainsAngles:              form.mainsAnglesRaw.split('\n').map((s) => s.trim()).filter(Boolean),
        wayForward:               form.wayForwardRaw.split('\n').map((s) => s.trim()).filter(Boolean),
        constitutionalProvisions: form.constitutionalProvisionsRaw.split('\n').map((s) => s.trim()).filter(Boolean),
        prelimsFacts:             form.prelimsFacts.filter((r) => r.label.trim() || r.value.trim()),
        keyTerms:                 form.keyTerms.filter((r) => r.term.trim() || r.definition.trim()),
      };
      return currentAffairsService.updateDraft(id, {
        title:         form.title,
        summary:       form.summary,
        keyFacts:      extractHtmlFacts(form.keyFactsRaw),
        gsPaperTags:   form.gsPaperTags,
        topicTags:     form.topicTags,
        mainsAngle:    form.mainsAngle,
        publishedDate: form.publishedDate,
        enrichedData,
      });
    },
    onSuccess: () => showToast('success', 'Draft saved successfully.'),
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Save failed. Please try again.';
      showToast('error', msg);
    },
  });

  // Publish mutation
  const publishMutation = useMutation({
    mutationFn: () => currentAffairsService.publishDraft(id),
    onSuccess: () => {
      showToast('success', 'Draft published successfully.');
      router.push('/admin/current-affairs');
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Publish failed. Please try again.';
      showToast('error', msg);
    },
  });

  // Generate (or replace) the 2 practice MCQs — needed for drafts created with AI analysis skipped.
  const mcqMutation = useMutation({
    mutationFn: () => currentAffairsService.regenerateMcqs(id),
    onSuccess: (mcqs) => {
      // Not refetching the draft: that would reset the form and drop any unsaved edits.
      setGeneratedMcqCount(mcqs.length);
      showToast('success', `${mcqs.length} practice MCQ${mcqs.length !== 1 ? 's' : ''} generated.`);
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Could not generate MCQs. Try again.';
      showToast('error', msg);
    },
  });

  const set = <K extends keyof FormState>(field: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const toggleGS = (tag: string) =>
    set('gsPaperTags', form.gsPaperTags.includes(tag)
      ? form.gsPaperTags.filter((t) => t !== tag)
      : [...form.gsPaperTags, tag]);

  const isBusy = saveMutation.isPending || publishMutation.isPending || mcqMutation.isPending;
  const mcqCount = generatedMcqCount ?? article?.practiceQuestions?.length ?? 0;

  if (!user?.is_admin && !user?.isAdmin) return null;

  // ── Loading / error ──────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-ink" />
      </div>
    );
  }

  if (isError || !article) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-4 text-center p-6">
        <AlertCircle className="h-10 w-10 text-[oklch(52%_.16_35)]/60" />
        <p className="text-sm font-semibold">Could not load draft.</p>
        <button
          onClick={() => router.push('/admin/current-affairs')}
          className="text-xs font-semibold text-ink underline cursor-pointer"
        >
          Back to drafts
        </button>
      </div>
    );
  }

  const truncatedTitle = article.title.length > 60
    ? `${article.title.slice(0, 60)}…`
    : article.title;

  // Build preview values from form
  const previewKeyFacts           = extractHtmlFacts(form.keyFactsRaw);
  const previewMainsAngles        = form.mainsAnglesRaw.split('\n').map((s) => s.trim()).filter(Boolean);
  const previewWayForward         = form.wayForwardRaw.split('\n').map((s) => s.trim()).filter(Boolean);
  const previewConstProvisions    = form.constitutionalProvisionsRaw.split('\n').map((s) => s.trim()).filter(Boolean);
  const previewPrelimsFacts       = form.prelimsFacts.filter((r) => r.label.trim() || r.value.trim());
  const previewKeyTerms           = form.keyTerms.filter((r) => r.term.trim() || r.definition.trim());

  return (
    <div className="flex-1 flex flex-col">
      {/* ── Top bar ── */}
      <div className="sticky top-0 z-20 flex items-center gap-3 px-5 py-3 border-b border-rule bg-paper-raised">
        <button
          onClick={() => router.push('/admin/current-affairs')}
          className="flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-ink transition-colors cursor-pointer shrink-0"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back
        </button>

        <div className="flex-1 min-w-0">
          <p className="text-xs text-ink-muted truncate">
            <span className="font-semibold text-ink">Editing:</span> {truncatedTitle}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="flex gap-0.5 p-0.5 rounded-md bg-paper-deep border border-rule shrink-0">
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold transition-colors cursor-pointer',
              mode === 'edit'
                ? 'bg-paper-raised text-ink border border-rule'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setMode('preview')}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-semibold transition-colors cursor-pointer',
              mode === 'preview'
                ? 'bg-paper-raised text-ink border border-rule'
                : 'text-ink-muted hover:text-ink',
            )}
          >
            <Eye className="h-3 w-3" />
            Preview
          </button>
        </div>

        {/* Generate / regenerate practice MCQs */}
        <button
          onClick={() => mcqMutation.mutate()}
          disabled={isBusy}
          title={mcqCount > 0
            ? `Replace the ${mcqCount} existing practice MCQ${mcqCount !== 1 ? 's' : ''} with a fresh AI-generated set`
            : 'This draft has no practice MCQs yet — generate them with AI'}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold border border-rule text-ink hover:bg-paper-deep transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shrink-0"
        >
          {mcqMutation.isPending
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Generating…</>
            : <><Sparkles className="h-3.5 w-3.5" />{mcqCount > 0 ? `Regenerate MCQs (${mcqCount})` : 'Generate MCQs'}</>}
        </button>

        {/* Save */}
        <button
          onClick={() => saveMutation.mutate()}
          disabled={isBusy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold border border-rule text-ink hover:bg-paper-deep transition-colors disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shrink-0"
        >
          {saveMutation.isPending
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Saving…</>
            : <><Save className="h-3.5 w-3.5" />Save</>}
        </button>

        {/* Publish */}
        <button
          onClick={() => publishMutation.mutate()}
          disabled={isBusy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-ink text-paper disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer shrink-0 hover:bg-ink/90 transition-colors"
        >
          {publishMutation.isPending
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Publishing…</>
            : <><Send className="h-3.5 w-3.5" />Publish</>}
        </button>
      </div>

      {/* ── Content ── */}
      <div className="flex-1 p-5 lg:p-6 max-w-3xl w-full mx-auto">

        {/* ══ EDIT MODE ══ */}
        {mode === 'edit' && (
          <div className="space-y-0">

            {/* Section: Basic Info */}
            <div>
              <SectionHeading>Basic Info</SectionHeading>

              <div className="space-y-4">
                <div>
                  <Label>Title</Label>
                  <input
                    value={form.title}
                    onChange={(e) => set('title', e.target.value)}
                    placeholder="Article title"
                    className={inputCls}
                  />
                </div>

                <div>
                  <Label>Published Date</Label>
                  <input
                    type="date"
                    value={form.publishedDate}
                    onChange={(e) => set('publishedDate', e.target.value)}
                    className={cn(inputCls, 'w-auto')}
                  />
                </div>

                <div>
                  <Label>GS Paper Tags</Label>
                  <div className="flex flex-wrap gap-2">
                    {GS_OPTIONS.map((tag) => {
                      const isActive = form.gsPaperTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleGS(tag)}
                          className={cn(
                            'font-label text-[11px] uppercase tracking-[0.1em] px-3 py-1.5 rounded-[3px] border transition-colors duration-150 ease-ks cursor-pointer',
                            isActive
                              ? 'bg-ink text-paper border-ink'
                              : 'text-ink-muted border-rule-strong bg-paper-raised hover:border-ink hover:text-ink',
                          )}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <Label>
                    Topic Tags
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">(Enter or comma to add)</span>
                  </Label>
                  <TagInput
                    tags={form.topicTags}
                    onChange={(tags) => set('topicTags', tags)}
                    placeholder="Polity, Economy, Environment, IR…"
                  />
                </div>

                <div>
                  <Label>Mains Angle</Label>
                  <textarea
                    value={form.mainsAngle}
                    onChange={(e) => set('mainsAngle', e.target.value)}
                    rows={3}
                    placeholder="Mains angle or question framing…"
                    className={textareaCls}
                  />
                </div>
              </div>
            </div>

            <Divider />

            {/* Section: Content */}
            <div>
              <SectionHeading>Content</SectionHeading>

              <div className="space-y-4">
                <div>
                  <Label>Summary</Label>
                  <RichEditor
                    value={form.summary}
                    onChange={(html) => set('summary', html)}
                    placeholder="Article summary…"
                    minHeight="120px"
                  />
                </div>

                <div>
                  <Label>
                    Key Facts
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">Each bullet = one fact</span>
                  </Label>
                  <RichEditor
                    value={form.keyFactsRaw}
                    onChange={(html) => set('keyFactsRaw', html)}
                    placeholder="Add key facts as bullet points…"
                    minHeight="120px"
                    startWithBulletList
                  />
                </div>
              </div>
            </div>

            <Divider />

            {/* Section: Enriched Data */}
            <div>
              <SectionHeading>Enriched Data</SectionHeading>

              <div className="space-y-4">
                <div>
                  <Label>Why in News</Label>
                  <RichEditor
                    value={form.whyInNews}
                    onChange={(html) => set('whyInNews', html)}
                    placeholder="Why this topic is in the news…"
                    minHeight="100px"
                  />
                </div>

                <div className="space-y-2">
                  <Label>
                    Key Features
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">Detailed, structured breakdown of this development</span>
                  </Label>

                  {form.keyFeatures.map((feature, i) => (
                    <div key={i} className="rounded-[2px] border border-rule p-3 space-y-2 relative">
                      <div className="flex items-center gap-2">
                        <input
                          value={feature.heading}
                          onChange={(e) => {
                            const updated = [...form.keyFeatures];
                            updated[i] = { ...updated[i], heading: e.target.value };
                            set('keyFeatures', updated);
                          }}
                          placeholder="Heading — e.g. What Changed, Key Provisions…"
                          className="flex-1 bg-transparent text-sm font-semibold outline-none text-ink placeholder:text-ink-muted placeholder:font-normal"
                        />
                        <button
                          type="button"
                          onClick={() => set('keyFeatures', form.keyFeatures.filter((_, j) => j !== i))}
                          className="shrink-0 text-ink-muted hover:text-[oklch(52%_.16_35)] transition-colors cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <RichEditor
                        value={feature.content}
                        onChange={(html) => {
                          const updated = [...form.keyFeatures];
                          updated[i] = { ...updated[i], content: html };
                          set('keyFeatures', updated);
                        }}
                        placeholder="Detailed content for this feature…"
                        minHeight="80px"
                      />
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={() => set('keyFeatures', [...form.keyFeatures, { heading: '', content: '' }])}
                    className="flex items-center gap-1.5 text-xs font-semibold text-ink hover:opacity-80 transition-opacity cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Feature
                  </button>
                </div>

                <div>
                  <Label>Syllabus Detail</Label>
                  <textarea
                    value={form.syllabusDetail}
                    onChange={(e) => set('syllabusDetail', e.target.value)}
                    rows={3}
                    placeholder="Relevant syllabus topics…"
                    className={textareaCls}
                  />
                </div>

                <div>
                  <Label>
                    Mains Angles
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">One per line</span>
                  </Label>
                  <textarea
                    value={form.mainsAnglesRaw}
                    onChange={(e) => set('mainsAnglesRaw', e.target.value)}
                    rows={3}
                    placeholder="Each line is one mains angle"
                    className={textareaCls}
                  />
                </div>

                <div>
                  <Label>
                    Way Forward
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">One per line</span>
                  </Label>
                  <textarea
                    value={form.wayForwardRaw}
                    onChange={(e) => set('wayForwardRaw', e.target.value)}
                    rows={3}
                    placeholder="Each line is one way forward point"
                    className={textareaCls}
                  />
                </div>

                <div>
                  <Label>
                    Constitutional Provisions
                    <span className="ml-1 font-normal normal-case tracking-normal text-ink-muted">One per line</span>
                  </Label>
                  <textarea
                    value={form.constitutionalProvisionsRaw}
                    onChange={(e) => set('constitutionalProvisionsRaw', e.target.value)}
                    rows={3}
                    placeholder="Each line is one constitutional provision"
                    className={textareaCls}
                  />
                </div>
              </div>
            </div>

            <Divider />

            {/* Section: Prelims Facts */}
            <div>
              <SectionHeading>Prelims Facts</SectionHeading>

              <div className="space-y-2">
                {form.prelimsFacts.length > 0 && (
                  <div className="rounded-[2px] border border-rule overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-paper-deep border-b border-rule">
                          <th className="px-3 py-2 text-left font-label text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted w-2/5">Label</th>
                          <th className="px-3 py-2 text-left font-label text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">Value</th>
                          <th className="px-3 py-2 w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {form.prelimsFacts.map((row, i) => (
                          <tr key={i} className="border-b border-rule last:border-0">
                            <td className="px-2 py-1.5">
                              <input
                                value={row.label}
                                onChange={(e) => {
                                  const updated = [...form.prelimsFacts];
                                  updated[i] = { ...updated[i], label: e.target.value };
                                  set('prelimsFacts', updated);
                                }}
                                placeholder="Label"
                                className="w-full bg-transparent text-sm outline-none text-ink placeholder:text-ink-muted"
                              />
                            </td>
                            <td className="px-2 py-1.5">
                              <input
                                value={row.value}
                                onChange={(e) => {
                                  const updated = [...form.prelimsFacts];
                                  updated[i] = { ...updated[i], value: e.target.value };
                                  set('prelimsFacts', updated);
                                }}
                                placeholder="Value"
                                className="w-full bg-transparent text-sm outline-none text-ink placeholder:text-ink-muted"
                              />
                            </td>
                            <td className="px-2 py-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => set('prelimsFacts', form.prelimsFacts.filter((_, j) => j !== i))}
                                className="text-ink-muted hover:text-[oklch(52%_.16_35)] transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => set('prelimsFacts', [...form.prelimsFacts, { label: '', value: '' }])}
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </div>
            </div>

            <Divider />

            {/* Section: Key Terms */}
            <div>
              <SectionHeading>Key Terms</SectionHeading>

              <div className="space-y-2">
                {form.keyTerms.length > 0 && (
                  <div className="rounded-[2px] border border-rule overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-paper-deep border-b border-rule">
                          <th className="px-3 py-2 text-left font-label text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted w-2/5">Term</th>
                          <th className="px-3 py-2 text-left font-label text-[11px] font-normal uppercase tracking-[0.14em] text-ink-muted">Definition</th>
                          <th className="px-3 py-2 w-8" />
                        </tr>
                      </thead>
                      <tbody>
                        {form.keyTerms.map((row, i) => (
                          <tr key={i} className="border-b border-rule last:border-0">
                            <td className="px-2 py-1.5 align-top">
                              <input
                                value={row.term}
                                onChange={(e) => {
                                  const updated = [...form.keyTerms];
                                  updated[i] = { ...updated[i], term: e.target.value };
                                  set('keyTerms', updated);
                                }}
                                placeholder="Term"
                                className="w-full bg-transparent text-sm outline-none text-ink placeholder:text-ink-muted"
                              />
                            </td>
                            <td className="px-2 py-1.5 align-top">
                              <textarea
                                value={row.definition}
                                onChange={(e) => {
                                  const updated = [...form.keyTerms];
                                  updated[i] = { ...updated[i], definition: e.target.value };
                                  set('keyTerms', updated);
                                }}
                                placeholder="Definition"
                                rows={2}
                                className="w-full bg-transparent text-sm outline-none text-ink placeholder:text-ink-muted resize-y"
                              />
                            </td>
                            <td className="px-2 py-1.5 text-center align-top pt-2">
                              <button
                                type="button"
                                onClick={() => set('keyTerms', form.keyTerms.filter((_, j) => j !== i))}
                                className="text-ink-muted hover:text-[oklch(52%_.16_35)] transition-colors cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => set('keyTerms', [...form.keyTerms, { term: '', definition: '' }])}
                  className="flex items-center gap-1.5 text-xs font-semibold text-ink hover:opacity-80 transition-opacity cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Row
                </button>
              </div>
            </div>

          </div>
        )}

        {/* ══ PREVIEW MODE ══ */}
        {mode === 'preview' && (
          <div className="rounded-[2px] border border-rule bg-paper-raised p-6 lg:p-8 space-y-6">

            {/* 1. Title, date, source */}
            <div className="space-y-2">
              <h1 className="text-2xl font-semibold tracking-tight text-ink leading-snug">{form.title || '(No title)'}</h1>
              <div className="flex items-center gap-2 text-xs text-ink-muted flex-wrap">
                {form.publishedDate && (
                  <span>
                    {new Date(`${form.publishedDate}T00:00:00`).toLocaleDateString('en-IN', {
                      day: 'numeric', month: 'long', year: 'numeric',
                    })}
                  </span>
                )}
                {article.sourceName && <><span>·</span><span>{article.sourceName}</span></>}
              </div>
            </div>

            {/* 2. GS tags + topic tags */}
            {(form.gsPaperTags.length > 0 || form.topicTags.length > 0) && (
              <div className="flex flex-wrap gap-1.5">
                {form.gsPaperTags.map((tag) => {
                  return isKnownGsTag(tag) ? (
                    <span
                      key={tag}
                      className="ks-tag ks-tag-ink"
                    >
                      {tag}
                    </span>
                  ) : null;
                })}
                {form.topicTags.map((tag) => (
                  <span key={tag} className="ks-tag">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {/* 3. Summary */}
            {form.summary && form.summary !== '<p></p>' && (
              <PreviewSection title="Summary">
                <div
                  className="doc-prose border-l-2 border-rule-strong pl-3"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(form.summary) }}
                />
              </PreviewSection>
            )}

            {/* 4. Key Facts */}
            {previewKeyFacts.length > 0 && (
              <PreviewSection title="Key Facts">
                <BulletList items={previewKeyFacts} html />
              </PreviewSection>
            )}

            {/* 5. Why in News */}
            {form.whyInNews && form.whyInNews !== '<p></p>' && (
              <PreviewSection title="Why in News">
                <div
                  className="doc-prose"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(form.whyInNews) }}
                />
              </PreviewSection>
            )}

            {/* 6. Key Features */}
            {form.keyFeatures.filter((f) => f.heading.trim() || f.content.trim()).length > 0 && (
              <PreviewSection title="Key Features">
                <div className="space-y-3">
                  {form.keyFeatures
                    .filter((f) => f.heading.trim() || f.content.trim())
                    .map((feature, i) => (
                      <div key={i}>
                        <p className="text-sm font-semibold text-ink mb-1">{feature.heading}</p>
                        <div
                          className="doc-prose"
                          dangerouslySetInnerHTML={{ __html: sanitizeHtml(feature.content) }}
                        />
                      </div>
                    ))}
                </div>
              </PreviewSection>
            )}

            {/* 7. Prelims Facts */}
            {previewPrelimsFacts.length > 0 && (
              <PreviewSection title="Prelims Facts">
                <div className="rounded-[2px] border border-rule overflow-hidden">
                  <table className="w-full text-sm">
                    <tbody>
                      {previewPrelimsFacts.map((row, i) => (
                        <tr key={i} className="border-b border-rule last:border-0">
                          <td className="px-3 py-2 font-label text-[11px] uppercase tracking-[0.1em] text-ink bg-paper-deep w-2/5 align-top">
                            {row.label}
                          </td>
                          <td className="px-3 py-2 text-ink-muted align-top">{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </PreviewSection>
            )}

            {/* 8. Key Terms */}
            {previewKeyTerms.length > 0 && (
              <PreviewSection title="Key Terms">
                <dl className="space-y-2">
                  {previewKeyTerms.map((kt, i) => (
                    <div key={i} className="text-sm">
                      <dt className="font-semibold text-ink inline">{kt.term}: </dt>
                      <dd className="text-ink-muted inline">{kt.definition}</dd>
                    </div>
                  ))}
                </dl>
              </PreviewSection>
            )}

            {/* 9. Mains Angles */}
            {previewMainsAngles.length > 0 && (
              <PreviewSection title="Mains Angles">
                <BulletList items={previewMainsAngles} />
              </PreviewSection>
            )}

            {/* 10. Way Forward */}
            {previewWayForward.length > 0 && (
              <PreviewSection title="Way Forward">
                <BulletList items={previewWayForward} />
              </PreviewSection>
            )}

            {/* 11. Constitutional Provisions */}
            {previewConstProvisions.length > 0 && (
              <PreviewSection title="Constitutional Provisions">
                <BulletList items={previewConstProvisions} />
              </PreviewSection>
            )}

            {/* 12. Syllabus Detail */}
            {form.syllabusDetail && (
              <PreviewSection title="Syllabus Detail">
                <p className="text-sm text-ink leading-relaxed">{form.syllabusDetail}</p>
              </PreviewSection>
            )}

          </div>
        )}
      </div>

      <ToastList toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
