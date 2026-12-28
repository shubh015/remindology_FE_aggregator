'use client';

import { useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import {
  useGSSubjects, useGSCategories, useGSCategoryArticles,
} from '@/features/general-studies/hooks/use-general-studies';
import { useGSCatalog } from '@/features/general-studies/hooks/use-gs-catalog';
import { StudyPathView } from '@/features/general-studies/components/StudyPathView';
import { TopicIcon } from '@/features/general-studies/components/StudyKit';
import { notifyHref, withCrossListed } from '@/features/general-studies/lib/catalog';

const titleCase = (slug: string) =>
  slug.split('-').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

export function GSCategoryClient({
  subjectName, categoryName, paper,
}: {
  subjectName?: string;
  categoryName?: string;
  paper?: string;
} = {}) {
  const { subject: subjectSlug, category: categorySlug } = useParams<{ subject: string; category: string }>();
  const { data: subjects } = useGSSubjects();
  const { data: categories } = useGSCategories(subjectSlug);
  const { data: own, isLoading, isError } = useGSCategoryArticles(subjectSlug, categorySlug);
  const { allArticles } = useGSCatalog();

  const subject = subjects?.find((s) => s.slug === subjectSlug);
  const category = categories?.find((c) => c.slug === categorySlug);
  const name = category?.name ?? categoryName ?? titleCase(categorySlug);
  const parent = subject?.name ?? subjectName ?? titleCase(subjectSlug);

  // Articles from other subjects tagged with this topic (e.g. Polity's
  // Company Rule note under Modern History) join the path.
  const articles = useMemo(
    () => withCrossListed(own ?? [], allArticles, name),
    [own, allArticles, name],
  );

  return (
    <StudyPathView
      name={name}
      backHref={`/general-studies/${subjectSlug}`}
      backLabel={parent}
      paper={subject?.gsPaperTag ?? paper}
      articles={articles}
      isLoading={isLoading}
      isError={isError}
      empty={(
        <div className="flex flex-col items-center gap-3 py-10 text-center">
          <TopicIcon title={name} />
          <p className="gs-row-title m-0">{name} notes are on the way</p>
          <p className="gs-hand-label m-0! max-w-sm">
            Topics will appear here as a numbered study path, with your progress.
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-2">
            <a href={notifyHref(name)} className="btn-ink btn-sm gap-1.5">
              <Mail className="h-3.5 w-3.5" aria-hidden="true" />Notify me
            </a>
            <Link href={`/general-studies/${subjectSlug}`} className="btn-outline btn-sm gap-1.5">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />Browse {parent}
            </Link>
          </div>
        </div>
      )}
    />
  );
}
