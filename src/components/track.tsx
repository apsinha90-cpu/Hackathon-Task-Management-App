import Link from "next/link";
import { daysBetween, plural, shortDate } from "@/lib/dates";
import { Icon } from "./ui";

/** A meeting column on the timeline. `at` is its position in percent. */
export type Stop = { id: string; date: string; at: number };

/** This meeting always sits at 75%, up to three earlier ones before it, the next one at 100%. */
export const NOW = 75;
const NEXT = 100;

export function stopsFor(
  series: { id: string; meeting_date: string }[],
  index: number,
): Stop[] {
  const first = Math.max(0, index - 3);
  return series.slice(first, index + 2).map((m, i) => ({
    id: m.id,
    date: m.meeting_date,
    at: NOW + (first + i - index) * 25,
  }));
}

/** Where a day falls between the meeting columns. */
function positionOf(date: string, stops: Stop[]) {
  if (date <= stops[0].date) return stops[0].at;
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1], stops[i]];
    if (date <= b.date) {
      const share = daysBetween(a.date, date) / Math.max(1, daysBetween(a.date, b.date));
      return a.at + share * (b.at - a.at);
    }
  }
  const last = stops[stops.length - 1];
  return Math.min(NEXT, last.at + (last.at < NEXT ? 12.5 : 0));
}

const at = (value: number) => ({ "--at": `${value.toFixed(2)}%` }) as React.CSSProperties;

function Segment({ from, to, kind = "" }: { from: number; to: number; kind?: string }) {
  if (to <= from) return null;
  const style = { "--a": `${from.toFixed(2)}%`, "--b": `${to.toFixed(2)}%` } as React.CSSProperties;
  return <span className={`seg ${kind}`} style={style} />;
}

export function TrackKey({ stops, now, today, label, links = true }: {
  stops: Stop[];
  now: string;
  today: string;
  label: string;
  links?: boolean;
}) {
  return (
    <div className="row key">
      <span>{label}</span>
      <div className="track">
        {stops.map((stop) => {
          const current = stop.id === now;
          const text = (
            <>
              <span>{current && stop.date === today ? "Today" : stop.at === NEXT ? "Next" : ""}</span>
              <span>{shortDate(stop.date)}</span>
            </>
          );
          return links ? (
            <Link key={stop.id} href={`/meetings/${stop.id}`} className="stop" style={at(stop.at)}
              aria-current={current ? "date" : undefined}>{text}</Link>
          ) : (
            <span key={stop.id} className="stop" style={at(stop.at)}>{text}</span>
          );
        })}
      </div>
      <span>Due</span>
    </div>
  );
}

/** One task's line, from the meeting that raised it to now, or to the day it was finished. */
export function Track({ stops, raisedId, raisedDate, due, asOf, carried, doneDay }: {
  stops: Stop[];
  raisedId: string;
  raisedDate: string;
  due: string;
  asOf: string;
  /** How many meetings it was carried into. 0 means it was raised in this one. */
  carried: number;
  /** Set once the task is finished. */
  doneDay?: string | null;
}) {
  const start = stops.find((s) => s.id === raisedId)?.at ?? stops[0].at;
  const raised = `Raised ${shortDate(raisedDate)}`;

  if (doneDay) {
    const end = Math.max(start, positionOf(doneDay, stops));
    return (
      <div className="track" role="img" aria-label={`${raised}, done ${shortDate(doneDay)}`}>
        <Segment from={start} to={end} kind="is-done" />
        {stops.filter((s) => s.at >= start && s.at < end).map((s) => (
          <span key={s.id} className="node is-was" style={at(s.at)} />
        ))}
        <span className="node is-end" style={at(end)}><Icon name="check" /></span>
      </div>
    );
  }

  const late = due < asOf;
  const turn = late ? Math.min(NOW, Math.max(start, positionOf(due, stops))) : NOW;
  return (
    <div className="track" role="img"
      aria-label={`${raised}, due ${shortDate(due)}${carried ? `, carried ${plural(carried, "time")}` : ""}`}>
      <Segment from={start} to={turn} />
      <Segment from={turn} to={NOW} kind="is-late" />
      <Segment from={NOW} to={NEXT} kind="is-next" />
      {stops.filter((s) => s.at >= start && s.at < NOW).map((s) => (
        <span key={s.id} className={`node ${s.date > due ? "is-late" : ""}`} style={at(s.at)} />
      ))}
      <span className={`node ${carried ? "is-now" : ""} ${late ? "is-late" : ""}`} style={at(NOW)}>
        {carried || null}
      </span>
    </div>
  );
}
