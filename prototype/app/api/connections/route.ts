// Social logins. Upload-Post stores the OAuth tokens; we show their health and
// hand out single-use links to its "log in to your socials" page.
import { NextResponse } from "next/server";
import { env, uploadPostConfigured } from "@/lib/env";
import { PLATFORMS } from "@/lib/platforms";
import { connectUrl, getAccounts } from "@/lib/uploadpost";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!uploadPostConfigured()) return NextResponse.json({ configured: false, user: env.uploadPostUser, accounts: [] });
  try {
    const accounts = await getAccounts();
    return NextResponse.json({
      configured: true,
      user: env.uploadPostUser,
      profileExists: accounts !== null,
      accounts: PLATFORMS.map((p) => accounts?.find((a) => a.platform === p.id) ?? { platform: p.id, connected: false, reauthRequired: false }),
    });
  } catch (e: any) {
    return NextResponse.json({ configured: true, user: env.uploadPostUser, error: e.message, accounts: [] }, { status: 502 });
  }
}

// { platforms?: string[] } -> { url } to Upload-Post's connect page; it sends you back here after.
export async function POST(req: Request) {
  if (!uploadPostConfigured()) return NextResponse.json({ error: "Add UPLOAD_POST_API_KEY first (see the Setup page)" }, { status: 400 });
  const { platforms } = (await req.json().catch(() => ({}))) as { platforms?: string[] };
  const origin = req.headers.get("origin") ?? new URL(req.url).origin;
  try {
    return NextResponse.json({ url: await connectUrl(platforms, `${origin}/connections?connected=1`) });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 502 });
  }
}
