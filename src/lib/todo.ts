import type { Task, Workspace } from "./workspace";
import { addDays, dayDate, daysBetween, shortDate } from "./dates";

export type Category = {
  id: string;
  organization_id: string;
  parent_id: string | null;
  name: string;
  color: string;
  sort_order: number;
};

export type EmailProvider = "outlook" | "gmail";
export type RecapDay = "friday" | "sunday" | "monday";

export type EmailConnection = {
  id: string;
  provider: EmailProvider;
  account_email: string;
  status: "connected" | "pending_oauth";
  reminders_enabled: boolean;
  daily_digest_enabled: boolean;
  daily_digest_time: string;
  weekly_recap_enabled: boolean;
  weekly_recap_day: RecapDay;
  connected_at: string;
};

export const CATEGORY_COLORS = [
  "#2563eb", // blue
  "#16a34a", // green
  "#f59e0b", // amber
  "#ec4899", // pink
  "#7c3aed", // purple
  "#0ea5e9", // sky
  "#ef4444", // red
  "#4b5563", // slate
] as const;

export const PROVIDER_LABELS: Record<EmailProvider, string> = {
  outlook: "Outlook (Microsoft 365)",
  gmail: "Gmail (Google)",
};

export const RECAP_DAY_LABELS: Record<RecapDay, string> = {
  friday: "Friday",
  sunday: "Sunday",
  monday: "Monday",
};

/** Returns top-level categories with their nested subcategories. */
export function groupCategories(categories: Category[]) {
  const roots = categories
    .filter((c) => !c.parent_id)
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
  const byParent = new Map<string, Category[]>();
  for (const cat of categories) {
    if (!cat.parent_id) continue;
    const list = byParent.get(cat.parent_id) ?? [];
    list.push(cat);
    byParent.set(cat.parent_id, list);
  }
  return roots.map((root) => ({
    ...root,
    children: (byParent.get(root.id) ?? []).sort(
      (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name),
    ),
  }));
}

/** Label like "Personal / Home repairs" or just "Work". */
export function categoryPath(categories: Category[], categoryId: string | null | undefined) {
  if (!categoryId) return null;
  const map = new Map(categories.map((c) => [c.id, c]));
  const current = map.get(categoryId);
  if (!current) return null;
  if (!current.parent_id) return { label: current.name, color: current.color };
  const parent = map.get(current.parent_id);
  return {
    label: parent ? `${parent.name} / ${current.name}` : current.name,
    color: current.color,
  };
}

/** UTC weekday index: 0 = Sun, 1 = Mon, ..., 5 = Fri, 6 = Sat. */
const weekdayOf = (isoDate: string) => new Date(`${isoDate}T00:00:00Z`).getUTCDay();

/**
 * Computes the end-of-week Friday date for a given day.
 * - Mon–Fri: returns that week's Friday (0..4 days ahead).
 * - Sat/Sun: returns next week's Friday (6 or 5 days ahead).
 */
export function endOfWeekFriday(today: string) {
  const day = weekdayOf(today);
  const diff = (5 - day + 7) % 7;
  return addDays(today, diff === 0 ? 0 : diff);
}

/** Sort comparator putting urgent tasks first, then due date, then title. */
export function urgentFirst(a: Task, b: Task) {
  if (a.is_urgent !== b.is_urgent) return a.is_urgent ? -1 : 1;
  return a.due_date.localeCompare(b.due_date) || a.title.localeCompare(b.title);
}

export type DailyDigest = {
  today: string;
  friday: string;
  /** Overdue + due today (urgent first). */
  mainToday: Task[];
  /** Due tomorrow through today + 3 days. */
  nextThreeDays: Task[];
  /** Due after today + 3 days through Friday (end of week). */
  restOfWeek: Task[];
  /** Urgent tasks outside the 3 buckets? Included for badge counts. */
  urgentCount: number;
};

/**
 * Builds the 7 AM daily summary list:
 * 1. Main items for today (overdue + due today, urgent first)
 * 2. Due in the next 3 days (today + 1 .. today + 3)
 * 3. Due till end of week (Friday)
 */
export function buildDailyDigest(tasks: Task[], today: string): DailyDigest {
  const open = tasks.filter((t) => t.status !== "done");
  const next3End = addDays(today, 3);
  const friday = endOfWeekFriday(today);

  const mainToday = open.filter((t) => t.due_date <= today).sort(urgentFirst);
  const nextThreeDays = open
    .filter((t) => t.due_date > today && t.due_date <= next3End)
    .sort(urgentFirst);
  const restOfWeek =
    friday > next3End
      ? open.filter((t) => t.due_date > next3End && t.due_date <= friday).sort(urgentFirst)
      : [];

  return {
    today,
    friday,
    mainToday,
    nextThreeDays,
    restOfWeek,
    urgentCount: open.filter((t) => t.is_urgent).length,
  };
}

export type WeeklyRecap = {
  periodStart: string;
  periodEnd: string;
  done: Task[];
  missed: Task[];
  urgentOpen: Task[];
  completionRate: number;
};

/** Computes the past-7-days done vs. missed (overdue) recap. */
export function buildWeeklyRecap(tasks: Task[], today: string): WeeklyRecap {
  const periodStart = addDays(today, -6);
  const done = tasks
    .filter((t) => t.status === "done" && (t.doneDay ?? "") >= periodStart && (t.doneDay ?? "") <= today)
    .sort((a, b) => (b.doneDay ?? "").localeCompare(a.doneDay ?? ""));
  const missed = tasks
    .filter((t) => t.status !== "done" && t.due_date < today)
    .sort(urgentFirst);
  const urgentOpen = tasks.filter((t) => t.status !== "done" && t.is_urgent).sort(urgentFirst);
  const total = done.length + missed.length;
  return {
    periodStart,
    periodEnd: today,
    done,
    missed,
    urgentOpen,
    completionRate: total === 0 ? 100 : Math.round((done.length / total) * 100),
  };
}

export function formatReminderTime(reminderAt: string | null | undefined, timezone: string) {
  if (!reminderAt) return null;
  const d = new Date(reminderAt);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString("en-US", {
    timeZone: timezone,
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function escapeHtml(text: string) {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function renderTaskListHtml(tasks: Task[], workspace: Workspace) {
  if (tasks.length === 0) {
    return `<p style="color:#6b7280;margin:4px 0 16px">Nothing in this section.</p>`;
  }
  return `<ul style="margin:6px 0 18px;padding-left:18px;color:#1f2937">${tasks
    .map((t) => {
      const cat = categoryPath(workspace.categories, t.category_id);
      const urgent = t.is_urgent
        ? `<strong style="color:#b91c1c">[URGENT]</strong> `
        : "";
      const catBadge = cat
        ? ` <span style="color:#4b5563;font-size:12px">(${escapeHtml(cat.label)})</span>`
        : "";
      const late = daysBetween(t.due_date, workspace.today);
      const dueLabel =
        late > 0
          ? `<span style="color:#b91c1c">${late}d late</span>`
          : escapeHtml(shortDate(t.due_date));
      return `<li style="margin:6px 0">${urgent}${escapeHtml(t.title)}${catBadge} — ${dueLabel}</li>`;
    })
    .join("")}</ul>`;
}

/** Builds the HTML email for the 7:00 AM daily summary. */
export function renderDailyDigestEmail(digest: DailyDigest, workspace: Workspace, userName: string) {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;color:#1f2937">
      <p style="margin:0 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#6b7280">7:00 AM Daily Summary</p>
      <h1 style="margin:0 0 16px;font-size:22px">Good morning, ${escapeHtml(userName)} — ${escapeHtml(dayDate(digest.today))}</h1>
      <h2 style="font-size:15px;margin:16px 0 4px;border-bottom:1px solid #e5e7eb;padding-bottom:4px">Main items for today (${digest.mainToday.length})</h2>
      ${renderTaskListHtml(digest.mainToday, workspace)}
      <h2 style="font-size:15px;margin:16px 0 4px;border-bottom:1px solid #e5e7eb;padding-bottom:4px">Due in the next 3 days (${digest.nextThreeDays.length})</h2>
      ${renderTaskListHtml(digest.nextThreeDays, workspace)}
      <h2 style="font-size:15px;margin:16px 0 4px;border-bottom:1px solid #e5e7eb;padding-bottom:4px">Due till end of week — Friday ${escapeHtml(shortDate(digest.friday))} (${digest.restOfWeek.length})</h2>
      ${renderTaskListHtml(digest.restOfWeek, workspace)}
    </div>
  `;
  return {
    subject: `7 AM Tasks — ${dayDate(digest.today)} (${digest.mainToday.length} today${digest.urgentCount ? `, ${digest.urgentCount} urgent` : ""})`,
    html,
  };
}

/** Builds the HTML email for the weekly recap of tasks done & missed. */
export function renderWeeklyRecapEmail(recap: WeeklyRecap, workspace: Workspace, userName: string) {
  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e7eb;border-radius:8px;padding:24px;color:#1f2937">
      <p style="margin:0 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;color:#6b7280">Weekly Task Recap</p>
      <h1 style="margin:0 0 8px;font-size:22px">${escapeHtml(userName)}’s week (${escapeHtml(shortDate(recap.periodStart))} – ${escapeHtml(shortDate(recap.periodEnd))})</h1>
      <p style="margin:0 0 18px;color:#4b5563">Completion rate: <strong>${recap.completionRate}%</strong> · Done: <strong>${recap.done.length}</strong> · Missed: <strong style="color:#b91c1c">${recap.missed.length}</strong></p>
      <h2 style="font-size:15px;margin:16px 0 4px;border-bottom:1px solid #e5e7eb;padding-bottom:4px">Completed this week (${recap.done.length})</h2>
      ${renderTaskListHtml(recap.done, workspace)}
      <h2 style="font-size:15px;margin:16px 0 4px;border-bottom:1px solid #e5e7eb;padding-bottom:4px">Missed / Overdue (${recap.missed.length})</h2>
      ${renderTaskListHtml(recap.missed, workspace)}
    </div>
  `;
  return {
    subject: `Weekly Recap: ${recap.done.length} done, ${recap.missed.length} missed`,
    html,
  };
}
