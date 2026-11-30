// One-tap retry: re-send only the platforms that failed.
import { NextResponse } from "next/server";
import { retryFailed } from "@/lib/runner";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });
  const post = await retryFailed(id);
  return post ? NextResponse.json(post) : NextResponse.json({ error: "Only failed or partly failed posts can be retried" }, { status: 409 });
}
