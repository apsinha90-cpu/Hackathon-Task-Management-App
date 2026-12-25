import "server-only";
import { createHash } from "node:crypto";

export const canSendEmail = () => !!process.env.RESEND_API_KEY;

/** Sends one separate email per person through Resend. Returns a message if it fails. */
export async function sendEmails(to: string[], email: { subject: string; html: string }) {
  const key = process.env.RESEND_API_KEY;
  if (!key) return "Email isn’t set up yet. Add RESEND_API_KEY to .env.local.";

  const body = JSON.stringify(
    to.map((address) => ({
      from: process.env.RESEND_FROM || "Task Manager <onboarding@resend.dev>",
      to: [address],
      subject: email.subject,
      html: `<!doctype html><html lang="en"><body style="margin:0;padding:24px;background:#FDFCF9">${email.html}</body></html>`,
    })),
  );
  try {
    const response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        // Resend ignores a repeat of the same emails, so a second press sends nothing twice.
        "Idempotency-Key": createHash("sha256").update(body).digest("hex"),
      },
      body,
      signal: AbortSignal.timeout(15_000),
    });
    if (response.ok) return null;
    console.error("Resend refused the summary", { status: response.status });
    if (response.status === 403) {
      return "Resend refused these addresses. Its test sender only reaches your own Resend address; sending to others needs a verified domain.";
    }
    if (response.status === 401) return "Resend rejected the key. Check RESEND_API_KEY in .env.local.";
    return "Resend couldn’t send the email. Try again shortly.";
  } catch {
    return "Resend didn’t answer, so the email may not have gone out. Try again shortly.";
  }
}
