import type { CurrentAffairsArticle } from '@/types/features';
import { markdownExcerpt, rawToMarkdown } from '@/lib/markdown-text';

/**
 * Articles published with "Run AI analysis" off have no summary, key facts or
 * enriched sections — only the admin's raw text. These helpers let the pages
 * fall back to it.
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

/** The raw text as Markdown, or '' when the article has AI output or no raw text. */
export function caRawMarkdown(a: CurrentAffairsArticle): string {
  return hasCAAiOutput(a) ? '' : rawToMarkdown(a.rawContent);
}

/** Short plain-text preview: the summary, else the opening of the raw text. */
export function caPreview(a: CurrentAffairsArticle): string {
  const summary = a.summary?.includes('<')
    ? a.summary.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
    : a.summary?.trim();
  return summary || markdownExcerpt(rawToMarkdown(a.rawContent));
}
