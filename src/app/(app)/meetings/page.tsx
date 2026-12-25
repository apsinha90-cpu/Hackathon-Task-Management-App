import type { Metadata } from "next";
import Link from "next/link";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { Icon, Page, streamed } from "@/components/ui";
import { dayDate, plural } from "@/lib/dates";
import { getWorkspace, isLate, seriesKey } from "@/lib/workspace";

export const metadata: Metadata = { title: "Meetings" };

export default streamed(async function MeetingsPage() {
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { organization, today, meetings, tasks } = workspace;

  const openTasks = Map.groupBy(tasks.filter((t) => t.status !== "done"), (t) =>
    seriesKey(meetings.get(t.meeting_id)?.title ?? ""));
  const rows = [...workspace.series].map(([key, list]) => {
    const open = openTasks.get(key) ?? [];
    return {
      key,
      count: list.length,
      // The meeting to open: the latest one held, or the first one planned.
      current: list.findLast((m) => m.meeting_date <= today) ?? list[0],
      next: list.find((m) => m.meeting_date > today),
      open: open.length,
      late: open.filter((t) => isLate(t, today)).length,
    };
  }).sort((a, b) => b.current.meeting_date.localeCompare(a.current.meeting_date));

  return (
    <Page crumbs={[{ label: organization.name, href: "/team" }, { label: "Meetings" }]}>
      <header className="head">
        <div>
          <h1>Meetings</h1>
          <p>Meetings with the same title are linked, so open tasks carry into the next one.</p>
        </div>
        <Link href="/meetings/new" className="btn primary"><Icon name="plus" />New meeting</Link>
      </header>
      {rows.length === 0 ? (
        <div className="blank">
          <h2>No meetings yet</h2>
          <p>Add one with its notes. You review every item before it’s saved.</p>
        </div>
      ) : (
        <div className="agenda">
          {rows.map(({ key, count, current, next, open, late }) => (
            <div className="series" key={key}>
              <div className="due">
                <Link className="t" href={`/meetings/${current.id}`}>{current.title}</Link>
                <span className="muted">{plural(count, "meeting")}</span>
              </div>
              <div className="due">
                <span>{dayDate(current.meeting_date)}</span>
                <span className="muted">{next ? `Next ${dayDate(next.meeting_date)}` : "Next not set"}</span>
              </div>
              <div className="due">
                <span>{plural(open, "open item")}</span>
                {late > 0 && <span className="late">{late} late</span>}
              </div>
              <Link className="btn" href={`/meetings/new?from=${current.id}`}
                aria-label={`Add the next ${current.title}`}>Add next</Link>
            </div>
          ))}
        </div>
      )}
    </Page>
  );
});
