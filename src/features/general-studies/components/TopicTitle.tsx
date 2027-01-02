import { splitTopicTitle } from '../lib/raw-note';

/** A topic title with any "Chapter 1, Part 1:" numbering set quietly in front. */
export function TopicTitle({ title }: { title: string }) {
  const { prefix, rest } = splitTopicTitle(title);
  return prefix ? <><span className="gs-title-pre">{prefix}</span> {rest}</> : <>{rest}</>;
}
