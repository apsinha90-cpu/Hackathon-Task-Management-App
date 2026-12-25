import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { MeetingFrame } from "@/components/meeting-frame";
import { SendSummary } from "@/components/send-summary";
import { streamed } from "@/components/ui";
import { getAttendees } from "@/lib/attendees";
import { canSendEmail } from "@/lib/email";
import { buildSummary } from "@/lib/summary";
import { getWorkspace, meetingView } from "@/lib/workspace";

export const metadata: Metadata = { title: "Summary" };

export default streamed(async function SummaryPage({ params }: PageProps<"/meetings/[id]/summary">) {
  const { id } = await params;
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const view = meetingView(workspace, id);
  if (!view) notFound();
  const people = await getAttendees(id);

  return (
    <MeetingFrame view={view} step="summary"
      lead="Check the summary below. Nothing goes out until you press send.">
      <div className="split">
        {/* buildSummary escapes everything people typed. */}
        <article className="mail" aria-label="Email preview"
          dangerouslySetInnerHTML={{ __html: buildSummary(workspace, view).html }} />
        <SendSummary meetingId={id} people={people} ready={canSendEmail()} />
      </div>
    </MeetingFrame>
  );
});
