import type { Metadata } from "next";
import { Board } from "@/components/board";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { Page, streamed } from "@/components/ui";
import { lateText, shortDate } from "@/lib/dates";
import { getWorkspace, seriesKey, taskMeetings } from "@/lib/workspace";

export const metadata: Metadata = { title: "Board" };

export default streamed(async function BoardPage() {
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;

  const cards = workspace.tasks.map((task) => {
    const { raised, latest, carried } = taskMeetings(workspace, task);
    return {
      id: task.id,
      title: task.title,
      href: `/meetings/${latest?.id ?? task.meeting_id}?item=${task.id}`,
      status: task.status,
      owner: task.attendees?.name ?? null,
      meeting: raised?.title ?? "",
      series: seriesKey(raised?.title ?? ""),
      carried,
      due: `Due ${shortDate(task.due_date)}`,
      late: lateText(task.due_date, workspace.today),
      done: task.doneDay && `Done ${shortDate(task.doneDay)}`,
    };
  });
  const series = [...workspace.series].map(([key, meetings]) => ({ key, title: meetings.at(-1)!.title }));

  return (
    <Page crumbs={[{ label: workspace.organization.name, href: "/team" }, { label: "Board" }]}>
      <header className="head">
        <div><h1>Board</h1><p>Every item from your team’s meetings.</p></div>
      </header>
      <Board cards={cards} series={series} />
    </Page>
  );
});
