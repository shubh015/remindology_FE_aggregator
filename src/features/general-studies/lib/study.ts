import type { GSArticle, GSFaq } from '@/types/features';

/**
 * Helpers that turn AI-written GS article text into revision-friendly pieces:
 * one fact per line, highlighted names and dates, short hooks, a study order
 * and a 3-question quick check. Everything here is derived from the article
 * data alone, so it works for any subject without new backend fields.
 */

export function stripHtml(text: string | undefined | null): string {
  if (!text) return '';
  return text.includes('<') ? text.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : text;
}

/** True when "Run AI analysis" produced anything; false means only rawContent is usable. */
export function hasAiOutput(a: Pick<GSArticle, 'summary' | 'keyPoints' | 'sections' | 'mainsAngles' | 'faqs'>): boolean {
  return Boolean(
    a.summary?.trim()
    || a.keyPoints?.length
    || a.sections?.length
    || a.mainsAngles?.length
    || a.faqs?.length,
  );
}

/** Inline Markdown → plain text: links keep their label, emphasis/code marks go. */
function stripInlineMarkdown(text: string): string {
  return text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_~`]+/g, '')
    .replace(/<[^>]+>/g, '');
}

/** Whole Markdown document → one line of plain text, e.g. for a meta description. */
export function stripMarkdown(md: string | undefined | null): string {
  if (!md) return '';
  return stripInlineMarkdown(
    md
      .replace(/```[\s\S]*?```/g, ' ')
      .replace(/^\s{0,3}#{1,6}\s+/gm, '')
      .replace(/^\s{0,3}>\s?/gm, '')
      .replace(/^\s*(?:[-*+]|\d+[.)])\s+/gm, '')
      .replace(/^\s*(?:[-*_]\s*){3,}$/gm, ' ')
      .replace(/^\s*\|?(?:\s*:?-+:?\s*\|)+\s*:?-*:?\s*$/gm, ' ')
      .replace(/\|/g, ' '),
  ).replace(/\s+/g, ' ').trim();
}

/** The "## " headings of a Markdown document (outside code fences), as plain text. */
export function markdownH2s(md: string | undefined | null): string[] {
  if (!md) return [];
  const out: string[] = [];
  let inFence = false;
  for (const line of md.split('\n')) {
    if (/^\s{0,3}(```|~~~)/.test(line)) { inFence = !inFence; continue; }
    const m = !inFence && line.match(/^\s{0,3}##\s+(.+?)\s*#*\s*$/);
    if (m) {
      const label = stripInlineMarkdown(m[1]).trim();
      if (label) out.push(label);
    }
  }
  return out;
}

// ── Splitting ─────────────────────────────────────────────────────

/** Split on a separator only when outside parentheses. */
function splitTopLevel(text: string, sep: RegExp): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      sep.lastIndex = 0;
      const m = sep.exec(text.slice(i));
      if (m && m.index === 0) {
        parts.push(text.slice(start, i));
        i += m[0].length - 1;
        start = i + 1;
      }
    }
  }
  parts.push(text.slice(start));
  return parts.map((p) => p.trim()).filter(Boolean);
}

export function splitSentences(text: string): string[] {
  return stripHtml(text)
    .split(/(?<=[.!?])\s+(?=[A-Z"'‘“(])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const trimEnd = (s: string) => s.replace(/[\s,;]+$/, '');

export interface Fact {
  /** The fact itself, or the lead-in when `items` is set. */
  text: string;
  /** Sub-items when the fact was a packed list ("include A, B, C and D"). */
  items?: string[];
}

const LIST_LEAD = /^(.*?\b(?:include|includes|including|such as|divided into|namely)\b:?)\s+(.+)$/i;

function listItems(tail: string): string[] | null {
  const items = splitTopLevel(tail.replace(/\.$/, ''), /,\s+(?:and\s+)?|\s+and\s+(?=[A-Z])/y)
    .map((s) => s.replace(/^and\s+/i, '').trim());
  if (items.length < 3) return null;
  // Every item must carry real content, so "Samhita, Brahmanas, ..." inside a
  // longer sentence is left alone rather than shredded.
  const ok = items.every((it) => it.includes('(') || it.split(/\s+/).length >= 3);
  return ok ? items : null;
}

/** Break one AI key point / paragraph into scannable facts. */
export function toFacts(text: string): Fact[] {
  const facts: Fact[] = [];
  for (const sentence of splitSentences(text)) {
    const clauses = splitTopLevel(sentence, /;\s*|,\s+while\s+/y);
    for (const raw of clauses) {
      const clause = capitalise(trimEnd(raw));
      const lead = LIST_LEAD.exec(clause);
      const leadItems = lead ? listItems(lead[2]) : null;
      if (lead && leadItems) {
        facts.push({ text: `${lead[1].replace(/:$/, '')}:`, items: leadItems.map(capitalise) });
        continue;
      }
      // "Indo-Greeks introduced X, Kushanas issued Y, and Guptas issued Z."
      const parts = splitTopLevel(clause.replace(/\.$/, ''), /,\s+(?:and\s+)?/y);
      if (parts.length >= 3 && parts.every((p) => /^(?:and\s+)?[A-Z]/.test(p) && p.split(/\s+/).length >= 4)) {
        parts.forEach((p) => facts.push({ text: capitalise(p.replace(/^and\s+/, '')) }));
        continue;
      }
      facts.push({ text: clause });
    }
  }
  return facts;
}

// ── Highlighting ──────────────────────────────────────────────────

export type Segment = { text: string; kind?: 'date' | 'name' };

const UNIT = '(?:million|lakh|thousand)';
const ERA = '(?:years ago|years|BCE|CE|BC|AD)';
const DATE_SRC = [
  // 6th–5th century BCE, 12th century
  `(?:c\\.\\s?)?\\d+(?:st|nd|rd|th)(?:\\s?[–-]\\s?\\d+(?:st|nd|rd|th))?\\s(?:century|centuries|c\\.)(?:\\s(?:BCE|CE|BC|AD))?`,
  // 1837, 10,000 BCE, 1.5 million years ago, 1920s
  `(?:c\\.\\s?)?(?:\\d{1,3}(?:,\\d{2,3})+|\\d{3,}s?|\\d+(?:\\.\\d+)?(?=\\s(?:${UNIT}|${ERA})))(?:\\s?[–-]\\s?\\d[\\d,]*)?(?:\\s${UNIT})?(?:\\s${ERA})?`,
].join('|');
const NAME_SRC = `[A-Z][\\p{L}\\d'’\\-]*(?:\\s+(?:of\\s+|de\\s+)?[A-Z][\\p{L}\\d'’\\-]*)*`;
const TOKEN = new RegExp(`(${DATE_SRC})|(${NAME_SRC})`, 'gu');

// Capitalised only because they start a sentence — not worth bolding.
const STARTERS = new Set([
  'The', 'This', 'These', 'That', 'Those', 'It', 'Its', 'In', 'On', 'At', 'A', 'An', 'As', 'By', 'For',
  'From', 'With', 'While', 'However', 'Furthermore', 'Moreover', 'Also', 'Both', 'Each', 'Every',
  'Many', 'Most', 'Some', 'Such', 'Key', 'Major', 'Main', 'Evidence', 'Early', 'Later', 'Ancient',
  'Distinct', 'Historians', 'Inscriptions', 'Literary', 'Secular', 'Foreign', 'Rock', 'Site', 'Sites',
  'Modern', 'Authored', 'Composed', 'Prehistoric', 'Archaeology', 'Reconstructing', 'Lower', 'Middle',
  'Upper', 'Microliths', 'Land-grant',
]);

export function highlight(text: string): Segment[] {
  const out: Segment[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    let idx = m.index ?? 0;
    let value = m[0];
    let kind: Segment['kind'] = m[1] ? 'date' : 'name';
    if (kind === 'name') {
      // "The Hathnora skull" → bold only "Hathnora".
      const lead = /^(The|A|An)\s+/.exec(value);
      if (lead) { idx += lead[0].length; value = value.slice(lead[0].length); }
      // Closing quote, not a possessive: 'Tipitaka' → Tipitaka.
      if (/[^s]['’]$/.test(value)) value = value.slice(0, -1);
      const atStart = idx === 0 || /[.:!?]\s+$/.test(text.slice(0, idx));
      const single = !/\s/.test(value);
      if ((atStart && single && STARTERS.has(value)) || (single && value.length < 2)) kind = undefined;
    }
    if (!kind) continue;
    if (idx > last) out.push({ text: text.slice(last, idx) });
    out.push({ text: value, kind });
    last = idx + value.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

// ── Hooks, order, icons ───────────────────────────────────────────

const wordCount = (s: string) => s.trim().split(/\s+/).length;

/** The shortest FAQ question — a curiosity hook that the article answers. */
export function openingFaq(article: Pick<GSArticle, 'faqs'>): GSFaq | null {
  const faqs = (article.faqs ?? []).filter((f) => f.question && f.answer);
  if (faqs.length === 0) return null;
  return [...faqs].sort((a, b) => wordCount(a.question) - wordCount(b.question))[0];
}

/** One short line (≤ 12 words) for a topic row, never cut mid-sentence. */
export function topicHook(article: Pick<GSArticle, 'faqs' | 'summary'>): string {
  const q = openingFaq(article);
  if (q && wordCount(q.question) <= 12) return q.question;
  const first = splitSentences(article.summary)[0] ?? '';
  const cleaned = first
    .replace(/^(?:This|The)\s+(?:article|note|chapter)\s+(?:explores|outlines|covers|discusses|describes|examines|highlights)\s+(?:the\s+)?/i, '')
    .replace(/\.$/, '');
  const words = cleaned.split(/\s+/);
  if (words.length <= 12) return capitalise(cleaned);
  // Cut at the last natural break inside the first 12 words.
  const head = words.slice(0, 12).join(' ');
  const cut = head.search(/,[^,]*$/);
  return capitalise(cut > 20 ? head.slice(0, cut) : head);
}

// Study order for history: sources first, then by era. One chronological list
// covers ancient, medieval and modern — a category only matches its own era's
// keys, so relative order holds inside each. Unmatched articles keep publish
// order, after the matched ones.
const ORDER_KEYS: RegExp[] = [
  /\bsources?\b.*\b(archaeolog|inscription|coin)/i,
  /\bsources?\b/i,
  // ancient
  /palaeolithic|paleolithic|mesolithic|hunter/i,
  /neolithic|chalcolithic|farmer/i,
  /harappa|indus/i,
  /vedic/i,
  /mahajanapada|buddh|jain/i,
  /maurya/i,
  /post-maurya|sangam|kushan|satavahana/i,
  /gupta/i,
  /harsha|pallava|chalukya|post-gupta/i,
  // medieval
  /early medieval|rajput|tripartite|\bpalas?\b|pratihara|rashtrakuta|chola/i,
  /arab|ghazni|ghori|turkish|turk/i,
  /delhi sultanate|sultanate|khalji|tughlaq|lodi|slave dynasty|mamluk/i,
  /vijayanagara|bahmani|deccan/i,
  /bhakti|sufi/i,
  /mughal|babur|akbar|aurangzeb|sur empire|sher shah/i,
  /maratha|shivaji|sikh/i,
  // modern
  /decline of the mughal|regional (states|kingdoms)|later mughal/i,
  /european|portuguese|dutch|french|east india company|carnatic/i,
  /plassey|buxar|anglo-|british (expansion|conquest)|company rule|subsidiary|doctrine of lapse/i,
  /drain|economic (impact|policies)|land revenue|permanent settlement|ryotwari|mahalwari/i,
  /reform|renaissance|brahmo|arya samaj/i,
  /1857|revolt|mutiny/i,
  /nationalism|indian national congress|moderate|extremist/i,
  /partition of bengal|swadeshi|home rule/i,
  /gandhi|non-cooperation|khilafat|champaran/i,
  /civil disobedience|salt|round table/i,
  /quit india|\bINA\b|subhas|cabinet mission/i,
  /independence|partition|mountbatten/i,
];

function orderRank(title: string): number {
  const i = ORDER_KEYS.findIndex((re) => re.test(title));
  return i === -1 ? ORDER_KEYS.length : i;
}

export function studyOrder<T extends Pick<GSArticle, 'title' | 'publishedAt'>>(articles: T[]): T[] {
  return [...articles].sort((a, b) => {
    const r = orderRank(a.title) - orderRank(b.title);
    if (r !== 0) return r;
    return new Date(a.publishedAt).getTime() - new Date(b.publishedAt).getTime();
  });
}

export type TopicIconKey =
  | 'coins' | 'scroll' | 'axe' | 'wheat' | 'landmark' | 'crown' | 'swords' | 'ship' | 'scale' | 'globe'
  | 'flame' | 'flag' | 'factory' | 'book';

const ICON_KEYS: [RegExp, TopicIconKey][] = [
  [/coin|numismatic|archaeolog|inscription/i, 'coins'],
  [/bhakti|sufi|reform|renaissance|samaj|relig/i, 'flame'],
  [/literary|text|scripture|veda|literature|\bsources?\b/i, 'scroll'],
  [/palaeolithic|paleolithic|mesolithic|hunter|stone/i, 'axe'],
  [/neolithic|chalcolithic|farm|agricultur|land revenue|settlement/i, 'wheat'],
  [/harappa|indus|temple|architecture|monument/i, 'landmark'],
  [/national|congress|gandhi|swadeshi|non-cooperation|civil disobedience|quit india|freedom|independence/i, 'flag'],
  [/maurya|gupta|mughal|sultanate|maratha|vijayanagara|rajput|chola|empire|dynast|kingdom|king/i, 'crown'],
  [/drain|econom|industr|railway/i, 'factory'],
  [/war|revolt|battle|invasion|mutiny|1857|plassey|buxar|anglo-/i, 'swords'],
  [/trade|maritime|port|european|portuguese|dutch|east india company/i, 'ship'],
  [/constitution|polity|law|court|ethic/i, 'scale'],
  [/world|international|geograph/i, 'globe'],
];

export function topicIcon(title: string): TopicIconKey {
  return ICON_KEYS.find(([re]) => re.test(title))?.[1] ?? 'book';
}

// ── Quick check ───────────────────────────────────────────────────

export interface QuickCheckItem {
  question: string;
  options: string[];
  answer: string;
}

const DATE_ONLY = new RegExp(`(${DATE_SRC})`, 'gu');

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function shuffle<T>(arr: T[], seed: string): T[] {
  return [...arr].sort((a, b) => hash(seed + String(a)) - hash(seed + String(b)));
}

function dateKind(d: string): string {
  if (/century|centuries/.test(d)) return 'century';
  if (/ago|years$/.test(d)) return 'span';
  if (/BCE|BC/.test(d)) return 'bce';
  if (/CE|AD/.test(d)) return 'ce';
  if (/^\d{4}s?$/.test(d)) return 'year';
  return 'number';
}

function formatLike(n: number, sample: string): string {
  const rounded = n >= 1000 ? Math.round(n / 100) * 100 : n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return sample.includes(',') ? rounded.toLocaleString('en-IN') : String(rounded);
}

/** Wrong-but-plausible variants of a date by shifting its numbers. */
function perturb(date: string): string[] {
  const kind = dateKind(date);
  const decade = /\ds$/.test(date);
  const shifts: ((n: number, s: string) => string)[] = kind === 'year'
    ? decade
      ? [(n) => String(n - 30), (n) => String(n + 20), (n) => String(n + 40)]
      : [(n) => String(n - 26), (n) => String(n + 19), (n) => String(n + 47)]
    : kind === 'century'
      ? [(n) => String(n + 2), (n) => String(Math.max(1, n - 2)), (n) => String(n + 4)]
      : [(n, s) => formatLike(n * 2, s), (n, s) => formatLike(n / 2, s), (n, s) => formatLike(n * 5, s)];
  return shifts.map((f) => date.replace(/\d[\d,]*(?:\.\d+)?/g, (s) => f(Number(s.replace(/,/g, '')), s)));
}

/**
 * Three fill-in-the-date MCQs built from the article's own facts. Distractors
 * come from other dates in the same article first, then shifted variants.
 */
export function buildQuickCheck(article: Pick<GSArticle, 'slug' | 'keyPoints' | 'sections'>, count = 3): QuickCheckItem[] {
  const sources = [
    ...(article.keyPoints ?? []),
    ...(article.sections ?? []).map((s) => s.content),
  ];
  const clauses = sources.flatMap((t) => splitSentences(t).flatMap((s) => splitTopLevel(s, /;\s*|,\s+while\s+/y)));
  const allDates = Array.from(new Set(clauses.flatMap((c) => [...c.matchAll(DATE_ONLY)].map((m) => m[0]))));

  const items: QuickCheckItem[] = [];
  const usedAnswers = new Set<string>();
  for (const clause of clauses) {
    if (items.length >= count) break;
    const dates = [...clause.matchAll(DATE_ONLY)].map((m) => m[0]);
    // Prefer clauses with a single date — the blank is then unambiguous.
    const answer = dates.length === 1 ? dates[0] : null;
    if (!answer || usedAnswers.has(answer) || dateKind(answer) === 'number' || clause.length > 230) continue;

    const kind = dateKind(answer);
    const pool = shuffle(allDates.filter((d) => d !== answer && dateKind(d) === kind), article.slug);
    const distractors: string[] = [];
    for (const d of [...pool, ...perturb(answer)]) {
      if (distractors.length >= 3) break;
      if (d !== answer && !distractors.includes(d)) distractors.push(d);
    }
    if (distractors.length < 3) continue;

    usedAnswers.add(answer);
    items.push({
      question: capitalise(trimEnd(clause.replace(answer, '_____'))).replace(/\.?$/, '.'),
      answer,
      options: shuffle([answer, ...distractors], clause),
    });
  }
  return items;
}
