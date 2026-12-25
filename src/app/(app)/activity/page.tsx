import type { Metadata } from "next";
import Link from "next/link";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { Page, streamed } from "@/components/ui";
import { dayDate, dayIn, relativeDay } from "@/lib/dates";
import { describeEvent, historyMissing, type TaskEvent } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, taskMeetings } from "@/lib/workspace";

export const metadata: Metadata = { title: "Activity" };

const LIMIT = 200;

export default streamed(async function ActivityPage() {
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { organization, today } = workspace;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_events")
    .select("id, actor_name, field, old_value, new_value, created_at, action_item_id, action_items(title)")
    .eq("organization_id", organization.id)
    .order("id", { ascending: false })
    .limit(LIMIT)
    .overrideTypes<
      (TaskEvent & { action_item_id: string; action_items: { title: string } })[],
      { merge: false }
    >();
  if (error && !historyMissing(error)) throw new Error(`Could not load the activity (${error.code}).`);
  const events = data ?? [];

  const tasks = new Map(workspace.tasks.map((t) => [t.id, t]));
  const days = Map.groupBy(events, (e) => dayIn(organization.timezone, e.created_at));
  const time = (at: string) =>
    new Date(at).toLocaleTimeString("en-GB", {
      hour: "2-digit", minute: "2-digit", timeZone: organization.timezone,
    });
  const link = (id: string, title: string) => {
    const task = tasks.get(id);
    const meeting = task && (taskMeetings(workspace, task).latest?.id ?? task.meeting_id);
    return meeting ? <Link href={`/meetings/${meeting}?item=${id}`}>{title}</Link> : <b>{title}</b>;
  };

  return (
    <Page crumbs={[{ label: organization.name, href: "/team" }, { label: "Activity" }]}>
      <header className="head">
        <div><h1>Activity</h1><p>Who changed what, newest first.</p></div>
      </header>
      {events.length === 0 && (
        <div className="blank">
          <h2>{error ? "History isn’t being recorded yet" : "No changes yet"}</h2>
          <p>
            {error ? "Run the task_history database migration to start it. The steps are in README.md."
              : "New tasks, status moves and date changes are listed here."}
          </p>
        </div>
      )}
      <div className="agenda">
        {[...days].map(([date, list]) => (
          <section className="day" key={date}>
            <div><h2>{relativeDay(date, today)}</h2><p className="muted">{dayDate(date)}</p></div>
            <div>
              {list.map((e) => (
                <div className="line3" key={e.id}>
                  <time className="muted" dateTime={e.created_at}>{time(e.created_at)}</time>
                  <span>{describeEvent(e, link(e.action_item_id, e.action_items.title))}</span>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
      {events.length === LIMIT && <p className="muted">Only the latest {LIMIT} changes are shown.</p>}
    </Page>
  );
});
