// Tells the UI how each platform will publish (live vs simulated). No secrets.
import { NextResponse } from "next/server";
import { routeFor } from "@/lib/adapters";
import { PLATFORMS } from "@/lib/platforms";
import { supabaseConfigured } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json({
    routes: Object.fromEntries(PLATFORMS.map((p) => [p.id, routeFor(p.id)])),
    storage: supabaseConfigured() ? "supabase" : "local",
  });
}
