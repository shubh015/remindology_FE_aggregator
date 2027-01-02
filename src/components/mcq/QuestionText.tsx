const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

function parseQuestionText(raw: string): { intro: string; statements: string[]; outro: string } | null {
  const positions: { idx: number; len: number }[] = [];

  for (let n = 1; n <= 9; n++) {
    const startFrom =
      positions.length > 0
        ? positions[positions.length - 1].idx + positions[positions.length - 1].len
        : 0;
    // Match any whitespace + digit + period + whitespace
    const re = new RegExp(`[\\s]${n}\\.\\s`);
    const match = raw.slice(startFrom).match(re);
    if (!match) break;
    positions.push({ idx: startFrom + match.index!, len: match[0].length });
  }

  if (positions.length < 2) return null;

  const intro = raw.slice(0, positions[0].idx).trim();
  const statements = positions.map((pos, i) => {
    const from = pos.idx + pos.len;
    const to = i + 1 < positions.length ? positions[i + 1].idx : raw.length;
    return raw.slice(from, to).trim();
  });

  // "…voting rights. Which are correct?" — the closing question belongs after
  // the list, not inside the last statement.
  let outro = '';
  const last = statements[statements.length - 1];
  const tail = last.match(/^(.*?[.;])\s+((?:Which|How many|Select|Choose)\b[^.?]*\?)$/);
  if (tail) {
    statements[statements.length - 1] = tail[1];
    outro = tail[2];
  }

  return { intro, statements, outro };
}

export function QuestionText({
  text,
  introClassName,
  stmtClassName,
  numerals = 'roman',
}: {
  text: string;
  introClassName?: string;
  stmtClassName?: string;
  /** 'arabic' when the options refer to statements by number ("1 and 2 only"). */
  numerals?: 'roman' | 'arabic';
}) {
  const parsed = parseQuestionText(text);

  if (!parsed) {
    return <p className={introClassName ?? 'text-sm font-semibold leading-relaxed'}>{text}</p>;
  }

  return (
    <div className="space-y-3">
      {parsed.intro && (
        <p className={introClassName ?? 'text-sm font-semibold leading-relaxed'}>{parsed.intro}</p>
      )}
      <div className="rounded-[3px] border border-border bg-muted/40 divide-y divide-border">
        {parsed.statements.map((stmt, i) => (
          <div key={i} className="flex items-start gap-3 px-4 py-2.5">
            <span className={`font-label text-[11px] font-medium text-muted-foreground shrink-0 mt-0.5 w-6 text-center ${stmtClassName ?? ''}`}>
              {numerals === 'arabic' ? i + 1 : ROMAN[i] ?? String(i + 1)}.
            </span>
            <span className="text-sm leading-relaxed">{stmt}</span>
          </div>
        ))}
      </div>
      {parsed.outro && (
        <p className={introClassName ?? 'text-sm font-semibold leading-relaxed'}>{parsed.outro}</p>
      )}
    </div>
  );
}
