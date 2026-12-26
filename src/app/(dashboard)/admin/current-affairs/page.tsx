'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Header } from '@/components/layout/header';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/store/use-auth-store';
import { currentAffairsService } from '@/services/current-affairs.service';
import {
  Send, Trash2, AlertCircle, CheckCircle2, X,
  Loader2, Newspaper, ShieldCheck, BookOpen, Tag,
  FileText, CheckCheck, XCircle, Layers, Pencil, Megaphone,
} from 'lucide-react';
import { cn } from '@/lib/utils';

// ── Constants ─────────────────────────────────────────────────────

const GS_OPTIONS = ['GS1', 'GS2', 'GS3', 'GS4', 'ESSAY'] as const;

// Monochrome theme: every GS paper renders identically, differing by label only.
const isKnownGsTag = (tag: string) => (GS_OPTIONS as readonly string[]).includes(tag);

type TabId = 'new' | 'drafts' | 'published';

const TABS: { id: TabId; label: string; icon: React.ElementType }[] = [
  { id: 'new',       label: 'New Article', icon: Send      },
  { id: 'drafts',    label: 'Drafts',      icon: FileText  },
  { id: 'published', label: 'Published',   icon: Newspaper },
];

// ── Toast ─────────────────────────────────────────────────────────

type ToastType = 'success' | 'error';
interface Toast { id: number; type: ToastType; message: string }

function ToastList({ toasts, onDismiss }: { toasts: Toast[]; onDismiss: (id: number) => void }) {
  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex flex-col gap-2 pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          className={`flex items-center gap-3 px-4 py-3 rounded-[3px] shadow-lift-2 pointer-events-auto animate-in slide-in-from-bottom-4 duration-200 text-paper ${t.type === 'success' ? 'bg-ink' : 'bg-[oklch(52%_.16_35)]'}`}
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

// ── Tag input ─────────────────────────────────────────────────────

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

// ── Confirm dialog (generic) ──────────────────────────────────────

function ConfirmDialog({
  icon, iconBg, iconColor,
  heading, body,
  confirmLabel, confirmBg,
  onConfirm, onCancel, loading,
}: {
  icon: React.ReactNode;
  iconBg: string;
  iconColor: string;
  heading: string;
  body: string;
  confirmLabel: string;
  confirmBg: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading: boolean;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-ink/40" onClick={onCancel} />
      <div className="relative bg-paper-raised border border-rule rounded-[3px] p-6 shadow-lift-2 max-w-sm w-full space-y-4">
        <div className="flex items-start gap-3">
          <div
            className="h-10 w-10 rounded-[3px] border border-rule flex items-center justify-center shrink-0"
            style={{ background: iconBg, color: iconColor }}
          >
            {icon}
          </div>
          <div>
            <p className="font-semibold text-ink">{heading}</p>
            <p className="text-xs text-ink-muted mt-1 leading-relaxed">{body}</p>
          </div>
        </div>
        <div className="flex gap-2 justify-end">
          <button
            onClick={onCancel}
            disabled={loading}
            className="px-4 py-2 text-sm font-semibold rounded-md border border-rule hover:bg-paper-deep transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className="px-4 py-2 text-sm font-semibold rounded-md text-paper hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 flex items-center gap-2"
            style={{ background: confirmBg }}
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── GS tag chips (shared render) ──────────────────────────────────

function GsTags({ tags }: { tags: string[] }) {
  return (
    <>
      {tags.map((tag) => {
        return isKnownGsTag(tag) ? (
          <span
            key={tag}
            className="ks-tag ks-tag-ink"
          >
            {tag}
          </span>
        ) : null;
      })}
    </>
  );
}

// ── Draft card ────────────────────────────────────────────────────

type ArticleLike = {
  id: string;
  title: string;
  publishedDate: string;
  gsPaperTags: string[];
  topicTags: string[];
  sourceName: string;
  summary: string;
  isImportant?: boolean;
};

function DraftCard({
  draft,
  onPublish,
  onReject,
  publishingId,
  rejectingId,
}: {
  draft: ArticleLike;
  onPublish: (id: string, title: string) => void;
  onReject: (id: string, title: string) => void;
  publishingId: string | null;
  rejectingId: string | null;
}) {
  const router  = useRouter();
  const dateStr = draft.publishedDate
    ? new Date(draft.publishedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  const isPublishing = publishingId === draft.id;
  const isRejecting  = rejectingId  === draft.id;
  const busy         = isPublishing || isRejecting;

  return (
    <div
      className="ks-card p-5 space-y-4 transition-opacity"
      style={{ opacity: busy ? 0.6 : 1 }}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0 space-y-1">
          <p className="text-sm font-semibold text-ink leading-snug">{draft.title}</p>
          <div className="flex items-center gap-2 text-[11px] text-ink-muted">
            {draft.sourceName && <span>{draft.sourceName}</span>}
            {draft.sourceName && <span>·</span>}
            <span>{dateStr}</span>
          </div>
        </div>
        <div
          className="ks-tag shrink-0"
        >
          Draft
        </div>
      </div>

      {/* Tags */}
      <div className="flex flex-wrap gap-1.5">
        <GsTags tags={draft.gsPaperTags} />
        {draft.topicTags.slice(0, 5).map((tag) => (
          <span key={tag} className="ks-tag ks-tag-outline">
            {tag}
          </span>
        ))}
      </div>

      {/* Summary preview */}
      {draft.summary && (
        <p className="text-xs text-ink-muted leading-relaxed line-clamp-3 border-l-2 border-rule-strong pl-3">
          {draft.summary}
        </p>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-1">
        <button
          onClick={() => router.push(`/admin/drafts/${draft.id}`)}
          disabled={busy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold border border-rule text-ink hover:bg-paper-deep transition-colors disabled:cursor-not-allowed cursor-pointer"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
        <button
          onClick={() => onPublish(draft.id, draft.title)}
          disabled={busy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-ink text-paper transition-colors hover:bg-ink/90 disabled:cursor-not-allowed cursor-pointer"
        >
          {isPublishing
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Publishing…</>
            : <><CheckCheck className="h-3.5 w-3.5" />Publish</>}
        </button>
        <button
          onClick={() => onReject(draft.id, draft.title)}
          disabled={busy}
          className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold border border-[oklch(52%_.16_35)]/30 text-[oklch(52%_.16_35)] hover:bg-[oklch(52%_.16_35)]/10 transition-colors disabled:cursor-not-allowed cursor-pointer"
        >
          {isRejecting
            ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Rejecting…</>
            : <><XCircle className="h-3.5 w-3.5" />Reject</>}
        </button>
      </div>
    </div>
  );
}

// ── Published article row ─────────────────────────────────────────

function ArticleRow({
  article,
  onDelete,
  onToggleImportant,
  togglingImportant,
}: {
  article: ArticleLike;
  onDelete: (id: string, title: string) => void;
  onToggleImportant: (id: string, next: boolean) => void;
  togglingImportant: boolean;
}) {
  const dateStr = article.publishedDate
    ? new Date(article.publishedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : '—';

  return (
    <div className="flex items-start gap-4 p-4 rounded-[2px] border border-rule bg-paper-raised hover:border-rule-strong transition-colors duration-150 ease-ks">
      <div className="h-8 w-8 rounded-[3px] border border-rule bg-paper-deep flex items-center justify-center shrink-0 mt-0.5">
        <Newspaper className="h-4 w-4 text-ink" />
      </div>
      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-semibold text-ink leading-snug">{article.title}</p>
          <span className="text-[11px] text-ink-muted shrink-0">{dateStr}</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <GsTags tags={article.gsPaperTags} />
          {article.topicTags.slice(0, 4).map((tag) => (
            <span key={tag} className="ks-tag ks-tag-outline">
              {tag}
            </span>
          ))}
        </div>
      </div>
      <button
        onClick={() => onToggleImportant(article.id, !article.isImportant)}
        disabled={togglingImportant}
        className={cn(
          'shrink-0 h-8 w-8 rounded-md flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50',
          article.isImportant
            ? 'text-ink bg-[color-mix(in_oklch,var(--color-gold)_16%,transparent)] border border-gold/55'
            : 'text-ink-muted hover:text-ink hover:bg-paper-gray'
        )}
        title={article.isImportant ? 'Remove landing-page card' : 'Show as landing-page card'}
      >
        <Megaphone className="h-4 w-4" />
      </button>
      <button
        onClick={() => onDelete(article.id, article.title)}
        className="shrink-0 h-8 w-8 rounded-md flex items-center justify-center text-ink-muted hover:text-[oklch(52%_.16_35)] hover:bg-[oklch(52%_.16_35)]/10 transition-colors cursor-pointer"
        title="Delete article"
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

// ── Skeleton list ─────────────────────────────────────────────────

function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex gap-4 p-4 rounded-[2px] border border-rule">
          <Skeleton className="h-9 w-9 rounded-md shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/4" />
            <div className="flex gap-2">
              <Skeleton className="h-4 w-12 rounded-[2px]" />
              <Skeleton className="h-4 w-16 rounded-[2px]" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Form default state ────────────────────────────────────────────

const EMPTY_FORM = {
  title:         '',
  content:       '',
  publishedDate: new Date().toISOString().slice(0, 10),
  gsPaperTags:   [] as string[],
  topicTags:     [] as string[],
  mainsAngle:    '',
  sourceName:    '',
  sourceUrl:     '',
};

// ── Main page ─────────────────────────────────────────────────────

export default function AdminCurrentAffairsPage() {
  const { user }  = useAuthStore();
  const router    = useRouter();
  const qc        = useQueryClient();
  const { toasts, show: showToast, dismiss } = useToast();

  useEffect(() => {
    if (user !== null && !user.is_admin && !user.isAdmin) router.replace('/dashboard');
  }, [user, router]);

  const [activeTab,   setActiveTab]   = useState<TabId>('new');
  const [form,        setForm]        = useState({ ...EMPTY_FORM });
  // Kept outside EMPTY_FORM so the admin's choice survives the form reset after each article.
  const [runAiAnalysis, setRunAiAnalysis] = useState(true);
  const [deleteTarget,      setDeleteTarget]      = useState<{ id: string; title: string } | null>(null);
  const [rejectTarget,      setRejectTarget]      = useState<{ id: string; title: string } | null>(null);
  const [publishingDraftId, setPublishingDraftId] = useState<string | null>(null);
  const [rejectingDraftId,  setRejectingDraftId]  = useState<string | null>(null);
  const [publishingDay,     setPublishingDay]     = useState<string | null>(null);  // YYYY-MM-DD

  // ── Queries ────────────────────────────────────────────────────
  const { data: drafts, isLoading: draftsLoading } = useQuery({
    queryKey: ['admin', 'current-affairs', 'drafts'],
    queryFn: () => currentAffairsService.getDrafts(),
    enabled: !!user?.is_admin || !!user?.isAdmin,
    staleTime: 0,
    retry: false,
  });

  const { data: articles, isLoading: publishedLoading } = useQuery({
    queryKey: ['admin', 'current-affairs', 'recent'],
    queryFn: () => currentAffairsService.getRecent(20),
    enabled: !!user?.is_admin || !!user?.isAdmin,
    staleTime: 0,
    retry: false,
  });

  // ── New-article publish mutation ───────────────────────────────
  const publishMutation = useMutation({
    mutationFn: () => currentAffairsService.publish({
      title:         form.title,
      content:       form.content,
      publishedDate: form.publishedDate || undefined,
      gsPaperTags:   form.gsPaperTags.length ? form.gsPaperTags : undefined,
      topicTags:     form.topicTags.length   ? form.topicTags   : undefined,
      mainsAngle:    form.mainsAngle  || undefined,
      sourceName:    form.sourceName  || undefined,
      sourceUrl:     form.sourceUrl   || undefined,
      runAiAnalysis,
    }),
    onSuccess: () => {
      showToast('success', runAiAnalysis
        ? 'Draft created! AI processing complete — review it in Drafts.'
        : 'Draft created without AI analysis — review it in Drafts.');
      setForm({ ...EMPTY_FORM });
      // The backend saves new articles as drafts, so the Drafts tab is what changes.
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'drafts'] });
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'recent'] });
      qc.invalidateQueries({ queryKey: ['current-affairs'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Publish failed. Please try again.';
      showToast('error', msg);
    },
  });

  // ── Publish-draft mutation ─────────────────────────────────────
  const publishDraftMutation = useMutation({
    mutationFn: (id: string) => currentAffairsService.publishDraft(id),
    onMutate: (id) => setPublishingDraftId(id),
    onSettled: () => setPublishingDraftId(null),
    onSuccess: () => {
      showToast('success', 'Draft published to the public feed.');
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'drafts'] });
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'recent'] });
      qc.invalidateQueries({ queryKey: ['current-affairs'] });
    },
    onError: () => showToast('error', 'Could not publish draft. Try again.'),
  });

  // ── Reject (delete) draft mutation ────────────────────────────
  const rejectMutation = useMutation({
    mutationFn: (id: string) => currentAffairsService.deleteById(id),
    onMutate: (id) => setRejectingDraftId(id),
    onSettled: () => { setRejectingDraftId(null); setRejectTarget(null); },
    onSuccess: () => {
      showToast('success', 'Draft rejected and removed.');
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'drafts'] });
    },
    onError: () => showToast('error', 'Could not reject draft. Try again.'),
  });

  // ── Publish all drafts for a date ─────────────────────────────
  const publishDayMutation = useMutation({
    mutationFn: (date: string) => currentAffairsService.publishDay(date),
    onMutate: (date) => setPublishingDay(date),
    onSettled: () => setPublishingDay(null),
    onSuccess: (data) => {
      showToast('success', `${data.published} article${data.published !== 1 ? 's' : ''} published for ${data.date}.`);
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'drafts'] });
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'recent'] });
      qc.invalidateQueries({ queryKey: ['current-affairs'] });
    },
    onError: (err: unknown) => {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message ?? 'Could not publish day. Try again.';
      showToast('error', msg);
    },
  });

  // ── Delete published article mutation ─────────────────────────
  const deleteMutation = useMutation({
    mutationFn: (id: string) => currentAffairsService.deleteById(id),
    onSuccess: () => {
      showToast('success', 'Article deleted.');
      setDeleteTarget(null);
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'recent'] });
      qc.invalidateQueries({ queryKey: ['current-affairs'] });
    },
    onError: () => showToast('error', 'Could not delete the article. Try again.'),
  });

  // ── Toggle "important" (landing-page card) mutation ─────────────
  const [togglingImportantId, setTogglingImportantId] = useState<string | null>(null);
  const toggleImportantMutation = useMutation({
    mutationFn: ({ id, isImportant }: { id: string; isImportant: boolean }) =>
      currentAffairsService.setImportant(id, isImportant),
    onMutate: ({ id }) => setTogglingImportantId(id),
    onSettled: () => setTogglingImportantId(null),
    onSuccess: (_data, { isImportant }) => {
      showToast('success', isImportant ? 'Now showing as the landing-page card.' : 'Removed from the landing-page card.');
      qc.invalidateQueries({ queryKey: ['admin', 'current-affairs', 'recent'] });
      qc.invalidateQueries({ queryKey: ['current-affairs'] });
    },
    onError: () => showToast('error', 'Could not update. Try again.'),
  });

  const set = (field: keyof typeof EMPTY_FORM, value: unknown) =>
    setForm((prev) => ({ ...prev, [field]: value }));

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) return;
    publishMutation.mutate();
  };

  const toggleGS = (tag: string) =>
    set('gsPaperTags', form.gsPaperTags.includes(tag)
      ? form.gsPaperTags.filter((t) => t !== tag)
      : [...form.gsPaperTags, tag]);

  if (!user?.is_admin && !user?.isAdmin) return null;

  const draftCount = drafts?.length ?? 0;

  return (
    <div className="flex-1 flex flex-col">
      <Header title="Current Affairs Admin" />

      <div className="flex-1 p-5 lg:p-6 max-w-4xl w-full mx-auto space-y-6">

        {/* Admin badge */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-2 font-label text-[11px] uppercase tracking-[0.14em] px-2.5 py-1 rounded-[2px] bg-paper-deep text-ink border border-rule">
            <ShieldCheck className="h-3.5 w-3.5" />
            Admin · Current Affairs Publisher
          </div>
          <span className="text-xs text-ink-muted">
            Published articles are visible to all users on the public page within seconds.
          </span>
        </div>

        {/* ── Tab bar ── */}
        <div className="flex gap-1 p-1 rounded-[2px] bg-paper-deep border border-rule w-fit">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={cn(
                'relative flex items-center gap-2 px-4 py-2 rounded-[3px] text-sm font-semibold transition-colors duration-150 ease-ks cursor-pointer',
                activeTab === id
                  ? 'bg-paper-raised text-ink border border-rule'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
              {id === 'drafts' && draftCount > 0 && (
                <span
                  className="ml-0.5 h-4.5 min-w-4.5 px-1 rounded-[2px] font-label text-[10px] tabular-nums bg-ink text-paper flex items-center justify-center"
                >
                  {draftCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* ══ NEW ARTICLE TAB ══ */}
        {activeTab === 'new' && (
          <form onSubmit={handleSubmit}>
            <div className="rounded-[2px] border border-rule bg-paper-raised p-6 space-y-5">
              <div className="space-y-1.5">
                <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Title <span className="text-[oklch(52%_.16_35)]">*</span>
                </label>
                <Input
                  value={form.title}
                  onChange={(e) => set('title', e.target.value)}
                  placeholder="e.g. India–EU Free Trade Agreement: Latest Round"
                  required
                  disabled={publishMutation.isPending}
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Article Content <span className="text-[oklch(52%_.16_35)]">*</span>
                </label>
                <Textarea
                  value={form.content}
                  onChange={(e) => set('content', e.target.value)}
                  placeholder={runAiAnalysis
                    ? 'Paste the full article text here. AI will auto-generate summary, key facts, and exam relevance…'
                    : 'Paste the full article text here. It will be saved exactly as written.'}
                  rows={8}
                  required
                  disabled={publishMutation.isPending}
                  className="resize-y min-h-32"
                />
                <p className="text-[10px] text-ink-muted">
                  {form.content.trim().split(/\s+/).filter(Boolean).length} words
                </p>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">Published Date</label>
                  <Input
                    type="date"
                    value={form.publishedDate}
                    onChange={(e) => set('publishedDate', e.target.value)}
                    disabled={publishMutation.isPending}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">Source Name</label>
                  <Input
                    value={form.sourceName}
                    onChange={(e) => set('sourceName', e.target.value)}
                    placeholder="The Hindu, PIB, IE…"
                    disabled={publishMutation.isPending}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">Source URL</label>
                  <Input
                    type="url"
                    value={form.sourceUrl}
                    onChange={(e) => set('sourceUrl', e.target.value)}
                    placeholder="https://…"
                    disabled={publishMutation.isPending}
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5" />
                  GS Paper Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {GS_OPTIONS.map((tag) => {
                    const isActive = form.gsPaperTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleGS(tag)}
                        disabled={publishMutation.isPending}
                        className={cn(
                          'font-label text-[11px] uppercase tracking-[0.1em] px-3 py-1.5 rounded-[3px] border transition-colors duration-150 ease-ks cursor-pointer disabled:opacity-50',
                          isActive ? 'bg-ink text-paper border-ink' : 'text-ink-muted border-rule-strong bg-paper-raised hover:border-ink hover:text-ink',
                        )}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted flex items-center gap-1.5">
                  <Tag className="h-3.5 w-3.5" />
                  Topic Tags
                  <span className="font-normal normal-case tracking-normal text-ink-muted ml-1">(Enter or comma to add)</span>
                </label>
                <TagInput
                  tags={form.topicTags}
                  onChange={(tags) => set('topicTags', tags)}
                  placeholder="Polity, Economy, Environment, IR…"
                />
              </div>

              <div className="space-y-1.5">
                <label className="font-label text-[11px] uppercase tracking-[0.14em] text-ink-muted">
                  Mains Angle
                  <span className="font-normal normal-case tracking-normal text-ink-muted ml-1">(optional)</span>
                </label>
                <Input
                  value={form.mainsAngle}
                  onChange={(e) => set('mainsAngle', e.target.value)}
                  placeholder="e.g. Discuss the constitutional validity of EWS reservation."
                  disabled={publishMutation.isPending}
                />
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={runAiAnalysis}
                  onChange={(e) => setRunAiAnalysis(e.target.checked)}
                  disabled={publishMutation.isPending}
                  className="mt-0.5 h-4 w-4 accent-ink cursor-pointer disabled:cursor-not-allowed"
                />
                <span className="space-y-0.5">
                  <span className="block text-sm font-semibold text-ink">Run AI analysis</span>
                  <span className="block text-xs text-ink-muted">
                    {runAiAnalysis
                      ? 'AI will generate the summary, key facts, exam relevance, places in news and 2 practice MCQs.'
                      : 'Skipped — only what you typed above is saved. No summary, key facts or MCQs.'}
                  </span>
                </span>
              </label>

              <div className="pt-1 flex items-center justify-between gap-4">
                {publishMutation.isPending && (
                  <p className="text-xs text-ink-muted flex items-center gap-2">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-ink" />
                    {runAiAnalysis ? 'AI is processing… this takes 5–10 seconds' : 'Saving draft…'}
                  </p>
                )}
                <div className="ml-auto flex items-center gap-3">
                  {(form.title || form.content) && !publishMutation.isPending && (
                    <button
                      type="button"
                      onClick={() => setForm({ ...EMPTY_FORM })}
                      className="text-xs font-semibold text-ink-muted hover:text-ink cursor-pointer"
                    >
                      Clear form
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={publishMutation.isPending || !form.title.trim() || !form.content.trim()}
                    className="flex items-center gap-2 px-6 py-2.5 rounded-md text-sm font-semibold bg-ink text-paper transition-colors hover:bg-ink/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                  >
                    {publishMutation.isPending
                      ? <><Loader2 className="h-4 w-4 animate-spin" />Publishing…</>
                      : <><Send className="h-4 w-4" />Publish</>}
                  </button>
                </div>
              </div>
            </div>
          </form>
        )}

        {/* ══ DRAFTS TAB ══ */}
        {activeTab === 'drafts' && (
          <section>
            {draftsLoading ? (
              <SkeletonList count={3} />
            ) : !drafts || drafts.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[2px] border border-dashed border-rule bg-paper-raised p-12 text-center gap-3">
                <FileText className="h-10 w-10 text-ink-faint" />
                <p className="text-sm font-semibold text-ink">No drafts pending review</p>
                <p className="text-xs text-ink-muted">Drafts from the AI pipeline will appear here for approval.</p>
              </div>
            ) : (
              <div className="space-y-8">
                {/* Group drafts by publishedDate */}
                {Array.from(
                  drafts.reduce((map, d) => {
                    const key = d.publishedDate?.slice(0, 10) ?? 'unknown';
                    if (!map.has(key)) map.set(key, []);
                    map.get(key)!.push(d);
                    return map;
                  }, new Map<string, typeof drafts>()),
                )
                  .sort(([a], [b]) => b.localeCompare(a))
                  .map(([dateKey, group]) => {
                    const d = new Date(`${dateKey}T00:00:00`);
                    const dateLabel = isNaN(d.getTime())
                      ? dateKey
                      : d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
                    const isPublishingThisDay = publishingDay === dateKey;
                    return (
                      <div key={dateKey} className="space-y-3">
                        {/* Date group header */}
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <Layers className="h-3.5 w-3.5 text-ink-muted" />
                            <span className="font-label text-[11px] uppercase tracking-[0.14em] text-ink">{dateLabel}</span>
                            <span className="ks-tag">
                              {group.length} draft{group.length !== 1 ? 's' : ''}
                            </span>
                          </div>
                          <button
                            onClick={() => publishDayMutation.mutate(dateKey)}
                            disabled={isPublishingThisDay || publishDraftMutation.isPending}
                            className="flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-ink text-paper transition-colors hover:bg-ink/90 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                          >
                            {isPublishingThisDay
                              ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Publishing all…</>
                              : <><CheckCheck className="h-3.5 w-3.5" />Publish All for this Day</>}
                          </button>
                        </div>

                        {/* Individual drafts */}
                        <div className="space-y-3 pl-3 border-l border-rule-strong">
                          {group.map((d) => (
                            <DraftCard
                              key={d.id}
                              draft={d}
                              onPublish={(id, title) => {
                                setRejectTarget(null);
                                publishDraftMutation.mutate(id);
                                void title;
                              }}
                              onReject={(id, title) => setRejectTarget({ id, title })}
                              publishingId={publishingDraftId}
                              rejectingId={rejectingDraftId}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>
        )}

        {/* ══ PUBLISHED TAB ══ */}
        {activeTab === 'published' && (
          <section>
            <div className="flex items-center justify-between mb-4">
              <p className="text-xs text-ink-muted">
                {articles ? `${articles.length} most recent published articles` : ''}
              </p>
            </div>

            {publishedLoading ? (
              <SkeletonList count={3} />
            ) : !articles || articles.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-[2px] border border-dashed border-rule bg-paper-raised p-12 text-center gap-3">
                <Newspaper className="h-10 w-10 text-ink-faint" />
                <p className="text-sm font-semibold text-ink">No articles yet</p>
                <p className="text-xs text-ink-muted">Publish your first article from the New Article tab.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {articles.map((a) => (
                  <ArticleRow
                    key={a.id}
                    article={a}
                    onDelete={(id, title) => setDeleteTarget({ id, title })}
                    onToggleImportant={(id, next) => toggleImportantMutation.mutate({ id, isImportant: next })}
                    togglingImportant={togglingImportantId === a.id}
                  />
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Delete published article confirmation */}
      {deleteTarget && (
        <ConfirmDialog
          icon={<Trash2 className="h-5 w-5" />}
          iconBg="var(--color-paper-deep)"
          iconColor="oklch(52% .16 35)"
          heading="Delete article?"
          body={`"${deleteTarget.title}" will be permanently removed from the public feed.`}
          confirmLabel="Delete"
          confirmBg="oklch(52% .16 35)"
          onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
          loading={deleteMutation.isPending}
        />
      )}

      {/* Reject draft confirmation */}
      {rejectTarget && (
        <ConfirmDialog
          icon={<XCircle className="h-5 w-5" />}
          iconBg="var(--color-paper-deep)"
          iconColor="oklch(52% .16 35)"
          heading="Reject this draft?"
          body={`"${rejectTarget.title}" will be permanently deleted and won't be published.`}
          confirmLabel="Reject"
          confirmBg="oklch(52% .16 35)"
          onConfirm={() => rejectMutation.mutate(rejectTarget.id)}
          onCancel={() => setRejectTarget(null)}
          loading={rejectMutation.isPending}
        />
      )}

      <ToastList toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
