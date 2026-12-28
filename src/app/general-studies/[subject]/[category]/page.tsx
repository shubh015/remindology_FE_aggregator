import type { Metadata } from 'next';
import { cache } from 'react';
import { generalStudiesService } from '@/services/general-studies.service';
import { GSCategoryClient } from './GSCategoryClient';

type Props = { params: Promise<{ subject: string; category: string }> };

// Shared by generateMetadata and the page, so names are fetched once.
const getNames = cache(async (subjectSlug: string, categorySlug: string) => {
  const [subjects, categories] = await Promise.all([
    generalStudiesService.getSubjects(),
    generalStudiesService.getCategories(subjectSlug),
  ]);
  return {
    subject: subjects.find((s) => s.slug === subjectSlug),
    category: categories.find((c) => c.slug === categorySlug),
  };
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject: subjectSlug, category: categorySlug } = await params;
  try {
    const { subject, category } = await getNames(subjectSlug, categorySlug);
    if (!subject || !category) return {};

    const title = `${category.name} — ${subject.name}`;
    const description = `Major topics, events & developments in ${category.name} (${subject.name}) for UPSC preparation.`;
    return {
      title,
      description,
      alternates: { canonical: `/general-studies/${subjectSlug}/${categorySlug}` },
      openGraph: { title, description, type: 'website', url: `/general-studies/${subjectSlug}/${categorySlug}` },
    };
  } catch {
    return {};
  }
}

export default async function GSCategoryPage({ params }: Props) {
  const { subject: subjectSlug, category: categorySlug } = await params;
  // Real names on first paint — avoids the title flashing as the raw slug.
  let names: { subjectName?: string; categoryName?: string; paper?: string } = {};
  try {
    const { subject, category } = await getNames(subjectSlug, categorySlug);
    names = { subjectName: subject?.name, categoryName: category?.name, paper: subject?.gsPaperTag };
  } catch {
    // Backend down — the client falls back to a title-cased slug.
  }
  return <GSCategoryClient {...names} />;
}
