import "server-only";
import { createClient } from "./supabase/server";

/** The people in one meeting, in the order they were added. */
export async function getAttendees(meetingId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("attendees")
    .select("id, name, email")
    .eq("meeting_id", meetingId)
    .order("created_at")
    .order("name")
    .overrideTypes<{ id: string; name: string; email: string | null }[], { merge: false }>();
  if (error) throw new Error(`Could not load the people (${error.code}).`);
  return data;
}
