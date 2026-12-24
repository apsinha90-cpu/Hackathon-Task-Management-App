"use server";

import { redirect } from "next/navigation";
import {
  extractInput,
  saveMeetingInput,
  type DraftItem,
  type ExtractInput,
  type SaveMeetingInput,
} from "@/lib/action-items";
import { getOrganization, requireUser } from "@/lib/auth";
import { ExtractionError, extractActionItems } from "@/lib/gemini";
import { createClient } from "@/lib/supabase/server";

export type OrganizationState = { error?: string };

export async function createOrganization(
  _: OrganizationState,
  formData: FormData,
): Promise<OrganizationState> {
  await requireUser();
  const name = String(formData.get("name") ?? "").trim();
  if (!name || name.length > 120) return { error: "Enter a name of up to 120 characters." };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", { p_name: name });
  if (error) {
    console.error("create_organization failed", error.code);
    return { error: "Could not create the organization. Has the database migration been run?" };
  }
  redirect("/meetings");
}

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
  const { error } = await supabase.rpc("save_meeting", {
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
    })),
  });
  if (error) {
    console.error("save_meeting failed", error.code);
    return { error: "Could not save the meeting. Nothing was saved, so you can try again." };
  }
  redirect("/meetings");
}
