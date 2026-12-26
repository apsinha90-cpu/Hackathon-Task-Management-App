import type { Metadata } from "next";
import Link from "next/link";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { OwnerEmailForm, StatusSelect } from "@/components/task-controls";
import { CategorySelect, UrgentToggle } from "@/components/todo-controls";
import { Icon, Page, Who, streamed } from "@/components/ui";
import { lateText, plural, relativeDay, shortDate } from "@/lib/dates";
import { categoryPath } from "@/lib/todo";
import { getWorkspace, isLate, MAX_ROWS, taskMeetings, type Task, type Workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "Tasks" };

const PRIORITY_RANK = { low: 0, medium: 1, high: 2 };
const STATUS_RANK = { todo: 0, in_progress: 1, done: 2 };

/** Sort keys used in the URL. */
const COLUMNS = {
  title: { label: "Task", value: (t: Task) => t.title.toLowerCase() },
  owner: { label: "Owner", value: (t: Task) => t.attendees?.name.toLowerCase() ?? "" },
  due: { label: "Due", value: (t: Task) => t.due_date },
  priority: { label: "Priority", value: (t: Task) => PRIORITY_RANK[t.priority] },
  status: { label: "Status", value: (t: Task) => STATUS_RANK[t.status] },
  meeting: {
    label: "Meeting",
    value: (t: Task, w: Workspace) => w.meetings.get(t.meeting_id)?.title.toLowerCase() ?? "",
  },
};
type SortKey = keyof typeof COLUMNS;

const compare = (a: string | number, b: string | number) =>
  typeof a === "string" ? a.localeCompare(String(b)) : a - Number(b);

export default streamed(async function TasksPage({ searchParams }: PageProps<"/tasks">) {
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { organization, today } = workspace;

  const params = await searchParams;
  const sort: SortKey =
    typeof params.sort === "string" && Object.hasOwn(COLUMNS, params.sort)
      ? (params.sort as SortKey)
      : "due";
  const descending = params.dir === "desc";
  const query = typeof params.q === "string" ? params.q.trim() : "";

  const wanted = query.toLowerCase();
  const tasks = workspace.tasks
    .filter((t) =>
      !wanted ||
      [t.title, t.attendees?.name, workspace.meetings.get(t.meeting_id)?.title].some((text) =>
        text?.toLowerCase().includes(wanted),
      ),
    )
    .sort((a, b) => {
      const { value } = COLUMNS[sort];
      return (
        compare(value(a, workspace), value(b, workspace)) * (descending ? -1 : 1) ||
        a.due_date.localeCompare(b.due_date) ||
        a.id.localeCompare(b.id)
      );
    });
  const open = tasks.filter((t) => t.status !== "done").length;
  const late = tasks.filter((t) => isLate(t, today)).length;

  const sortLink = (key: SortKey) => {
    // The first click on priority puts high at the top.
    const dir = (key === sort ? !descending : key === "priority") ? "desc" : "asc";
    return `/tasks?${new URLSearchParams({ sort: key, dir, ...(query && { q: query }) })}`;
  };

  return (
    <Page crumbs={[{ label: organization.name, href: "/team" }, { label: "Tasks" }]}>
      <header className="head">
        <div>
          <h1>{query ? `Tasks matching “${query}”` : "Tasks"}</h1>
          <p>
            {plural(open, "open task")} across your team
            {late > 0 && <>, <span className="late">{late === 1 ? "1 is late" : `${late} are late`}</span></>}.
            {query && <> <Link href="/tasks">Show all tasks</Link></>}
          </p>
        </div>
        <Link href="/meetings/new" className="btn primary"><Icon name="plus" />New meeting</Link>
      </header>

      {tasks.length === 0 ? (
        <div className="blank">
          <h2>{query ? "Nothing matches" : "No tasks yet"}</h2>
          <p>
            {query
              ? "Try part of a task’s title, an owner’s name or a meeting."
              : "Add a meeting and its notes. You check every task before it’s saved."}
          </p>
        </div>
      ) : (
        <div className="scroll">
          <table className="table">
            <thead>
              <tr>
                {(Object.keys(COLUMNS) as SortKey[]).map((key) => (
                  <th key={key} scope="col"
                    aria-sort={key === sort ? (descending ? "descending" : "ascending") : undefined}>
                    <Link href={sortLink(key)} scroll={false}>
                      {COLUMNS[key].label}
                      <span aria-hidden="true">{key === sort ? (descending ? "↓" : "↑") : "↕"}</span>
                    </Link>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tasks.map((task) => <TaskRow key={task.id} task={task} workspace={workspace} />)}
            </tbody>
          </table>
          {workspace.tasks.length === MAX_ROWS && (
            <p className="muted">Only the first {MAX_ROWS} tasks are shown.</p>
          )}
        </div>
      )}
    </Page>
  );
});

function TaskRow({ task, workspace }: { task: Task; workspace: Workspace }) {
  const { today } = workspace;
  const { raised, latest } = taskMeetings(workspace, task);
  const owner = task.attendees;
  const late = task.status === "done" ? "" : lateText(task.due_date, today);
  const cat = categoryPath(workspace.categories, task.category_id);
  const reminder = task.task_reminders.find(
    (r) => r.due_date === task.due_date && r.email === owner?.email,
  );
  return (
    <tr>
      <td>
        <div className="todo-title-line">
          <Link className="t" href={`/meetings/${latest?.id ?? task.meeting_id}?item=${task.id}`}>
            {task.title}
          </Link>
          {task.is_urgent && <span className="urgent-badge">Urgent</span>}
          {cat && (
            <span className="cat-badge">
              <i className="cat-dot" style={{ background: cat.color }} />
              {cat.label}
            </span>
          )}
        </div>
        {workspace.categories.length > 0 && (
          <div className="task-row-tools">
            <CategorySelect
              id={task.id}
              title={task.title}
              categoryId={task.category_id}
              categories={workspace.categories}
            />
          </div>
        )}
      </td>
      <td>
        <Who name={owner?.name} />
        {owner && !owner.email && <OwnerEmailForm attendeeId={owner.id} name={owner.name} />}
      </td>
      <td>
        <div className="due">
          {late ? <span className="late">{late}</span> : <span>{shortDate(task.due_date)}</span>}
          <span className="muted">
            {task.doneDay ? `Done ${shortDate(task.doneDay)}`
              : late ? `Due ${shortDate(task.due_date)}` : relativeDay(task.due_date, today)}
          </span>
          {reminder?.status === "sent" && <span className="muted">Reminder sent</span>}
          {reminder?.status === "failed" && <span>Reminder not delivered</span>}
        </div>
      </td>
      <td>
        <div className="task-priority-cell">
          <span>{task.priority[0].toUpperCase() + task.priority.slice(1)}</span>
          <UrgentToggle id={task.id} title={task.title} isUrgent={task.is_urgent} />
        </div>
      </td>
      <td><StatusSelect id={task.id} title={task.title} status={task.status} /></td>
      <td>{raised?.title}</td>
    </tr>
  );
}
