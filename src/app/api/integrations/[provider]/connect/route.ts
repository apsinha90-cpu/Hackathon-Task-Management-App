import { NextResponse, type NextRequest } from "next/server";

const OAUTH_SCOPES = {
  outlook: "openid profile email Mail.Send Calendars.ReadWrite offline_access",
  gmail: "openid profile email https://www.googleapis.com/auth/gmail.send",
} as const;

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ provider: string }> },
) {
  const { provider } = await context.params;
  const origin = request.nextUrl.origin;

  if (provider !== "outlook" && provider !== "gmail") {
    return NextResponse.redirect(`${origin}/summary?tab=connections`);
  }

  const redirectUri = `${origin}/api/integrations/${provider}/callback`;

  if (provider === "outlook") {
    const clientId = process.env.MICROSOFT_CLIENT_ID;
    if (!clientId) {
      return NextResponse.redirect(`${origin}/summary?tab=connections&setup=outlook`);
    }
    const url = new URL("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
    url.searchParams.set("client_id", clientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("redirect_uri", redirectUri);
    url.searchParams.set("scope", OAUTH_SCOPES.outlook);
    return NextResponse.redirect(url);
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    return NextResponse.redirect(`${origin}/summary?tab=connections&setup=gmail`);
  }
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("access_type", "offline");
  url.searchParams.set("prompt", "consent");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("scope", OAUTH_SCOPES.gmail);
  return NextResponse.redirect(url);
}
