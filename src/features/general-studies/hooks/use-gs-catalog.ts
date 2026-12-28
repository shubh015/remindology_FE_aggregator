'use client';

import { useCallback, useMemo } from 'react';
import { useQueries, type UseQueryResult } from '@tanstack/react-query';
import { generalStudiesService } from '@/services/general-studies.service';
import type { GSArticle, GSCategory, GSSubject } from '@/types/features';
import { useGSSubjects } from './use-general-studies';

export interface CatalogSubject {
  subject: GSSubject;
  /** Every published article in the subject, categorised or not. */
  articles: GSArticle[];
  live: boolean;
}

/**
 * All subjects with their published articles. The subject-level endpoint
 * returns every article in a subject (including those inside categories), so
 * this is one request per subject; query keys match useGSSubjectArticles so
 * the cache is shared with the subject pages.
 */
export function useGSCatalog() {
  const subjectsQ = useGSSubjects();
  const subjects = useMemo(
    () => [...(subjectsQ.data ?? [])].sort((a, b) => a.displayOrder - b.displayOrder),
    [subjectsQ.data],
  );

  // `combine` is memoised by TanStack while its inputs are stable.
  const combine = useCallback(
    (results: UseQueryResult<GSArticle[]>[]) => {
      const catalog: CatalogSubject[] = subjects.map((subject, i) => {
        const articles = results[i]?.data ?? [];
        return { subject, articles, live: articles.length > 0 };
      });
      return {
        catalog,
        allArticles: catalog.flatMap((c) => c.articles),
        loading: results.some((r) => r.isLoading),
      };
    },
    [subjects],
  );

  const { catalog, allArticles, loading } = useQueries({
    queries: subjects.map((s) => ({
      queryKey: ['general-studies', 'subject-articles', s.slug],
      queryFn: () => generalStudiesService.getArticlesBySubject(s.slug),
      staleTime: 30 * 60 * 1000,
      retry: false,
    })),
    combine,
  });

  return {
    catalog,
    allArticles,
    isLoading: subjectsQ.isLoading || loading,
    isError: subjectsQ.isError,
  };
}

/** Categories for several subjects at once (shares cache with useGSCategories). */
export function useGSCategoriesFor(subjectSlugs: string[]) {
  const combine = useCallback(
    (results: UseQueryResult<GSCategory[]>[]) => {
      const map = new Map<string, GSCategory[]>();
      subjectSlugs.forEach((slug, i) => map.set(slug, results[i]?.data ?? []));
      return map;
    },
    [subjectSlugs],
  );
  return useQueries({
    queries: subjectSlugs.map((slug) => ({
      queryKey: ['general-studies', 'categories', slug],
      queryFn: () => generalStudiesService.getCategories(slug),
      staleTime: 60 * 60 * 1000,
      retry: false,
    })),
    combine,
  });
}
