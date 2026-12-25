import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { JoinOrCreateOrganization } from "@/components/join-or-create-organization";
import { MeetingForm } from "@/components/meeting-form";
import { MeetingFrame } from "@/components/meeting-frame";
import { NotesView } from "@/components/notes-view";
import { StatusSelect } from "@/components/task-controls";
import { Who, streamed } from "@/components/ui";
import { getAttendees } from "@/lib/attendees";
import { getMembers, memberName } from "@/lib/auth";
import { dayDate, lateText, plural } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, meetingView } from "@/lib/workspace";

export const metadata: Metadata = { title: "Notes and review" };

// Gemini can take a while on long transcripts.
export const maxDuration = 60;

export default streamed(async function NotesPage({ params }: PageProps<"/meetings/[id]/notes">) {
  const { id } = await params;
  const workspace = await getWorkspace();
  if (!workspace) return <JoinOrCreateOrganization />;
  const view = meetingView(workspace, id);
  if (!view) notFound();
  const { meeting, next, raised } = view;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("meetings").select("notes").eq("id", id).single<{ notes: string }>();
  if (error) throw new Error(`Could not load the notes (${error.code}).`);

  if (!data.notes) {
    const [members, people] = await Promise.all([
      getMembers(workspace.organization.id),
      getAttendees(id),
    ]);
    return (
      <MeetingFrame view={view} step="notes" lead="Add the notes, then check every task before it’s saved.">
        <MeetingForm meetingId={id} nextMeeting={next?.meeting_date}
          members={members.map((m) => ({ name: memberName(m), email: m.email }))}
          initial={{
            title: meeting.title,
            date: meeting.meeting_date,
            attendees: people.map((p) => ({ ...p, email: p.email ?? "" })),
          }} />
      </MeetingFrame>
    );
  }

  return (
    <MeetingFrame view={view} step="notes"
      lead={raised.length ? `${plural(raised.length, "item")} saved from these notes.` : "No tasks were saved from these notes."}>
      <div className="split review">
        <section className="notes" aria-label="Your notes">
          <div className="bar"><h2>Your notes</h2></div>
          <NotesView notes={data.notes} quotes={raised.map((t) => t.source_quote)} />
        </section>
        <div>
          {raised.map((task, i) => {
            const late = task.status === "done" ? "" : lateText(task.due_date, workspace.today);
            return (
              <section className="draft" key={task.id}>
                <span className="n">{i + 1}</span>
                <div className="body">
                  <h3>{task.title}</h3>
                  <div className="bar">
                    <Who name={task.attendees?.name} />
                    <span className={late ? "late" : undefined}>{late || `Due ${dayDate(task.due_date)}`}</span>
                    <span>{task.priority[0].toUpperCase() + task.priority.slice(1)} priority</span>
                  </div>
                </div>
                <div><StatusSelect id={task.id} title={task.title} status={task.status} /></div>
              </section>
            );
          })}
        </div>
      </div>
    </MeetingFrame>
  );
});
