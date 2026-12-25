import type { Metadata } from "next";
import Link from "next/link";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { DoneCheckbox } from "@/components/task-controls";
import { Page, streamed } from "@/components/ui";
import { STATUS_LABELS } from "@/lib/action-items";
import { getMembers, memberName, requireUser } from "@/lib/auth";
import { dayDate, lateText, plural, relativeDay } from "@/lib/dates";
import { getWorkspace, isLate, taskMeetings, type Task, type Workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "My work" };

export default streamed(async function MyWorkPage() {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { organization, today } = workspace;
  const me = (await getMembers(organization.id)).find((m) => m.user_id === user.id);

  const mine = workspace.tasks
    .filter((t) => t.status !== "done" && t.attendees?.email?.toLowerCase() === user.email.toLowerCase())
    .sort((a, b) => a.due_date.localeCompare(b.due_date));
  const late = mine.filter((t) => isLate(t, today));
  const days = Map.groupBy(mine.filter((t) => !isLate(t, today)), (t) => t.due_date);

  return (
    <Page crumbs={[{ label: organization.name, href: "/team" }, { label: "My work" }]}>
      <header className="head">
        <div>
          <h1>Your work{me && `, ${memberName(me).split(/\s+/)[0]}`}</h1>
          <p>
            {plural(mine.length, "open item")}
            {late.length > 0 && <>, <span className="late">{late.length === 1 ? "1 is late" : `${late.length} are late`}</span></>}.
          </p>
        </div>
      </header>
      {mine.length === 0 ? (
        <div className="blank">
          <h2>Nothing is waiting for you</h2>
          <p>
            Tasks appear here when their owner’s email is {user.email}. <Link href="/tasks">See
            everyone’s tasks</Link>.
          </p>
        </div>
      ) : (
        <div className="agenda">
          {late.length > 0 && (
            <section className="day">
              <div>
                <h2><span className="late">Late</span></h2>
                <p className="muted">
                  {late.length === 1 ? `Was due ${dayDate(late[0].due_date)}` : "Start with these"}
                </p>
              </div>
              <div>{late.map((t) => <Todo key={t.id} task={t} workspace={workspace} />)}</div>
            </section>
          )}
          {[...days].map(([date, tasks]) => (
            <section className="day" key={date}>
              <div>
                <h2>{dayDate(date)}</h2>
                <p className="muted">{relativeDay(date, today)}</p>
              </div>
              <div>{tasks.map((t) => <Todo key={t.id} task={t} workspace={workspace} />)}</div>
            </section>
          ))}
        </div>
      )}
    </Page>
  );
});

function Todo({ task, workspace }: { task: Task; workspace: Workspace }) {
  const { raised, latest, next } = taskMeetings(workspace, task);
  const late = lateText(task.due_date, workspace.today);
  return (
    <div className="todo">
      <DoneCheckbox id={task.id} title={task.title} status={task.status} />
      <Link className="t" href={`/meetings/${latest?.id ?? task.meeting_id}?item=${task.id}`}>{task.title}</Link>
      <span className="next">
        <span>{next ? `Comes up ${dayDate(next.meeting_date)}` : "Next meeting not set"}</span>
        <span className="muted">{raised?.title}</span>
      </span>
      <span>{late ? <span className="late">{late}</span> : STATUS_LABELS[task.status]}</span>
    </div>
  );
}
