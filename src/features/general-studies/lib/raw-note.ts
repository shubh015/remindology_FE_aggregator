import type { GSArticle } from '@/types/features';
import { stripInlineMarkdown } from '@/lib/markdown-text';

/**
 * Notes published without AI analysis are plain Markdown. These helpers find
 * the parts worth testing yourself on: "Quick revision" one-liners
 * ("Rig Veda: 1,028 hymns") and "Practice questions" whose answer sits in
 * brackets at the end of the line ("... (Answer: Shakala)").
 */

export interface MarkdownSection {
  /** Plain-text heading; null for the text before the first "## ". */
  heading: string | null;
  body: string;
}

export function splitByH2(md: string | undefined | null): MarkdownSection[] {
  const sections: MarkdownSection[] = [];
  let heading: string | null = null;
  let body: string[] = [];
  let inFence = false;
  const push = () => {
    if (heading !== null || body.some((l) => l.trim())) sections.push({ heading, body: body.join('\n').trim() });
  };
  for (const line of (md ?? '').split(/\r?\n/)) {
    if (/^\s{0,3}(```|~~~)/.test(line)) inFence = !inFence;
    const m = !inFence && line.match(/^\s{0,3}##\s+(.+?)\s*#*\s*$/);
    if (m) {
      push();
      heading = stripInlineMarkdown(m[1]).trim();
      body = [];
    } else {
      body.push(line);
    }
  }
  push();
  return sections;
}

export const isRevisionHeading = (h: string | null) => !!h && /^quick revision\b/i.test(h);
export const isPracticeHeading = (h: string | null) => !!h && /^practice (question|mcq)s?\b/i.test(h);

/** Items of a flat Markdown list, or null when the text is anything else. */
function flatList(body: string): string[] | null {
  const lines = body.split('\n').filter((l) => l.trim());
  const items = lines.map((l) => l.match(/^\s{0,1}(?:[-*+]|\d+[.)])\s+(.+)$/)?.[1]);
  return items.length > 0 && items.every(Boolean) ? (items as string[]) : null;
}

export interface RecallFact {
  term: string | null;
  text: string;
}

/** "Term: fact" lines. Null when the section isn't a flat list with terms to recall. */
export function recallFacts(body: string): RecallFact[] | null {
  const items = flatList(body);
  if (!items) return null;
  const facts = items.map((raw) => {
    const text = stripInlineMarkdown(raw).trim();
    const k = text.indexOf(': ');
    return k >= 2 && k <= 62 ? { term: text.slice(0, k + 1), text: text.slice(k + 2) } : { term: null, text };
  });
  return facts.some((f) => f.term) ? facts : null;
}

export interface PracticeItem {
  question: string;
  answer: string | null;
}

/** Practice questions with their answer split off. Null when none has an answer to hide. */
export function practiceItems(body: string): PracticeItem[] | null {
  const items = flatList(body);
  if (!items) return null;
  const out = items.map((raw) => {
    const text = stripInlineMarkdown(raw).trim();
    const m = text.match(/^(.*?)\s*\((?:Answer|Ans)\s*:\s*(.+)\)\.?$/i);
    return m ? { question: m[1], answer: m[2].trim() } : { question: text, answer: null };
  });
  return out.some((i) => i.answer) ? out : null;
}

/** Questions with answers from a raw note, for hooks and the recall card. */
export function rawPractice(article: Partial<Pick<GSArticle, 'rawContent'>>): { question: string; answer: string }[] {
  const section = splitByH2(article.rawContent).find((s) => isPracticeHeading(s.heading));
  const items = section ? practiceItems(section.body) : null;
  return (items ?? []).filter((i): i is { question: string; answer: string } => !!i.answer);
}

/** "Chapter 1, Part 1: Texts as Sources" → the textbook numbering and the topic. */
export function splitTopicTitle(title: string): { prefix: string; rest: string } {
  const m = title.match(/^(Chapter \d+(?:, Part \d+)?:)\s+(.+)$/);
  return m ? { prefix: m[1], rest: m[2] } : { prefix: '', rest: title };
}
