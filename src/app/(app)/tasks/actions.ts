"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { isoDate, STATUSES, type Status } from "@/lib/action-items";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

// Row level security limits every update to the user's own organization.

async function updateTask(id: string, change: { status: Status } | { due_date: string }) {
  await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("action_items")
    .update(change, { count: "exact" })
    .eq("id", id);
  if (error || !count) return { error: "That change wasn’t saved. Try again." };
  refresh();
  return {};
}

export async function updateTaskStatus(id: string, status: Status): Promise<ActionState> {
  if (!z.enum(STATUSES).safeParse(status).success) return { error: "Choose a valid status." };
  return updateTask(id, { status });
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
