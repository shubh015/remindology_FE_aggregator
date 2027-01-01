/**
 * Plain-text helpers for article bodies stored as Markdown or as plain text
 * (articles published without AI analysis only have their raw text).
 */

/** Inline Markdown → plain text: links keep their label, emphasis/code marks go. */
export function stripInlineMarkdown(text: string): string {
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

/**
 * Raw article text → Markdown. Admins paste plain text where section titles
 * sit on their own line ("What happened", "Background") above a paragraph or
 * a "- " list. Those lines become "## " headings; everything else is left as
 * is. Text that already uses "#" headings is returned unchanged.
 */
export function rawToMarkdown(raw: string | undefined | null): string {
  if (!raw) return '';
  const text = raw.replace(/\r\n?/g, '\n');
  if (/^\s{0,3}#{1,6}\s/m.test(text)) return text;
  const lines = text.split('\n');
  return lines.map((line, i) => {
    const t = line.trim();
    const prevBlank = i === 0 || lines[i - 1].trim() === '';
    const next = lines[i + 1]?.trim() ?? '';
    const looksLikeHeading = prevBlank && next !== ''
      && t.length >= 2 && t.length <= 60
      && t.split(/\s+/).length <= 8
      && !/^([-*+>|#]|\d+[.)]\s)/.test(t)
      && !/[.,;!?]$/.test(t);
    return looksLikeHeading ? `## ${t.replace(/:$/, '')}` : line;
  }).join('\n');
}

/** Opening text of a Markdown document without its headings, e.g. for cards and meta descriptions. */
export function markdownExcerpt(md: string | undefined | null): string {
  if (!md) return '';
  return stripMarkdown(md.replace(/^\s{0,3}#{1,6}\s.*$/gm, ''));
}
