import type { Metadata } from "next";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { MeetingForm } from "@/components/meeting-form";
import { SetupSteps } from "@/components/setup-steps";
import { Page, streamed } from "@/components/ui";
import { getMembers, memberName } from "@/lib/auth";
import { getAttendees } from "@/lib/attendees";
import { getWorkspace } from "@/lib/workspace";

export const metadata: Metadata = { title: "New meeting" };

// Gemini can take a while on long transcripts.
export const maxDuration = 60;

export default streamed(async function NewMeetingPage({ searchParams }: PageProps<"/meetings/new">) {
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const { from } = await searchParams;
  const source = typeof from === "string" ? workspace.meetings.get(from) : undefined;
  const [members, people] = await Promise.all([
    getMembers(workspace.organization.id),
    source ? getAttendees(source.id) : [],
  ]);
  const first = workspace.meetings.size === 0;

  const form = (
    <MeetingForm key={source?.id} first={first}
      members={members.map((m) => ({ name: memberName(m), email: m.email }))}
      initial={{
        title: source?.title ?? "",
        date: workspace.today,
        attendees: people.map((p, i) => ({ id: `new-from-${i}`, name: p.name, email: p.email ?? "" })),
      }} />
  );
  if (first) return <><SetupSteps step={2} /><main><div className="wrap">{form}</div></main></>;
  return (
    <Page crumbs={[{ label: "Meetings", href: "/meetings" }, { label: "New meeting" }]}>{form}</Page>
  );
});
