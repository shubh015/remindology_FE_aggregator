import type { CurrentAffairsArticle, PracticeQuestion } from '@/types/features';
import { markdownExcerpt, rawToMarkdown } from '@/lib/markdown-text';

/**
 * Articles published with "Run AI analysis" off have no summary, key facts or
 * enriched sections — only the admin's raw text. These helpers let the pages
 * fall back to it and present it like an AI-analysed article.
 */
export function hasCAAiOutput(a: CurrentAffairsArticle): boolean {
  const ed = a.enrichedData;
  return Boolean(
    a.summary?.trim()
    || a.keyFacts.length
    || ed?.whyInNews?.trim()
    || ed?.keyFeatures?.length
    || ed?.prelimsFacts?.length,
  );
}

/** Short plain-text preview: the summary, else the opening of the raw text. */
export function caPreview(a: CurrentAffairsArticle): string {
  const summary = a.summary?.includes('<')
    ? a.summary.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : a.summary?.trim();
  return summary || markdownExcerpt(rawToMarkdown(a.rawContent));
}

// ── Practice questions written inline ─────────────────────────────

const MCQ_HEADING = /^##\s+.*\b(question|mcq)s?\b/i;
const MCQ_LINE = /^(.*?)\s*\(a\)\s*(.+?)\s*\(b\)\s*(.+?)\s*\(c\)\s*(.+?)\s*\(d\)\s*(.+?)\s*Answer\s*[:\-]\s*\(?([a-d])\)?[.,;:]?\s*(.*)$/i;

/**
 * "Which Census …? (a) 1961 (b) 1971 (c) 2001 (d) 2011. Answer: (b). Why…"
 * → a PracticeQuestion, or null if the line isn't in that shape.
 */
export function parseInlineMcq(line: string): PracticeQuestion | null {
  const text = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();
  const m = text.match(MCQ_LINE);
  if (!m) return null;
  const [, q, a, b, c, d, letter, rest] = m;
  const options = [a, b, c, d].map((o) => o.trim().replace(/[.;,]$/, ''));
  const correct = options['abcd'.indexOf(letter.toLowerCase())];
  // "(1) … (2) …" → " 1. … 2. …" so QuestionText shows the statements as a list.
  const question = q.trim().replace(/\s\((\d)\)\s/g, ' $1. ');
  const explanation = rest.trim().replace(/^[,;:.]\s*/, '');
  return {
    question,
    options,
    correct_answer: correct,
    explanation: explanation
      ? explanation.charAt(0).toUpperCase() + explanation.slice(1)
      : `The answer is (${letter.toLowerCase()}) ${correct}.`,
  };
}

// "- Seat ceilings: Lok Sabha …" → "- **Seat ceilings:** Lok Sabha …", the same
// bold label AI key points get.
function boldListLabels(md: string): string {
  return md.replace(/^(\s*(?:[-*+]|\d+[.)])\s+)([^:*\n[\]]{1,55}):\s+/gm, '$1**$2:** ');
}

export interface RawCAArticle {
  /** The article body as Markdown, minus any section turned into `questions`. */
  markdown: string;
  /** Questions parsed from a "Possible Prelims questions" style section. */
  questions: PracticeQuestion[];
}

/** Raw text → Markdown body + practice questions. Empty when the article has AI output. */
export function caRawArticle(a: CurrentAffairsArticle): RawCAArticle {
  if (hasCAAiOutput(a)) return { markdown: '', questions: [] };
  const lines = rawToMarkdown(a.rawContent).split('\n');
  let questions: PracticeQuestion[] = [];
  let kept = lines;
  // Several sections can be about questions ("Open questions", "Possible
  // Prelims questions"); use the first one whose every line is an MCQ we
  // understood, and otherwise leave the admin's text exactly as written.
  for (let start = 0; start < lines.length; start++) {
    if (!MCQ_HEADING.test(lines[start])) continue;
    let end = lines.findIndex((l, i) => i > start && /^##\s/.test(l));
    if (end < 0) end = lines.length;
    const parsed = lines.slice(start + 1, end).filter((l) => l.trim()).map(parseInlineMcq);
    if (parsed.length > 0 && parsed.every(Boolean)) {
      questions = parsed as PracticeQuestion[];
      kept = [...lines.slice(0, start), ...lines.slice(end)];
      break;
    }
  }
  return { markdown: boldListLabels(kept.join('\n')).trim(), questions };
}
