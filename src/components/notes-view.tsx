/** The notes, with the sentence behind each task marked by that task's number. */
export function NotesView({ notes, quotes }: { notes: string; quotes: (string | null)[] }) {
  const placed = new Set<number>(); // Each task is marked once, at its first match.
  return notes.split(/\n+/).filter((line) => line.trim()).map((line, i) => {
    const speaker = /^[^:.!?]{1,40}:\s/.exec(line)?.[0] ?? "";
    const marks = quotes
      .map((quote, n) => {
        const start = quote && !placed.has(n) ? line.indexOf(quote) : -1;
        return { n, start: Math.max(start, start < 0 ? -1 : speaker.length), end: start + (quote?.length ?? 0) };
      })
      .filter((m) => m.start >= 0 && m.end > m.start)
      .sort((a, b) => a.start - b.start);

    const parts: React.ReactNode[] = [];
    let at = speaker.length;
    for (const mark of marks) {
      placed.add(mark.n);
      if (mark.start < at) {
        // Two tasks from one sentence share its mark.
        parts.push(<sup key={mark.n}>{mark.n + 1}</sup>);
        continue;
      }
      parts.push(line.slice(at, mark.start));
      parts.push(<mark key={mark.n}>{line.slice(mark.start, mark.end)}<sup>{mark.n + 1}</sup></mark>);
      at = mark.end;
    }
    return <p key={i}>{speaker && <b>{speaker}</b>}{parts}{line.slice(at)}</p>;
  });
}
