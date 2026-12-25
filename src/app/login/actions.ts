"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export type AuthState = {
  email?: string;
  /** A message about the whole form. */
  error?: string;
  /** Messages beside a single field. */
  fields?: { email?: string; password?: string };
  /** The account exists, but its email address is not confirmed yet. */
  confirm?: boolean;
};

const MIN_PASSWORD = 8;
const NOT_CONFIGURED = "Supabase isn’t set up yet. Follow the steps in README.md.";

function read(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const fields: AuthState["fields"] = {};
  if (!z.email().safeParse(email).success) {
    fields.email = "This address looks incomplete. Write it as name@example.com.";
  }
  return { email, password, fields };
}

export async function signIn(_: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password, fields } = read(formData);
  if (!getSupabaseConfig()) return { email, error: NOT_CONFIGURED };
  if (!password) fields.password = "Enter your password.";
  if (fields.email || fields.password) return { email, fields };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error?.code === "email_not_confirmed") return { email, confirm: true };
  if (error?.code === "invalid_credentials") {
    return {
      email,
      error: "That email and password don’t match. Check both, or create an account.",
    };
  }
  if (error) return { email, error: error.message };
  redirect("/tasks");
}

export async function signUp(_: AuthState, formData: FormData): Promise<AuthState> {
  const { email, password, fields } = read(formData);
  if (!getSupabaseConfig()) return { email, error: NOT_CONFIGURED };
  if (password.length < MIN_PASSWORD) {
    fields.password = `Use at least ${MIN_PASSWORD} characters. This one has ${password.length}.`;
  }
  if (fields.email || fields.password) return { email, fields };

  const supabase = await createClient();
  const origin = (await headers()).get("origin");
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: origin ? { emailRedirectTo: `${origin}/auth/callback` } : undefined,
  });
  if (error) return { email, error: error.message };
  if (!data.session) return { email, confirm: true };
  redirect("/tasks");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "local" });
  redirect("/login");
}
