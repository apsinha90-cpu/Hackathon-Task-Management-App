import type { Metadata } from "next";
import Link from "next/link";
import { EmailConnectionsPanel } from "@/components/email-connections";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { DoneCheckbox } from "@/components/task-controls";
import { UrgentToggle } from "@/components/todo-controls";
import { Page, streamed } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { dayDate, lateText, plural, relativeDay, shortDate } from "@/lib/dates";
import { canSendEmail } from "@/lib/email";
import {
  buildDailyDigest,
  buildWeeklyRecap,
  categoryPath,
  formatReminderTime,
} from "@/lib/todo";
import { getWorkspace, taskMeetings, type Task, type Workspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "7 AM Summary" };

export default streamed(async function SummaryPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; setup?: string; scope?: string }>;
}) {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;

  const params = await searchParams;
  const tab =
    params.tab === "recap" || params.tab === "connections" ? params.tab : "daily";
  const scope = params.scope === "team" ? "team" : "mine";

  const myTasks = workspace.tasks.filter(
    (t) => t.attendees?.email?.toLowerCase() === user.email.toLowerCase(),
  );
  const scopedTasks = scope === "team" ? workspace.tasks : myTasks;

  const digest = buildDailyDigest(scopedTasks, workspace.today);
  const recap = buildWeeklyRecap(scopedTasks, workspace.today);
  const activeConnection = workspace.emailConnections.find((c) => c.daily_digest_enabled);

  return (
    <Page
      crumbs={[
        { label: workspace.organization.name, href: "/team" },
        { label: "7 AM Summary" },
      ]}
    >
      <header className="head">
        <div>
          <h1>7 AM Summary &amp; Weekly Recap</h1>
          <p>
            {activeConnection
              ? `Scheduled daily at ${activeConnection.daily_digest_time} to ${activeConnection.account_email}.`
              : "Organized for your morning at 7:00 AM: today’s main items first, then next 3 days, then through Friday."}
          </p>
        </div>
        <div className="picks" role="group" aria-label="Task scope">
          <Link
            href={`/summary?tab=${tab}&scope=mine`}
            className="chip"
            aria-pressed={scope === "mine"}
          >
            My tasks
          </Link>
          <Link
            href={`/summary?tab=${tab}&scope=team`}
            className="chip"
            aria-pressed={scope === "team"}
          >
            All team tasks
          </Link>
        </div>
      </header>

      <ul className="steps" role="tablist">
        <li>
          <Link
            href={`/summary?tab=daily&scope=${scope}`}
            aria-current={tab === "daily" ? "page" : undefined}
          >
            7 AM Daily Summary
            <b>{digest.mainToday.length + digest.nextThreeDays.length + digest.restOfWeek.length}</b>
          </Link>
        </li>
        <li>
          <Link
            href={`/summary?tab=recap&scope=${scope}`}
            aria-current={tab === "recap" ? "page" : undefined}
          >
            Weekly Recap
            <b>{recap.done.length}/{recap.done.length + recap.missed.length}</b>
          </Link>
        </li>
        <li>
          <Link
            href={`/summary?tab=connections&scope=${scope}`}
            aria-current={tab === "connections" ? "page" : undefined}
          >
            Outlook &amp; Gmail
            <b>{workspace.emailConnections.length}</b>
          </Link>
        </li>
      </ul>

      {tab === "daily" && (
        <div className="digest-grid">
          <DigestSection
            step="1"
            title="Main items for today"
            subtitle={`Due ${dayDate(digest.today)} or overdue · urgent tasks first`}
            tasks={digest.mainToday}
            workspace={workspace}
            empty="Nothing urgent or due today."
          />
          <DigestSection
            step="2"
            title="Due in the next 3 days"
            subtitle="Upcoming focus items so nothing surprises you"
            tasks={digest.nextThreeDays}
            workspace={workspace}
            empty="No tasks due in the next 3 days."
          />
          <DigestSection
            step="3"
            title={`Due till end of week (Friday, ${shortDate(digest.friday)})`}
            subtitle="Close these out before the weekend"
            tasks={digest.restOfWeek}
            workspace={workspace}
            empty="Nothing else due before Friday."
          />
        </div>
      )}

      {tab === "recap" && (
        <div className="recap-wrap">
          <div className="stat-row">
            <div className="stat-card">
              <span className="muted">Completion rate</span>
              <strong>{recap.completionRate}%</strong>
            </div>
            <div className="stat-card">
              <span className="muted">Done (past 7 days)</span>
              <strong className="ok-text">{recap.done.length}</strong>
            </div>
            <div className="stat-card">
              <span className="muted">Missed / overdue</span>
              <strong className={recap.missed.length > 0 ? "late" : ""}>{recap.missed.length}</strong>
            </div>
            <div className="stat-card">
              <span className="muted">Urgent still open</span>
              <strong>{recap.urgentOpen.length}</strong>
            </div>
          </div>

          <div className="recap-cols">
            <section className="panel">
              <h2>Completed ({shortDate(recap.periodStart)} – {shortDate(recap.periodEnd)})</h2>
              {recap.done.length === 0 ? (
                <p className="muted">No tasks completed in the past 7 days.</p>
              ) : (
                <ul className="recap-list">
                  {recap.done.map((t) => {
                    const cat = categoryPath(workspace.categories, t.category_id);
                    return (
                      <li key={t.id}>
                        <span>{t.title}</span>
                        <span className="muted">
                          {cat ? `${cat.label} · ` : ""}
                          Done {t.doneDay ? shortDate(t.doneDay) : ""}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            <section className="panel">
              <h2>Missed / Overdue</h2>
              {recap.missed.length === 0 ? (
                <p className="muted">Zero missed tasks this week!</p>
              ) : (
                <ul className="recap-list">
                  {recap.missed.map((t) => {
                    const late = lateText(t.due_date, workspace.today);
                    return (
                      <li key={t.id}>
                        <span>
                          {t.is_urgent && <span className="urgent-badge">Urgent</span>} {t.title}
                        </span>
                        <span className="late">{late}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>
        </div>
      )}

      {tab === "connections" && (
        <EmailConnectionsPanel
          userEmail={user.email}
          connections={workspace.emailConnections}
          canSendResend={canSendEmail()}
          todoFeaturesReady={workspace.todoFeaturesReady}
          setupHint={
            params.setup === "outlook" || params.setup === "gmail" ? params.setup : undefined
          }
        />
      )}
    </Page>
  );
});

function DigestSection({
  step,
  title,
  subtitle,
  tasks,
  workspace,
  empty,
}: {
  step: string;
  title: string;
  subtitle: string;
  tasks: Task[];
  workspace: Workspace;
  empty: string;
}) {
  return (
    <section className="digest-section">
      <div className="digest-head">
        <span className="digest-step">{step}</span>
        <div>
          <h2>
            {title} <span className="muted">({plural(tasks.length, "task")})</span>
          </h2>
          <p className="muted">{subtitle}</p>
        </div>
      </div>

      {tasks.length === 0 ? (
        <p className="muted digest-empty">{empty}</p>
      ) : (
        <div className="digest-list">
          {tasks.map((task) => {
            const { latest } = taskMeetings(workspace, task);
            const late = lateText(task.due_date, workspace.today);
            const cat = categoryPath(workspace.categories, task.category_id);
            const reminder = formatReminderTime(task.reminder_at, workspace.organization.timezone);
            return (
              <div key={task.id} className={`todo-card${task.is_urgent ? " is-urgent" : ""}`}>
                <DoneCheckbox id={task.id} title={task.title} status={task.status} />
                <div className="todo-body">
                  <div className="todo-title-line">
                    <Link
                      className="t"
                      href={`/meetings/${latest?.id ?? task.meeting_id}?item=${task.id}`}
                    >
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
                  </div>
                </div>
                <div className="todo-right">
                  <UrgentToggle id={task.id} title={task.title} isUrgent={task.is_urgent} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
