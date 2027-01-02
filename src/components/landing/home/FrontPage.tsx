'use client';

import Link from 'next/link';
import { Skeleton } from '@/components/ui/skeleton';
import { useRecentCurrentAffairs } from '@/features/current-affairs/hooks/use-current-affairs';
import { caPreview } from '@/features/current-affairs/lib/raw-content';
import type { CurrentAffairsArticle } from '@/types/features';
import { InView } from './InView';

function Story({ article, lead = false }: { article: CurrentAffairsArticle; lead?: boolean }) {
  return (
    <Link href={`/current-affairs/${article.id}`} className={lead ? 'nb-story is-lead' : 'nb-story'}>
      {article.gsPaperTags.length > 0 && <span className="nb-stamp">{article.gsPaperTags.join(', ')}</span>}
      <h3>{article.title}</h3>
      <p className={lead ? 'line-clamp-6' : 'line-clamp-2'}>{caPreview(article)}</p>
    </Link>
  );
}

/** The three latest current-affairs stories, laid out as a marked-up front page. */
export function FrontPage() {
  const { data, isLoading } = useRecentCurrentAffairs(6);
  const [lead, ...rest] = (data ?? []).slice(0, 3);

  if (isLoading) return <Skeleton className="mt-10 h-96 rounded-[2px]" />;
  if (!lead) {
    return <p className="nb-lead">Today&apos;s stories are being prepared. You can read earlier ones in the archive.</p>;
  }
  return (
    <InView className={rest.length > 0 ? 'nb-front' : 'nb-front is-single'}>
      <Story article={lead} lead />
      {rest.length > 0 && <div>{rest.map((a) => <Story key={a.id} article={a} />)}</div>}
    </InView>
  );
}
