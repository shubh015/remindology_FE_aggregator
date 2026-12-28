import type { Metadata } from 'next';
import { generalStudiesService } from '@/services/general-studies.service';
import { GSSubjectClient } from './GSSubjectClient';

type Props = { params: Promise<{ subject: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { subject: subjectSlug } = await params;
  try {
    const subjects = await generalStudiesService.getSubjects();
    const subject = subjects.find((s) => s.slug === subjectSlug);
    if (!subject) return {};

    const title = `${subject.name} — General Studies`;
    const description = `${subject.name} notes for UPSC, SSC & State PSC preparation — structured categories, key points, and mains angles.`;
    return {
      title,
      description,
      alternates: { canonical: `/general-studies/${subjectSlug}` },
      openGraph: { title, description, type: 'website', url: `/general-studies/${subjectSlug}` },
    };
  } catch {
    return {};
  }
}

export default async function GSSubjectPage({ params }: Props) {
  const { subject: subjectSlug } = await params;
  // Real name on first paint instead of "Loading…".
  let names: { subjectName?: string; paper?: string } = {};
  try {
    const subject = (await generalStudiesService.getSubjects()).find((s) => s.slug === subjectSlug);
    names = { subjectName: subject?.name, paper: subject?.gsPaperTag };
  } catch {
    // Backend down — the client falls back to a title-cased slug.
  }
  return <GSSubjectClient {...names} />;
}
