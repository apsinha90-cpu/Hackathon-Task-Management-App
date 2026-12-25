"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  extractInput,
  saveMeetingInput,
  type DraftItem,
  type ExtractInput,
  type SaveMeetingInput,
} from "@/lib/action-items";
import { getOrganization, requireUser } from "@/lib/auth";
import { sendEmails } from "@/lib/email";
import { ExtractionError, extractActionItems } from "@/lib/gemini";
import { buildSummary } from "@/lib/summary";
import { createClient } from "@/lib/supabase/server";
import { getWorkspace, meetingView } from "@/lib/workspace";

export async function draftActionItems(
  input: ExtractInput,
): Promise<{ items: DraftItem[] } | { error: string }> {
  await requireUser();
  const parsed = extractInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    return { items: await extractActionItems(parsed.data) };
  } catch (error) {
    if (error instanceof ExtractionError) return { error: error.message };
    throw error;
  }
}

export async function saveMeeting(input: SaveMeetingInput): Promise<{ error: string }> {
  const organization = await getOrganization();
  if (!organization) return { error: "Create an organization first." };
  const parsed = saveMeetingInput.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const meeting = parsed.data;
  const supabase = await createClient();
  const { data: id, error } = await supabase.rpc("save_meeting", {
    p_organization_id: organization.id,
    p_title: meeting.title,
    p_meeting_date: meeting.meetingDate,
    p_notes: meeting.notes,
    p_attendees: meeting.attendees,
    p_items: meeting.items.map((item) => ({
      title: item.title,
      owner_index: item.ownerIndex,
      due_date: item.dueDate,
      priority: item.priority,
      quote: item.quote,
    })),
    p_meeting_id: meeting.meetingId,
  });
  if (error) {
    console.error("save_meeting failed", error.code);
    if (error.code === "PGRST202" && meeting.meetingId) {
      return { error: "Adding notes to a saved meeting needs the task_history database migration. See README.md." };
    }
    if (error.code === "P0002") {
      return { error: "Someone already added notes to this meeting. Open it again to see them." };
    }
    return { error: "Could not save the meeting. Nothing was saved, so you can try again." };
  }
  redirect(meeting.notes ? `/meetings/${id}/summary` : `/meetings/${id}`);
}

export async function sendSummary(
  meetingId: string,
  attendeeIds: string[],
): Promise<{ sent: number } | { error: string }> {
  const ids = z.array(z.uuid()).min(1).max(100).safeParse(attendeeIds);
  if (!ids.success) return { error: "Choose at least one person." };
  const workspace = await getWorkspace();
  const view = workspace && meetingView(workspace, meetingId);
  if (!view) return { error: "This meeting no longer exists." };

  // Only people from this meeting can get its summary.
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attendees")
    .select("email")
    .eq("meeting_id", meetingId)
    .in("id", ids.data)
    .not("email", "is", null)
    .overrideTypes<{ email: string }[], { merge: false }>();
  if (error || !data.length) return { error: "The people for this meeting couldn’t be loaded." };

  const to = [...new Set(data.map((a) => a.email.toLowerCase()))];
  const failure = await sendEmails(to, buildSummary(workspace, view));
  return failure ? { error: failure } : { sent: to.length };
}
