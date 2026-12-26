"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { isoDate, PRIORITIES, STATUSES, type Priority, type Status } from "@/lib/action-items";
import type { ActionState } from "@/lib/action-state";
import { getMembers, getOrganization, memberName, requireUser } from "@/lib/auth";
import { dayIn } from "@/lib/dates";
import { createClient } from "@/lib/supabase/server";
import { CATEGORY_COLORS } from "@/lib/todo";

// Row level security limits every update to the user's own organization.

type TaskPatch = {
  status?: Status;
  due_date?: string;
  is_urgent?: boolean;
  category_id?: string | null;
  reminder_at?: string | null;
  priority?: Priority;
};

async function updateTask(id: string, change: TaskPatch) {
  await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("action_items")
    .update(change, { count: "exact" })
    .eq("id", id);
  if (error?.code === "42703") {
    return { error: "Run the latest database migration (20261226000000_todo_features.sql) in Supabase first." };
  }
  if (error || !count) return { error: "That change wasn’t saved. Try again." };
  refresh();
  return {};
}

export async function updateTaskStatus(id: string, status: Status): Promise<ActionState> {
  if (!z.enum(STATUSES).safeParse(status).success) return { error: "Choose a valid status." };
  return updateTask(id, { status });
}

export async function toggleTaskUrgent(id: string, isUrgent: boolean): Promise<ActionState> {
  return updateTask(id, { is_urgent: isUrgent });
}

export async function updateTaskCategory(
  id: string,
  categoryId: string | null,
): Promise<ActionState> {
  if (categoryId && !z.uuid().safeParse(categoryId).success) {
    return { error: "Choose a valid category." };
  }
  return updateTask(id, { category_id: categoryId });
}

export async function updateTaskReminder(
  id: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const raw = String(formData.get("reminder_at") ?? "").trim();
  if (!raw) return updateTask(id, { reminder_at: null });
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return { error: "Choose a valid reminder date and time." };
  return updateTask(id, { reminder_at: parsed.toISOString() });
}

export async function updateDueDate(
  id: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const date = isoDate.safeParse(formData.get("due"));
  if (!date.success) return { error: "Choose a valid date." };
  return updateTask(id, { due_date: date.data });
}

/**
 * Adds a standalone task directly from My Work (Microsoft To Do style).
 * Reuses a "My To Do List" meeting container per organization so existing
 * foreign keys, reminders, and timelines stay intact.
 */
export async function createQuickTask(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const org = await getOrganization();
  if (!org) return { error: "Create or join an organization first." };

  const title = z.string().trim().min(1, "Give the task a title.").max(500).safeParse(formData.get("title"));
  if (!title.success) return { error: title.error.issues[0]?.message ?? "Give the task a title." };

  const dueRaw = String(formData.get("due_date") ?? "").trim() || dayIn(org.timezone, new Date());
  const dueDate = isoDate.safeParse(dueRaw);
  if (!dueDate.success) return { error: "Choose a valid due date." };

  const categoryRaw = String(formData.get("category_id") ?? "").trim();
  const categoryId = categoryRaw && z.uuid().safeParse(categoryRaw).success ? categoryRaw : null;

  const isUrgent = formData.get("is_urgent") === "on" || formData.get("is_urgent") === "true";
  const priorityRaw = String(formData.get("priority") ?? (isUrgent ? "high" : "medium"));
  const priority: Priority = z.enum(PRIORITIES).safeParse(priorityRaw).success
    ? (priorityRaw as Priority)
    : "medium";

  const reminderRaw = String(formData.get("reminder_at") ?? "").trim();
  let reminderAt: string | null = null;
  if (reminderRaw) {
    const parsed = new Date(reminderRaw);
    if (Number.isNaN(parsed.getTime())) return { error: "Choose a valid reminder date and time." };
    reminderAt = parsed.toISOString();
  }

  const supabase = await createClient();
  const TODO_MEETING_TITLE = "My To Do List";

  // Find or create the standalone To Do container meeting.
  let meetingId: string;
  const { data: existingMeeting } = await supabase
    .from("meetings")
    .select("id")
    .eq("organization_id", org.id)
    .eq("title", TODO_MEETING_TITLE)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (existingMeeting) {
    meetingId = existingMeeting.id;
  } else {
    const { data: created, error: createErr } = await supabase
      .from("meetings")
      .insert({
        organization_id: org.id,
        title: TODO_MEETING_TITLE,
        meeting_date: dayIn(org.timezone, new Date()),
        notes: "Standalone tasks created directly from My Work.",
      })
      .select("id")
      .single();
    if (createErr || !created) return { error: "Could not create your task list. Try again." };
    meetingId = created.id;
  }

  // Ensure the current user exists as an attendee on that container meeting.
  const members = await getMembers(org.id);
  const me = members.find((m) => m.user_id === user.id);
  const ownerName = me ? memberName(me) : user.email.split("@")[0];

  let attendeeId: string;
  const { data: existingAttendee } = await supabase
    .from("attendees")
    .select("id")
    .eq("meeting_id", meetingId)
    .ilike("email", user.email)
    .limit(1)
    .maybeSingle();

  if (existingAttendee) {
    attendeeId = existingAttendee.id;
  } else {
    const { data: createdAtt, error: attErr } = await supabase
      .from("attendees")
      .insert({
        organization_id: org.id,
        meeting_id: meetingId,
        name: ownerName,
        email: user.email,
      })
      .select("id")
      .single();
    if (attErr || !createdAtt) return { error: "Could not assign the task owner. Try again." };
    attendeeId = createdAtt.id;
  }

  const basePayload = {
    organization_id: org.id,
    meeting_id: meetingId,
    owner_attendee_id: attendeeId,
    title: title.data,
    due_date: dueDate.data,
    priority,
  };

  let { error: insertErr } = await supabase.from("action_items").insert({
    ...basePayload,
    is_urgent: isUrgent,
    category_id: categoryId,
    reminder_at: reminderAt,
  });

  // Fallback if the new migration hasn't been run yet.
  if (insertErr?.code === "42703") {
    ({ error: insertErr } = await supabase.from("action_items").insert(basePayload));
  }
  if (insertErr) return { error: "Could not save that task. Try again." };

  refresh();
  return {};
}

export async function createCategory(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const org = await getOrganization();
  if (!org) return { error: "Create or join an organization first." };

  const name = z.string().trim().min(1, "Give the category a name.").max(80).safeParse(formData.get("name"));
  if (!name.success) return { error: name.error.issues[0]?.message ?? "Give the category a name." };

  const parentRaw = String(formData.get("parent_id") ?? "").trim();
  const parentId = parentRaw && z.uuid().safeParse(parentRaw).success ? parentRaw : null;

  const colorRaw = String(formData.get("color") ?? CATEGORY_COLORS[0]).trim();
  const color = /^#[0-9a-fA-F]{6}$/.test(colorRaw) ? colorRaw : CATEGORY_COLORS[0];

  const supabase = await createClient();
  const { error } = await supabase.from("task_categories").insert({
    organization_id: org.id,
    parent_id: parentId,
    name: name.data,
    color,
  });
  if (error) {
    return { error: "Could not add that category. Make sure the latest Supabase migration has been run." };
  }
  refresh();
  return {};
}

export async function deleteCategory(id: string): Promise<ActionState> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid category." };
  const supabase = await createClient();
  const { error } = await supabase.from("task_categories").delete().eq("id", id);
  if (error) return { error: "Could not remove that category." };
  refresh();
  return {};
}

export async function seedStarterCategories(): Promise<ActionState> {
  await requireUser();
  const org = await getOrganization();
  if (!org) return { error: "Create or join an organization first." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("seed_default_categories", {
    p_organization_id: org.id,
  });
  if (error) {
    return { error: "Could not create starter categories. Make sure the latest Supabase migration has been run." };
  }
  refresh();
  return {};
}

export async function setOwnerEmail(
  attendeeId: string,
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  await requireUser();
  const email = z.email().max(254).safeParse(String(formData.get("email") ?? "").trim());
  if (!email.success) return { error: "Write the address as name@example.com." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("attendees")
    .update({ email: email.data }, { count: "exact" })
    .eq("id", attendeeId);
  if (error || !count) return { error: "That address wasn’t saved. Try again." };
  refresh();
  return {};
}
