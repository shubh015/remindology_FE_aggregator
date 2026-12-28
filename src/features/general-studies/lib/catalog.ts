import type { GSArticle } from '@/types/features';
import { studyOrder } from './study';

/**
 * What is actually readable, derived from published articles — never from a
 * hard-coded list — so no page links to an empty one as if it were ready.
 */

export const CONTACT_EMAIL = 'remindology2026@gmail.com';

export function mailto(subject: string, body = ''): string {
  const q = new URLSearchParams({ subject, ...(body ? { body } : {}) }).toString().replace(/\+/g, '%20');
  return `mailto:${CONTACT_EMAIL}?${q}`;
}

export const notifyHref = (topic: string) =>
  mailto(`Notify me: ${topic} notes`, `Hi Remindology team,\n\nPlease let me know when ${topic} notes are live.\n`);

export const voteHref = (topics: string) =>
  mailto(`Vote: ${topics} next`, `Hi Remindology team,\n\nI'd like notes on ${topics} next.\n`);

export const reportHref = (title: string, url: string) =>
  mailto(`Mistake in: ${title}`, `Page: ${url}\n\nWhat's wrong:\n\nWhat it should say (with source if you have one):\n`);

const norm = (s: string) => s.toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim();

/**
 * A category's own articles plus any article elsewhere tagged with the
 * category's name — e.g. the Polity note on Company Rule, tagged "Modern
 * History", also appears under Modern History. Returned in study order.
 */
export function withCrossListed<T extends GSArticle>(own: T[], all: T[], categoryName: string): T[] {
  const key = norm(categoryName);
  const seen = new Set(own.map((a) => a.id));
  const extra = all.filter((a) => !seen.has(a.id) && (a.topicTags ?? []).some((t) => norm(t) === key));
  return studyOrder([...own, ...extra]);
}

export function totalMinutes(articles: Pick<GSArticle, 'readTimeMins'>[]): number {
  return articles.reduce((n, a) => n + (a.readTimeMins || 0), 0);
}

// ── History eras ─────────────────────────────────────────────────

export type EraIconKey = 'coins' | 'castle' | 'train' | 'vote' | 'globe';

export interface EraInfo {
  label: string;
  span: string;
  question: string;
  icon: EraIconKey;
  /** Shown beside the timeline rather than on it. */
  alongside?: boolean;
}

const ERAS: [RegExp, EraInfo][] = [
  [/ancient/i, { label: 'Ancient', span: 'Prehistory to c. 8th century', question: 'How do we know what we know?', icon: 'coins' }],
  [/medieval/i, { label: 'Medieval', span: 'c. 8th to 18th century', question: 'How did new empires rule India?', icon: 'castle' }],
  [/post-independence|after 1947/i, { label: 'After 1947', span: '1947 onwards', question: 'How was a new nation built?', icon: 'vote' }],
  [/modern/i, { label: 'Modern', span: '18th century to 1947', question: 'How did a company take over?', icon: 'train' }],
  [/world/i, { label: 'World History', span: 'Global', question: 'What shaped the modern world?', icon: 'globe', alongside: true }],
];

export function eraInfo(slugOrName: string, fallbackName: string): EraInfo {
  return ERAS.find(([re]) => re.test(slugOrName))?.[1]
    ?? { label: fallbackName, span: '', question: `What should you know about ${fallbackName}?`, icon: 'globe' };
}

// ── Study paths ──────────────────────────────────────────────────

export interface StudyPath {
  /** "Ancient History", or the subject name when it has no categories. */
  name: string;
  href: string;
  subjectSlug: string;
  categorySlug?: string;
  articles: GSArticle[];
}

/** One path per category (with cross-listed articles), or one for the whole subject. */
export function buildPaths(
  subject: { slug: string; name: string },
  subjectArticles: GSArticle[],
  categories: { id: string; slug: string; name: string }[],
  allArticles: GSArticle[],
): StudyPath[] {
  if (categories.length === 0) {
    return [{
      name: subject.name,
      href: `/general-studies/${subject.slug}`,
      subjectSlug: subject.slug,
      articles: studyOrder(subjectArticles),
    }];
  }
  return categories.map((c) => ({
    name: c.name,
    href: `/general-studies/${subject.slug}/${c.slug}`,
    subjectSlug: subject.slug,
    categorySlug: c.slug,
    articles: withCrossListed(subjectArticles.filter((a) => a.categoryId === c.id), allArticles, c.name),
  }));
}

export interface ResumePoint {
  kind: 'continue' | 'start';
  path: StudyPath;
  article: GSArticle;
  number: number;
}

/**
 * Where to send the student next: the first path they have started but not
 * finished; otherwise, for a new visitor, the very first topic.
 */
export function resumePoint(paths: StudyPath[], isRead: (slug: string) => boolean): ResumePoint | null {
  const live = paths.filter((p) => p.articles.length > 0);
  const anyRead = live.some((p) => p.articles.some((a) => isRead(a.slug)));
  for (const path of live) {
    const started = path.articles.some((a) => isRead(a.slug));
    const idx = path.articles.findIndex((a) => !isRead(a.slug));
    if (started && idx >= 0) return { kind: 'continue', path, article: path.articles[idx], number: idx + 1 };
  }
  if (!anyRead && live[0]) return { kind: 'start', path: live[0], article: live[0].articles[0], number: 1 };
  // Finished every started path: the next untouched one.
  const fresh = live.find((p) => !p.articles.some((a) => isRead(a.slug)));
  return fresh ? { kind: 'start', path: fresh, article: fresh.articles[0], number: 1 } : null;
}
