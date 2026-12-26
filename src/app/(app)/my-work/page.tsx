import type { Metadata } from "next";
import Link from "next/link";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { DoneCheckbox } from "@/components/task-controls";
import {
  CategoryManager,
  CategorySelect,
  DeleteCategoryButton,
  QuickAddTaskForm,
  UrgentToggle,
} from "@/components/todo-controls";
import { Page, streamed } from "@/components/ui";
import { getMembers, memberName, requireUser } from "@/lib/auth";
import { dayDate, lateText, plural, relativeDay } from "@/lib/dates";
import {
  categoryPath,
  formatReminderTime,
  groupCategories,
  urgentFirst,
} from "@/lib/todo";
import { getWorkspace, isLate, taskMeetings, type Task, type Workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "My work" };

type SmartView = "all" | "today" | "urgent" | "upcoming";

export default streamed(async function MyWorkPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; cat?: string }>;
}) {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { organization, today, categories } = workspace;
  const me = (await getMembers(organization.id)).find((m) => m.user_id === user.id);

  const params = await searchParams;
  const activeCatId = typeof params.cat === "string" ? params.cat : undefined;
  const activeView: SmartView =
    !activeCatId &&
    (params.view === "today" || params.view === "urgent" || params.view === "upcoming")
      ? params.view
      : "all";

  const mineAll = workspace.tasks.filter(
    (t) => t.status !== "done" && t.attendees?.email?.toLowerCase() === user.email.toLowerCase(),
  );
  // If user has no directly assigned tasks yet, show org tasks when browsing categories or empty notice.
  const baseTasks = mineAll;

  const tree = groupCategories(categories);
  const childrenMap = new Map<string, Set<string>>();
  for (const root of tree) {
    childrenMap.set(root.id, new Set([root.id, ...root.children.map((c) => c.id)]));
  }

  const countForCat = (catId: string) => {
    const allowed = childrenMap.get(catId) ?? new Set([catId]);
    return baseTasks.filter((t) => t.category_id && allowed.has(t.category_id)).length;
  };

  const todayCount = baseTasks.filter((t) => t.due_date <= today).length;
  const urgentCount = baseTasks.filter((t) => t.is_urgent).length;
  const upcomingCount = baseTasks.filter((t) => t.due_date > today).length;

  let filtered = baseTasks;
  let heading = `My work${me ? `, ${memberName(me).split(/\s+/)[0]}` : ""}`;
  let subtitle = `${plural(baseTasks.length, "open item")}`;

  if (activeCatId) {
    const allowed = childrenMap.get(activeCatId) ?? new Set([activeCatId]);
    filtered = baseTasks.filter((t) => t.category_id && allowed.has(t.category_id));
    const info = categoryPath(categories, activeCatId);
    heading = info?.label ?? "Category";
    subtitle = `${plural(filtered.length, "open task")} in this list`;
  } else if (activeView === "today") {
    filtered = baseTasks.filter((t) => t.due_date <= today);
    heading = "My Day";
    subtitle = `${plural(filtered.length, "item")} due today or overdue`;
  } else if (activeView === "urgent") {
    filtered = baseTasks.filter((t) => t.is_urgent);
    heading = "Urgent";
    subtitle = `${plural(filtered.length, "urgent task")}`;
  } else if (activeView === "upcoming") {
    filtered = baseTasks.filter((t) => t.due_date > today);
    heading = "Upcoming";
    subtitle = `${plural(filtered.length, "planned task")}`;
  }

  filtered = [...filtered].sort(urgentFirst);
  const late = filtered.filter((t) => isLate(t, today));
  const nonLate = filtered.filter((t) => !isLate(t, today));

  return (
    <Page crumbs={[{ label: organization.name, href: "/team" }, { label: "My work" }]}>
      <div className="todo-shell">
        <aside className="todo-sidebar" aria-label="Task lists and categories">
          <nav className="todo-nav">
            <Link
              href="/my-work?view=today"
              className="todo-nav-item"
              aria-current={!activeCatId && activeView === "today" ? "page" : undefined}
            >
              <span>My Day</span>
              <span className="count">{todayCount}</span>
            </Link>
            <Link
              href="/my-work?view=urgent"
              className="todo-nav-item"
              aria-current={!activeCatId && activeView === "urgent" ? "page" : undefined}
            >
              <span>Urgent</span>
              <span className={`count${urgentCount > 0 ? " is-urgent" : ""}`}>{urgentCount}</span>
            </Link>
            <Link
              href="/my-work?view=upcoming"
              className="todo-nav-item"
              aria-current={!activeCatId && activeView === "upcoming" ? "page" : undefined}
            >
              <span>Upcoming</span>
              <span className="count">{upcomingCount}</span>
            </Link>
            <Link
              href="/my-work"
              className="todo-nav-item"
              aria-current={!activeCatId && activeView === "all" ? "page" : undefined}
            >
              <span>All tasks</span>
              <span className="count">{baseTasks.length}</span>
            </Link>
            <Link href="/summary" className="todo-nav-item summary-link">
              <span>7 AM Summary &amp; Recap</span>
              <span className="count">→</span>
            </Link>
          </nav>

          <div className="cat-section">
            <h2 className="cat-heading">Categories</h2>
            {tree.length === 0 ? (
              <p className="muted sidebar-note">
                Group tasks into categories like Work and Personal, with project sub-categories
                like Home repairs and Kids.
              </p>
            ) : (
              <ul className="cat-tree">
                {tree.map((parent) => (
                  <li key={parent.id}>
                    <div className="cat-row">
                      <Link
                        href={`/my-work?cat=${parent.id}`}
                        className="todo-nav-item"
                        aria-current={activeCatId === parent.id ? "page" : undefined}
                      >
                        <span className="cat-label">
                          <i className="cat-dot" style={{ background: parent.color }} />
                          {parent.name}
                        </span>
                        <span className="count">{countForCat(parent.id)}</span>
                      </Link>
                      <DeleteCategoryButton id={parent.id} name={parent.name} />
                    </div>
                    {parent.children.length > 0 && (
                      <ul className="cat-sub">
                        {parent.children.map((sub) => (
                          <li key={sub.id} className="cat-row">
                            <Link
                              href={`/my-work?cat=${sub.id}`}
                              className="todo-nav-item"
                              aria-current={activeCatId === sub.id ? "page" : undefined}
                            >
                              <span className="cat-label">
                                <i className="cat-dot" style={{ background: sub.color }} />
                                {sub.name}
                              </span>
                              <span className="count">{countForCat(sub.id)}</span>
                            </Link>
                            <DeleteCategoryButton id={sub.id} name={sub.name} />
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <CategoryManager
              categories={categories}
              todoFeaturesReady={workspace.todoFeaturesReady}
            />
          </div>
        </aside>

        <section className="todo-main">
          <header className="head todo-head">
            <div>
              <h1>{heading}</h1>
              <p>
                {subtitle}
                {late.length > 0 && (
                  <>
                    , <span className="late">{late.length === 1 ? "1 is late" : `${late.length} are late`}</span>
                  </>
                )}
                .
              </p>
            </div>
            <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <Link href="/meetings/new" className="btn primary">From meeting notes</Link>
              <Link href="/summary" className="btn">7 AM Summary</Link>
            </div>
          </header>

          <QuickAddTaskForm
            categories={categories}
            defaultDue={today}
            defaultCategoryId={activeCatId}
          />

          {filtered.length === 0 ? (
            <div className="blank">
              <h2>Nothing here yet</h2>
              <p>
                Add a task above, or assign a task owner’s email to {user.email}.{" "}
                <Link href="/tasks">See all team tasks</Link>.
              </p>
            </div>
          ) : (
            <div className="agenda">
              {late.length > 0 && (
                <section className="day">
                  <div>
                    <h2><span className="late">Late</span></h2>
                    <p className="muted">Start with these</p>
                  </div>
                  <div>
                    {late.map((t) => (
                      <TodoRow key={t.id} task={t} workspace={workspace} />
                    ))}
                  </div>
                </section>
              )}
              {nonLate.length > 0 && (
                <section className="day">
                  <div>
                    <h2>Upcoming</h2>
                    <p className="muted">{plural(nonLate.length, "task")}</p>
                  </div>
                  <div>
                    {nonLate.map((t) => (
                      <TodoRow key={t.id} task={t} workspace={workspace} />
                    ))}
                  </div>
                </section>
              )}
            </div>
          )}
        </section>
      </div>
    </Page>
  );
});

function TodoRow({ task, workspace }: { task: Task; workspace: Workspace }) {
  const { raised, latest } = taskMeetings(workspace, task);
  const late = lateText(task.due_date, workspace.today);
  const reminder = formatReminderTime(task.reminder_at, workspace.organization.timezone);
  const cat = categoryPath(workspace.categories, task.category_id);

  return (
    <div className={`todo-card${task.is_urgent ? " is-urgent" : ""}`}>
      <DoneCheckbox id={task.id} title={task.title} status={task.status} />
      <div className="todo-body">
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
        <div className="todo-meta">
          <span className={late ? "late" : "muted"}>
            {late ? `${late} · due ${dayDate(task.due_date)}` : `${dayDate(task.due_date)} (${relativeDay(task.due_date, workspace.today)})`}
          </span>
          {reminder && <span className="muted">· Reminder: {reminder}</span>}
          {raised && <span className="muted">· {raised.title}</span>}
        </div>
      </div>
      <div className="todo-right">
        <CategorySelect
          id={task.id}
          title={task.title}
          categoryId={task.category_id}
          categories={workspace.categories}
        />
        <UrgentToggle id={task.id} title={task.title} isUrgent={task.is_urgent} />
      </div>
    </div>
  );
}
