"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { getOrganization, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const personName = z.string().trim().min(1, "Enter a name.").max(120);
const newOrganization = z.object({
  name: z.string().trim().min(1, "Enter an organization name.").max(120),
  userName: personName,
  timezone: z.string().min(1).max(100),
});
const newMember = z.object({
  name: personName,
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)),
});

export async function createOrganization(_: ActionState, formData: FormData): Promise<ActionState> {
  await requireUser();
  const parsed = newOrganization.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { error } = await supabase.rpc("create_organization", {
    p_name: parsed.data.name,
    p_user_name: parsed.data.userName,
    p_timezone: parsed.data.timezone,
  });
  if (error) {
    console.error("create_organization failed", error.code);
    return { error: "Could not create the organization. Have the database migrations been run?" };
  }
  redirect("/meetings/new");
}

export async function acceptInvitation(id: string): Promise<ActionState> {
  await requireUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_invitation", { p_id: id });
  if (error) {
    console.error("accept_invitation failed", error.code);
    return { error: "Could not join. The invitation may have been withdrawn." };
  }
  redirect("/tasks");
}

// Row level security lets only the organization owner do the next four things.

export async function inviteMember(_: ActionState, formData: FormData): Promise<ActionState> {
  const organization = await getOrganization();
  if (!organization) return { error: "Create an organization first." };
  const parsed = newMember.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("organization_members")
    .select("user_id")
    .eq("organization_id", organization.id)
    .eq("email", parsed.data.email)
    .maybeSingle();
  if (existing) return { error: "That person is already in the team." };

  const { error } = await supabase
    .from("organization_invitations")
    .insert({ organization_id: organization.id, ...parsed.data });
  if (error?.code === "23505") return { error: "That person has already been added." };
  if (error) {
    console.error("invite failed", error.code);
    return { error: "Could not add that person. Only the organization owner can do this." };
  }
  refresh();
  return { message: `Added. Ask ${parsed.data.name} to create an account with ${parsed.data.email}.` };
}

export async function withdrawInvitation(id: string): Promise<ActionState> {
  await requireUser();
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("organization_invitations")
    .delete({ count: "exact" })
    .eq("id", id);
  if (error || !count) return { error: "Could not withdraw the invitation." };
  refresh();
  return {};
}

export async function removeMember(userId: string): Promise<ActionState> {
  const organization = await getOrganization();
  if (!organization) return { error: "Create an organization first." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("organization_members")
    .delete({ count: "exact" })
    .eq("organization_id", organization.id)
    .eq("user_id", userId);
  if (error || !count) return { error: "Could not remove that person." };
  refresh();
  return {};
}

export async function updateTimezone(_: ActionState, formData: FormData): Promise<ActionState> {
  const organization = await getOrganization();
  if (!organization) return { error: "Create an organization first." };
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("organizations")
    .update({ timezone: String(formData.get("timezone") ?? "") }, { count: "exact" })
    .eq("id", organization.id);
  if (error || !count) return { error: "Could not save the time zone." };
  refresh();
  return { message: "Saved." };
}

export async function updateMyName(_: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser();
  const organization = await getOrganization();
  if (!organization) return { error: "Create an organization first." };
  const parsed = personName.safeParse(formData.get("name"));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase
    .from("organization_members")
    .update({ name: parsed.data })
    .eq("organization_id", organization.id)
    .eq("user_id", user.id);
  if (error) return { error: "Could not save your name." };
  refresh();
  return { message: "Saved." };
}
