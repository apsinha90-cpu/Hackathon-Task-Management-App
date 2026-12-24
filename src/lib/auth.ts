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

/** The user's first organization, or null if they have not created one yet. */
export const getOrganization = cache(async () => {
  const user = await requireUser();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, organizations(name)")
    .eq("user_id", user.id)
    .order("created_at")
    .limit(1)
    .overrideTypes<
      { organization_id: string; organizations: { name: string } }[],
      { merge: false }
    >();
  if (error) {
    throw new Error(`Could not load your organization (${error.code}).`);
  }
  const row = data[0];
  return row ? { id: row.organization_id, name: row.organizations.name } : null;
});
