import "server-only";
import { dayDate, lateText, longDate, plural } from "./dates";
import type { MeetingView, Task, Workspace } from "./workspace";

const escape = (text: string) =>
  text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const LATE = "color:#BE2323;font-weight:600";
const CELL = "padding:12px 12px 12px 0;border-top:1px solid #DAD5D1;vertical-align:top;text-align:left";

/** The summary email. The preview shows this same HTML, so people get what was checked. */
export function buildSummary({ today }: Workspace, view: MeetingView) {
  const { meeting, asOf } = view;
  const isLate = (t: Task) => t.due_date < asOf;
  const raised = view.raised.filter(view.open);
  const groups = [
    { title: "Late", late: true, tasks: [...view.carried, ...raised].filter(isLate) },
    {
      title: meeting.meeting_date === today ? "New today" : "New from this meeting",
      late: false,
      tasks: raised.filter((t) => !isLate(t)),
    },
    { title: "Still open", late: false, tasks: view.carried.filter((t) => !isLate(t)) },
  ].filter((g) => g.tasks.length);
  const count = groups.reduce((sum, g) => sum + g.tasks.length, 0);
  const subject = `${meeting.title}, ${longDate(meeting.meeting_date)}: ${plural(count, "open item")}`;

  const row = (t: Task) => `<tr>
<td style="${CELL}">${escape(t.title)}</td>
<td style="${CELL};width:104px">${escape(t.attendees?.name.split(/\s+/)[0] ?? "No owner")}</td>
<td style="${CELL};width:104px;${isLate(t) ? LATE : ""}">${isLate(t) ? lateText(t.due_date, asOf) : dayDate(t.due_date)}</td>
</tr>`;
  const html = `<div style="font-family:'Schibsted Grotesk',ui-sans-serif,system-ui,sans-serif;font-size:16px;line-height:1.5;color:#1D1614">
<h2 style="margin:0 0 24px;font-size:23px;line-height:1.2;font-weight:600">${escape(subject)}</h2>
${groups.length ? groups.map((g) => `<h3 style="margin:24px 0 8px;font-size:16px;font-weight:600;${g.late ? LATE : ""}">${g.title}</h3>
<table role="presentation" style="width:100%;border-collapse:collapse;font-size:16px">${g.tasks.map(row).join("")}</table>`).join("\n") : `<p style="margin:0">Nothing is open. Every task from this meeting is done.</p>`}
</div>`;
  return { subject, html };
}
