import "server-only";
import { cache } from "react";
import type { Priority, Status } from "./action-items";
import { getOrganization } from "./auth";
import { dayIn } from "./dates";
import { createClient } from "./supabase/server";
import type { Category, EmailConnection } from "./todo";

// The most rows Supabase returns for one request by default.
export const MAX_ROWS = 1000;

export type Meeting = { id: string; title: string; meeting_date: string; created_at: string };

export type Task = {
  id: string;
  title: string;
  due_date: string;
  priority: Priority;
  status: Status;
  is_urgent: boolean;
  reminder_at: string | null;
  category_id: string | null;
  source_quote: string | null;
  meeting_id: string;
  /** The day it was finished, in the organization's time zone. */
  doneDay: string | null;
  attendees: { id: string; name: string; email: string | null } | null;
  task_reminders: { due_date: string; email: string; status: "queued" | "sent" | "failed" }[];
};
type TaskRow = Omit<Task, "doneDay" | "source_quote" | "is_urgent" | "reminder_at" | "category_id"> & {
  updated_at: string;
  is_urgent?: boolean | null;
  reminder_at?: string | null;
  category_id?: string | null;
  source_quote?: string | null;
  done_at?: string | null;
};

/** Meetings with the same title belong together. */
export const seriesKey = (title: string) => title.trim().toLowerCase().replace(/\s+/g, " ");

const isMissingRelation = (code?: string) => code === "42P01" || code === "PGRST205" || code === "42703";

/** Everything the signed-in user's organization has, or null without an organization. */
export const getWorkspace = cache(async () => {
  const organization = await getOrganization();
  if (!organization) return null;

  const supabase = await createClient();
  // Open tasks first, so they are the ones kept if there are too many.
  const loadTasks = (extraColumns: string) =>
    supabase
      .from("action_items")
      .select(
        `id, title, due_date, priority, status, meeting_id, updated_at, ${extraColumns}attendees(id, name, email), task_reminders(due_date, email, status)`,
      )
      .eq("organization_id", organization.id)
      .order("status")
      .order("due_date")
      .order("id")
      .limit(MAX_ROWS)
      .overrideTypes<TaskRow[], { merge: false }>();
  const [meetings, tasks, categoriesResult, connectionsResult] = await Promise.all([
    supabase
      .from("meetings")
      .select("id, title, meeting_date, created_at")
      .eq("organization_id", organization.id)
      .order("meeting_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(MAX_ROWS)
      .overrideTypes<Meeting[], { merge: false }>(),
    loadTasks("is_urgent, reminder_at, category_id, source_quote, done_at, ").then((result) =>
      // Fall back progressively if newer migrations have not been run yet.
      result.error?.code === "42703"
        ? loadTasks("source_quote, done_at, ").then((r2) =>
            r2.error?.code === "42703" ? loadTasks("") : r2,
          )
        : result,
    ),
    supabase
      .from("task_categories")
      .select("id, organization_id, parent_id, name, color, sort_order")
      .eq("organization_id", organization.id)
      .order("sort_order")
      .order("name")
      .overrideTypes<Category[], { merge: false }>(),
    supabase
      .from("user_email_connections")
      .select(
        "id, provider, account_email, status, reminders_enabled, daily_digest_enabled, daily_digest_time, weekly_recap_enabled, weekly_recap_day, connected_at",
      )
      .eq("organization_id", organization.id)
      .overrideTypes<EmailConnection[], { merge: false }>(),
  ]);
  if (meetings.error) throw new Error(`Could not load meetings (${meetings.error.code}).`);
  if (tasks.error) throw new Error(`Could not load tasks (${tasks.error.code}).`);
  if (categoriesResult.error && !isMissingRelation(categoriesResult.error.code)) {
    throw new Error(`Could not load categories (${categoriesResult.error.code}).`);
  }
  if (connectionsResult.error && !isMissingRelation(connectionsResult.error.code)) {
    throw new Error(`Could not load email connections (${connectionsResult.error.code}).`);
  }

  const todoFeaturesReady =
    !isMissingRelation(categoriesResult.error?.code) &&
    !isMissingRelation(connectionsResult.error?.code);

  const { timezone } = organization;
  const series = new Map<string, Meeting[]>();
  for (const meeting of [...meetings.data].reverse()) {
    const key = seriesKey(meeting.title);
    series.set(key, [...(series.get(key) ?? []), meeting]);
  }
  return {
    organization,
    today: dayIn(timezone, new Date()),
    meetings: new Map(meetings.data.map((m) => [m.id, m])),
    /** Meetings by series key, oldest first. */
    series,
    categories: categoriesResult.data ?? [],
    emailConnections: connectionsResult.data ?? [],
    todoFeaturesReady,
    tasks: tasks.data.map(({ updated_at, done_at, is_urgent, reminder_at, category_id, ...t }): Task => ({
      ...t,
      is_urgent: Boolean(is_urgent),
      reminder_at: reminder_at ?? null,
      category_id: category_id ?? null,
      source_quote: t.source_quote ?? null,
      doneDay: t.status === "done" ? dayIn(timezone, done_at ?? updated_at) : null,
    })),
  };
});
export type Workspace = NonNullable<Awaited<ReturnType<typeof getWorkspace>>>;

const seriesOf = (workspace: Workspace, meeting: Meeting) =>
  workspace.series.get(seriesKey(meeting.title)) ?? [meeting];

export const isLate = (task: Task, today: string) => task.status !== "done" && task.due_date < today;

/** Where a task was raised, how often it was carried over, and when it comes up next. */
export function taskMeetings(workspace: Workspace, task: Task) {
  const raised = workspace.meetings.get(task.meeting_id);
  if (!raised) return { raised, latest: undefined, next: undefined, carried: 0 };
  const series = seriesOf(workspace, raised);
  const later = series.slice(series.findIndex((m) => m.id === raised.id) + 1);
  const until = task.doneDay ?? workspace.today;
  const held = later.filter((m) => m.meeting_date <= until);
  return {
    raised,
    /** The meeting whose timeline shows this task now. */
    latest: held.at(-1) ?? raised,
    next: later.find((m) => m.meeting_date >= workspace.today),
    carried: held.length,
  };
}

/** One meeting, its neighbours in the series, and the tasks that matter in it. */
export function meetingView(workspace: Workspace, id: string) {
  const meeting = workspace.meetings.get(id);
  if (!meeting) return null;
  const series = seriesOf(workspace, meeting);
  const index = series.findIndex((m) => m.id === id);
  const position = new Map(series.map((m, i) => [m.id, i]));
  const previous = series[index - 1];
  const next = series[index + 1];

  // An older meeting is shown as it stood that day; the current one as of today.
  const past = series.slice(index + 1).some((m) => m.meeting_date <= workspace.today);
  const asOf = past ? meeting.meeting_date : workspace.today;

  const raisedAt = (task: Task) => position.get(task.meeting_id) ?? Infinity;
  const open = (task: Task) =>
    task.status !== "done" || (past && (task.doneDay ?? "") > meeting.meeting_date);
  const byDue = (a: Task, b: Task) => a.due_date.localeCompare(b.due_date);
  const earlier = workspace.tasks.filter((t) => raisedAt(t) < index);

  return {
    meeting,
    series,
    index,
    previous,
    next,
    asOf,
    raisedAt,
    open,
    carried: earlier.filter(open).sort(byDue),
    closed: earlier.filter(
      (t) => !open(t) && (t.doneDay ?? "") >= (previous?.meeting_date ?? ""),
    ),
    raised: workspace.tasks.filter((t) => t.meeting_id === id).sort(byDue),
  };
}
export type MeetingView = NonNullable<ReturnType<typeof meetingView>>;
