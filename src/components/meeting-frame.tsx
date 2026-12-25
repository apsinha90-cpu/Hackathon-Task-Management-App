import Link from "next/link";
import { dayDate, shortDate } from "@/lib/dates";
import type { MeetingView } from "@/lib/workspace";
import { Icon, Page } from "./ui";

/** Every step of a meeting keeps the same trail, name and steps. */
export function MeetingFrame({ view, step, lead, action, children }: {
  view: MeetingView;
  step: "carried" | "notes" | "summary";
  lead: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { meeting, previous, next, carried, raised } = view;
  const base = `/meetings/${meeting.id}`;
  const steps = [
    { key: "carried", href: base, label: "Carried in", count: carried.length },
    { key: "notes", href: `${base}/notes`, label: "Notes and review", count: raised.length },
    { key: "summary", href: `${base}/summary`, label: "Summary", count: 0 },
  ];
  return (
    <Page
      crumbs={[
        { label: "Meetings", href: "/meetings" },
        { label: meeting.title, href: base },
        { label: dayDate(meeting.meeting_date) },
      ]}
      hop={
        <>
          {previous && (
            <Link className="btn quiet" href={`/meetings/${previous.id}`} aria-label={`Previous meeting, ${shortDate(previous.meeting_date)}`}>
              <Icon name="left" />{shortDate(previous.meeting_date)}
            </Link>
          )}
          {next && (
            <Link className="btn quiet" href={`/meetings/${next.id}`} aria-label={`Next meeting, ${shortDate(next.meeting_date)}`}>
              {shortDate(next.meeting_date)}<Icon name="right" />
            </Link>
          )}
        </>
      }>
      <header className="head">
        <div><h1>{meeting.title}</h1><p>{lead}</p></div>
        {action}
      </header>
      <ol className="steps" aria-label="This meeting">
        {steps.map((s) => (
          <li key={s.key}>
            <Link href={s.href} aria-current={s.key === step ? "step" : undefined}>
              {s.label}{s.count > 0 && <b>{s.count}</b>}
            </Link>
          </li>
        ))}
      </ol>
      {children}
    </Page>
  );
}
