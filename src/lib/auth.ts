import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getSupabaseConfig } from "./supabase/config";
import { createClient } from "./supabase/server";

/** Verifies the session, or redirects to /login. */
export const requireUser = cache(async () => {
  await connection(); // Always a request-time check, never prerendered.
  if (!getSupabaseConfig()) redirect("/login");

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");
  return { id: data.claims.sub, email: data.claims.email ?? "" };
});

/** The user's first organization, or null if they have not joined or created one yet. */
export const getOrganization = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations(name, timezone)")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .overrideTypes<
      {
        organization_id: string;
        role: "owner" | "member";
        organizations: { name: string; timezone: string };
      }[],
      { merge: false }
    >();
  if (error) {
    throw new Error(`Could not load your organization (${error.code}).`);
  }
  const row = data[0];
  return row ? { id: row.organization_id, role: row.role, ...row.organizations } : null;
});

export type Member = {
  user_id: string;
  email: string;
  name: string | null;
  role: "owner" | "member";
};

export async function getMembers(organizationId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("user_id, email, name, role")
    .eq("organization_id", organizationId)
    .order("created_at")
    .overrideTypes<Member[], { merge: false }>();
  if (error) throw new Error(`Could not load the team (${error.code}).`);
  return data;
}

/** Falls back to the first part of the email until the member sets a name. */
export const memberName = (member: Member) => member.name ?? member.email.split("@")[0];
