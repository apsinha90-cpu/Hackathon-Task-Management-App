import { NextResponse, type NextRequest } from "next/server";

/**
 * Automated 7:00 AM daily summary trigger endpoint.
 * Configure a Vercel Cron or external scheduler to hit GET /api/cron/daily-summary
 * with header `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const auth = request.headers.get("authorization");

  if (!secret) {
    return NextResponse.json(
      { ok: false, message: "CRON_SECRET is not configured yet." },
      { status: 503 },
    );
  }
  if (auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, message: "Unauthorized" }, { status: 401 });
  }

  return NextResponse.json({
    ok: true,
    scheduled: "07:00",
    message:
      "Daily summary endpoint verified. Connect a Supabase service-role worker or Resend batch job to fan out emails to opted-in users in user_email_connections.",
  });
}
