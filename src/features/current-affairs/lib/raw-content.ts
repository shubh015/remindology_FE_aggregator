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
const STATEMENT_LINE = /^Statement\s+(?:1|I)\s*[:.]\s*(.+?)\s+Statement\s+(?:2|II)\s*[:.]\s*(.+?)\s+((?:Which|How many|Select)\b[^?]*\?)\s*Answer\s*[:\-]\s*(.+)$/i;
const ANSWER_LINE = /^(.*?)\s*Answer\s*[:\-]\s*(.+)$/i;

const STATEMENT_OPTIONS = ['Only Statement 1', 'Only Statement 2', 'Both Statement 1 and Statement 2', 'Neither Statement 1 nor Statement 2'];

/** "Only Statement 1 (the Rajya Sabha passed one in 2015)." → answer + explanation. */
function splitAnswer(text: string): { answer: string; explanation: string } {
  const t = text.trim();
  const paren = t.match(/^(.+?)\s*\(([^)]{3,})\)\.?$/);
  if (paren) return { answer: paren[1].trim(), explanation: paren[2].trim() };
  const m = t.match(/^(.+?)[.,;]\s+(.+)$/);
  if (m && /^[A-Z]/.test(m[2])) return { answer: m[1].trim(), explanation: m[2].trim() };
  return { answer: t.replace(/\.$/, ''), explanation: '' };
}

function sentence(text: string): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1).replace(/([^.!?])$/, '$1.') : '';
}

function statementAnswer(answer: string): number {
  const a = answer.toLowerCase();
  if (/\bboth\b/.test(a)) return 2;
  if (/\b(neither|none)\b/.test(a)) return 3;
  const one = /\b(1|i)\b/.test(a);
  const two = /\b(2|ii)\b/.test(a);
  if (one && !two) return 0;
  if (two && !one) return 1;
  return -1;
}

/** {1,2,3} of 4 → "1, 2 and 3 only"; all of them → "1, 2, 3 and 4". */
function formatCombo(nums: number[], n: number): string {
  const sorted = [...nums].sort((x, y) => x - y);
  const text = sorted.length === 1 ? String(sorted[0])
    : `${sorted.slice(0, -1).join(', ')} and ${sorted[sorted.length - 1]}`;
  return sorted.length === n ? text : `${text} only`;
}

/** Numbers named in "1, 2 and 3 only" / "All four" / "1 and 3", or null. */
function comboAnswer(answer: string, n: number): number[] | null {
  if (/\ball\b/i.test(answer)) return Array.from({ length: n }, (_, i) => i + 1);
  const nums = [...new Set((answer.match(/\d+/g) ?? []).map(Number))];
  return nums.length > 0 && nums.every((x) => x >= 1 && x <= n) ? nums : null;
}

/** Usual UPSC combinations for 3–4 numbered items, always including the right one. */
function comboOptions(correct: number[], n: number): string[] {
  const base = n === 3 ? [[1], [1, 2], [2, 3], [1, 2, 3]] : [[1, 2], [1, 2, 3], [2, 3, 4], [1, 2, 3, 4]];
  const key = (c: number[]) => [...c].sort((x, y) => x - y).join(',');
  if (!base.some((c) => key(c) === key(correct))) {
    const i = base.findIndex((c) => c.length === correct.length);
    base[i >= 0 ? i : 0] = correct;
    base.sort((x, y) => x.length - y.length || key(x).localeCompare(key(y)));
  }
  return base.map((c) => formatCombo(c, n));
}

/** Count of " 1. … 2. … 3. …" items in a question, 0 if fewer than two. */
function numberedItems(q: string): number {
  let n = 0;
  while (new RegExp(`\\s${n + 1}\\.\\s`).test(` ${q}`)) n++;
  return n >= 2 ? n : 0;
}

/**
 * One line of an inline "Possible Prelims questions" section → a
 * PracticeQuestion, or null if it has no "Answer:". Handles:
 *  - "… (a) x (b) y (c) z (d) w. Answer: (b). Why…"
 *  - "Statement 1: … Statement 2: … Which is correct? Answer: Only Statement 1"
 *  - "Which of these…? 1. x 2. y 3. z 4. w. Answer: 1, 2 and 3 only"
 * Anything else with an answer gets no options, and shows a "Show answer" card.
 */
export function parseInlineMcq(line: string): PracticeQuestion | null {
  const text = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').trim();

  const m = text.match(MCQ_LINE);
  if (m) {
    const [, q, a, b, c, d, letter, rest] = m;
    const options = [a, b, c, d].map((o) => o.trim().replace(/[.;,]$/, ''));
    const correct = options['abcd'.indexOf(letter.toLowerCase())];
    const explanation = rest.trim().replace(/^[,;:.]\s*/, '');
    return {
      // "(1) … (2) …" → " 1. … 2. …" so QuestionText shows the statements as a list.
      question: q.trim().replace(/\s\((\d)\)\s/g, ' $1. '),
      options,
      correct_answer: correct,
      explanation: sentence(explanation) || `The answer is (${letter.toLowerCase()}) ${correct}.`,
    };
  }

  const st = text.match(STATEMENT_LINE);
  if (st) {
    const [, s1, s2, ask, ans] = st;
    const { answer, explanation } = splitAnswer(ans);
    const i = statementAnswer(answer);
    if (i >= 0) {
      return {
        question: ` 1. ${sentence(s1.trim())} 2. ${sentence(s2.trim())} ${ask.trim()}`,
        options: STATEMENT_OPTIONS,
        correct_answer: STATEMENT_OPTIONS[i],
        explanation: sentence(explanation) || `The answer is ${STATEMENT_OPTIONS[i]}.`,
      };
    }
  }

  const al = text.match(ANSWER_LINE);
  if (!al || !al[1].trim()) return null;
  const question = al[1].trim();
  const { answer, explanation } = splitAnswer(al[2]);
  const n = numberedItems(question);
  const combo = n >= 3 && n <= 4 ? comboAnswer(answer, n) : null;
  if (combo) {
    const correct = formatCombo(combo, n);
    return {
      question,
      options: comboOptions(combo, n),
      correct_answer: correct,
      explanation: sentence(explanation) || `The answer is ${correct}.`,
    };
  }
  return { question, options: [], correct_answer: answer, explanation: sentence(explanation) };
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
