import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { MeetingFrame } from "@/components/meeting-frame";
import { TaskActions } from "@/components/task-controls";
import { stopsFor, Track, TrackKey } from "@/components/track";
import { Icon, Who, streamed } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/action-items";
import { dayIn, lateText, longDate, plural, relativeDay, shortDate } from "@/lib/dates";
import { describeEvent, historyMissing, type TaskEvent } from "@/lib/events";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, meetingView, taskMeetings, type Task, type Workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Meeting" };

export default streamed(async function MeetingPage({ params, searchParams }: PageProps<"/meetings/[id]">) {
  const { id } = await params;
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const view = meetingView(workspace, id);
  if (!view) notFound();
  const { meeting, series, index, previous, asOf, carried, closed, raised } = view;

  const { item } = await searchParams;
  const listed = [...carried, ...raised, ...closed];
  const selected = listed.find((t) => t.id === item) ?? listed[0];
  const stops = stopsFor(series, index);
  const late = carried.filter((t) => t.due_date < asOf).length;
  const { data: noted } = await (await createClient())
    .from("meetings").select("id").eq("id", id).neq("notes", "").maybeSingle();

  const row = (task: Task) => {
    // An older meeting shows a task as it stood that day.
    const done = view.open(task) ? null : task.doneDay;
    const lateBy = lateText(task.due_date, asOf);
    const raisedIn = workspace.meetings.get(task.meeting_id)!;
    return (
      <div className="row" key={task.id} data-on={task.id === selected.id ? "" : undefined}>
        <div className="name">
          <Link href={`/meetings/${id}?item=${task.id}#item`} scroll={false}
            aria-current={task.id === selected.id ? "true" : undefined}>{task.title}</Link>
          <Who name={task.attendees?.name} />
        </div>
        <Track stops={stops} raisedId={raisedIn.id} raisedDate={raisedIn.meeting_date}
          due={task.due_date} asOf={asOf} carried={index - view.raisedAt(task)} doneDay={done} />
        <div className="due">
          {done ? <><span>Done</span><span className="muted">{shortDate(done)}</span></>
            : lateBy ? <><span className="late">{lateBy}</span><span className="muted">Due {shortDate(task.due_date)}</span></>
            : <><span>Due {shortDate(task.due_date)}</span><span className="muted">{relativeDay(task.due_date, asOf)}</span></>}
        </div>
      </div>
    );
  };

  return (
    <MeetingFrame view={view} step="carried"
      lead={carried.length === 0
        ? previous ? "Nothing is left over from earlier meetings."
          : "The first meeting in its series. Open items carry into the next one."
        : <>
            {plural(carried.length, "item")} carried in
            {late > 0 ? <>, <span className="late">{late === 1 ? "1 is late" : `${late} are late`}</span>. Start with {late === 1 ? "that" : "those"}.</> : "."}
          </>}
      action={noted
        ? <Link className="btn primary" href={`/meetings/new?from=${id}`}><Icon name="plus" />Add the next meeting</Link>
        : <Link className="btn primary" href={`/meetings/${id}/notes`}>
            <Icon name="plus" />{meeting.meeting_date === workspace.today ? "Add today’s notes" : "Add notes"}
          </Link>}>
      {listed.length === 0 ? (
        <div className="blank">
          <h2>No items yet</h2>
          <p>
            {noted ? "No tasks came out of this meeting."
              : "Paste notes or a transcript from this meeting. You review every item before it’s saved."}
          </p>
        </div>
      ) : (
        <div className="split">
          <div className="thread">
            <TrackKey stops={stops} now={id} today={workspace.today} label="Item and owner" />
            {carried.map(row)}
            {raised.length > 0 && <><h2 className="part">Raised in this meeting</h2>{raised.map(row)}</>}
            {closed.length > 0 && previous && (
              <><h2 className="part">Closed since {longDate(previous.meeting_date)}</h2>{closed.map(row)}</>
            )}
            <div className="keyline">
              <span><i aria-hidden="true" />On time</span>
              <span><i className="l" aria-hidden="true" />Past its due date</span>
              <span><i className="n" aria-hidden="true" />Goes to the next meeting</span>
              <span>The number counts meetings carried into</span>
            </div>
          </div>
          <ItemPanel key={selected.id} task={selected} workspace={workspace} />
        </div>
      )}
    </MeetingFrame>
  );
});

async function ItemPanel({ task, workspace }: { task: Task; workspace: Workspace }) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("task_events")
    .select("id, actor_name, field, old_value, new_value, created_at")
    .eq("action_item_id", task.id)
    .neq("field", "created")
    .order("id")
    .limit(100)
    .overrideTypes<TaskEvent[], { merge: false }>();
  if (error && !historyMissing(error)) throw new Error(`Could not load the history (${error.code}).`);
  const events = data ?? [];

  const { today, organization } = workspace;
  const { raised, latest, carried } = taskMeetings(workspace, task);
  const late = task.status === "done" ? "" : lateText(task.due_date, today);
  const day = (date: string) => (date === today ? "Today" : shortDate(date));
  const history = [
    raised && {
      date: raised.meeting_date,
      text: <>Raised in the notes{task.source_quote && <q>{task.source_quote}</q>}</>,
    },
    ...events.map((e) => ({ date: dayIn(organization.timezone, e.created_at), text: describeEvent(e, "it") })),
    carried > 0 && latest && {
      date: latest.meeting_date,
      text: <>Carried in {carried === 1 ? "for the first time" : `${carried} times so far`}</>,
    },
  ].filter((h) => !!h).sort((a, b) => a.date.localeCompare(b.date));

  return (
    <aside className="panel" id="item" aria-label="Selected item">
      <h2>{task.title}</h2>
      <dl className="facts">
        <dt>Owner</dt><dd><Who name={task.attendees?.name} /></dd>
        <dt>Due</dt>
        <dd className={late ? "late" : undefined}>{shortDate(task.due_date)}{late && `, ${late}`}</dd>
        <dt>Priority</dt><dd>{task.priority[0].toUpperCase() + task.priority.slice(1)}</dd>
        <dt>Status</dt><dd>{STATUS_LABELS[task.status]}</dd>
      </dl>
      <TaskActions id={task.id} status={task.status} due={task.due_date} />
      <ol className="hist" aria-label="History">
        {history.map((h, i) => (
          <li key={i}><time dateTime={h.date}>{day(h.date)}</time><span>{h.text}</span></li>
        ))}
      </ol>
    </aside>
  );
}
