import { Children, Fragment, type ReactNode } from 'react';

const MONTH = '(?:January|February|March|April|May|June|July|August|September|October|November|December)';
// "28 December 2026", "April 2025", a leading "1990:", "Article 117(3)"
const KEY = new RegExp(`(?:\\d{1,2} )?${MONTH} \\d{4}|^\\d{4}(?=:)|Articles? \\d+[A-Z]*(?:\\(\\d+\\))?`);

/**
 * Puts the yellow marker on the first date or Article number in a line. One
 * mark per line: more than that and nothing stands out.
 */
export function markKeyFact(children: ReactNode): ReactNode {
  let done = false;
  return Children.toArray(children).map((child, i) => {
    if (done || typeof child !== 'string') return child;
    const m = KEY.exec(child);
    if (!m) return child;
    done = true;
    return (
      <Fragment key={i}>
        {child.slice(0, m.index)}<mark>{m[0]}</mark>{child.slice(m.index + m[0].length)}
      </Fragment>
    );
  });
}
