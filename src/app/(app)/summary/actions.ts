"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/lib/action-state";
import { getMembers, getOrganization, memberName, requireUser } from "@/lib/auth";
import { canSendEmail, sendEmails } from "@/lib/email";
import { createClient } from "@/lib/supabase/server";
import {
  buildDailyDigest,
  buildWeeklyRecap,
  renderDailyDigestEmail,
  renderWeeklyRecapEmail,
  type EmailProvider,
  type RecapDay,
} from "@/lib/todo";
import { getWorkspace } from "@/lib/workspace";

const providerSchema = z.enum(["outlook", "gmail"]);
const recapDaySchema = z.enum(["friday", "sunday", "monday"]);
const digestTimeSchema = z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, "Use HH:MM format.");

export async function saveEmailConnection(
  _: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const user = await requireUser();
  const org = await getOrganization();
  if (!org) return { error: "Create or join an organization first." };

  const provider = providerSchema.safeParse(formData.get("provider"));
  if (!provider.success) return { error: "Choose Outlook or Gmail." };

  const email = z.email().max(254).safeParse(String(formData.get("account_email") ?? "").trim());
  if (!email.success) return { error: "Enter a valid email address." };

  const digestTime = digestTimeSchema.safeParse(
    String(formData.get("daily_digest_time") ?? "07:00").trim(),
  );
  if (!digestTime.success) return { error: digestTime.error.issues[0]?.message ?? "Use HH:MM format." };

  const recapDay = recapDaySchema.safeParse(String(formData.get("weekly_recap_day") ?? "friday"));
  if (!recapDay.success) return { error: "Choose a valid recap day." };

  const oauthConfigured =
    provider.data === "outlook"
      ? Boolean(process.env.MICROSOFT_CLIENT_ID && process.env.MICROSOFT_CLIENT_SECRET)
      : Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);

  const supabase = await createClient();
  const { error } = await supabase.from("user_email_connections").upsert(
    {
      organization_id: org.id,
      user_id: user.id,
      provider: provider.data as EmailProvider,
      account_email: email.data,
      status: oauthConfigured ? "connected" : "pending_oauth",
      reminders_enabled: formData.get("reminders_enabled") === "on",
      daily_digest_enabled: formData.get("daily_digest_enabled") === "on",
      daily_digest_time: digestTime.data,
      weekly_recap_enabled: formData.get("weekly_recap_enabled") === "on",
      weekly_recap_day: recapDay.data as RecapDay,
    },
    { onConflict: "user_id,organization_id,provider" },
  );

  if (error) {
    return {
      error: "Could not save that account. Make sure the latest Supabase migration has been run.",
    };
  }
  refresh();
  return {};
}

export async function disconnectEmailAccount(id: string): Promise<ActionState> {
  await requireUser();
  if (!z.uuid().safeParse(id).success) return { error: "Invalid connection." };
  const supabase = await createClient();
  const { error } = await supabase.from("user_email_connections").delete().eq("id", id);
  if (error) return { error: "Could not disconnect that account." };
  refresh();
  return {};
}

export async function sendDailySummaryNow(): Promise<ActionState> {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) return { error: "Create or join an organization first." };
  if (!canSendEmail()) {
    return { error: "Email sending isn’t configured yet. Add RESEND_API_KEY to .env.local." };
  }

  const members = await getMembers(workspace.organization.id);
  const me = members.find((m) => m.user_id === user.id);
  const name = me ? memberName(me) : user.email.split("@")[0];

  const myTasks = workspace.tasks.filter(
    (t) => t.attendees?.email?.toLowerCase() === user.email.toLowerCase(),
  );
  const sourceTasks = myTasks.length > 0 ? myTasks : workspace.tasks;
  const digest = buildDailyDigest(sourceTasks, workspace.today);
  const email = renderDailyDigestEmail(digest, workspace, name);

  const recipients = workspace.emailConnections.map((c) => c.account_email);
  const to = recipients.length > 0 ? [...new Set(recipients)] : [user.email];

  const failure = await sendEmails(to, email);
  if (failure) return { error: failure };
  return {};
}

export async function sendWeeklyRecapNow(): Promise<ActionState> {
  const user = await requireUser();
  const workspace = await getWorkspace();
  if (!workspace) return { error: "Create or join an organization first." };
  if (!canSendEmail()) {
    return { error: "Email sending isn’t configured yet. Add RESEND_API_KEY to .env.local." };
  }

  const members = await getMembers(workspace.organization.id);
  const me = members.find((m) => m.user_id === user.id);
  const name = me ? memberName(me) : user.email.split("@")[0];

  const myTasks = workspace.tasks.filter(
    (t) => t.attendees?.email?.toLowerCase() === user.email.toLowerCase(),
  );
  const sourceTasks = myTasks.length > 0 ? myTasks : workspace.tasks;
  const recap = buildWeeklyRecap(sourceTasks, workspace.today);
  const email = renderWeeklyRecapEmail(recap, workspace, name);

  const recipients = workspace.emailConnections.map((c) => c.account_email);
  const to = recipients.length > 0 ? [...new Set(recipients)] : [user.email];

  const failure = await sendEmails(to, email);
  if (failure) return { error: failure };
  return {};
}
