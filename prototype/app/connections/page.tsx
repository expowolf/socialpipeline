"use client";
// Log in to each social. Upload-Post's hosted page handles every platform's
// OAuth; we show which accounts are live and flag expired logins.
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, CheckCircle2, Link2, Loader2, PlugZap, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Cap, GRAD, Tile } from "@/components/ui/bento";
import { PageHeader } from "@/components/app-shell";
import { PlatformBadge } from "@/components/platform-badge";
import { PLATFORMS } from "@/lib/platforms";
import { cn } from "@/lib/utils";

type Acc = { platform: string; connected: boolean; reauthRequired: boolean; handle?: string; displayName?: string; avatar?: string };
type Data = { configured: boolean; user: string; profileExists?: boolean; accounts: Acc[]; error?: string };

function Connections() {
  const [data, setData] = useState<Data | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const params = useSearchParams();

  const load = useCallback(() => fetch("/api/connections").then((r) => r.json()).then(setData).catch(() => setData({ configured: true, user: "", accounts: [], error: "Couldn't reach the server" })), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (params.get("connected")) toast.success("Back from Upload-Post. Your connections are refreshed."); }, [params]);

  async function connect(platforms?: string[]) {
    setBusy(platforms?.[0] ?? "all");
    const r = await fetch("/api/connections", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ platforms }) });
    const body = await r.json();
    if (r.ok) window.location.href = body.url; // Upload-Post's login page; it sends you back here
    else { toast.error(body.error); setBusy(null); }
  }

  const live = data?.accounts.filter((a) => a.connected && !a.reauthRequired).length ?? 0;
  const expired = data?.accounts.filter((a) => a.reauthRequired) ?? [];

  return (
    <>
      <PageHeader
        title="Connections"
        description="Log in to each social once. SocialPipeline posts for you and warns you before a login expires."
        actions={data?.configured ? (
          <div className="flex gap-2">
            <Button variant="outline" onClick={load}><RefreshCw />Refresh</Button>
            <Button onClick={() => connect()} disabled={!!busy}>{busy === "all" ? <Loader2 className="animate-spin" /> : <Link2 />}Connect accounts</Button>
          </div>
        ) : undefined}
      />

      {data && !data.configured && (
        <Tile bg={GRAD.rose} label="Setup needed" className="mb-4">
          <div className="flex flex-wrap items-center gap-4">
            <PlugZap className="size-8 text-[#4e5166]" />
            <div className="flex-1">
              <div className="font-semibold">Real posting isn't switched on yet</div>
              <p className="text-sm text-[#646268]">Add your Upload-Post API key, then come back here to log in to each social. Until then every platform is simulated.</p>
            </div>
            <Button render={<Link href="/setup" />}>Open setup</Button>
          </div>
        </Tile>
      )}
      {data?.error && <Tile bg={GRAD.rose} label="Error" className="mb-4"><p className="text-sm text-destructive">{data.error}</p></Tile>}

      {data?.configured && !data.error && (
        <div className="mb-4 grid gap-3.5 sm:grid-cols-3">
          <Tile bg={GRAD.lavender} label="Connected"><Cap>Connected</Cap><div className="mt-2 text-[40px] leading-none font-extralight">{live}<span className="text-base text-[#646268]"> / 9</span></div></Tile>
          <Tile bg={expired.length ? GRAD.rose : GRAD.sage} label="Need attention"><Cap>Need reconnecting</Cap><div className="mt-2 text-[40px] leading-none font-extralight">{expired.length}</div></Tile>
          <Tile bg={GRAD.mist} label="Profile"><Cap>Upload-Post profile</Cap><div className="mt-3 truncate font-mono text-sm">{data.user}</div><div className="text-xs text-[#646268]">{data.profileExists ? "Ready" : "Created when you first connect"}</div></Tile>
        </div>
      )}

      <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
        {!data && Array.from({ length: 9 }, (_, i) => <Skeleton key={i} className="h-36 rounded-[24px]" />)}
        {data && PLATFORMS.map((p) => {
          const a = data.accounts.find((x) => x.platform === p.id);
          const state = !data.configured ? "off" : a?.reauthRequired ? "expired" : a?.connected ? "live" : "none";
          return (
            <Tile key={p.id} bg={state === "expired" ? GRAD.rose : GRAD.glass} label={p.name}>
              <div className="flex items-start gap-3">
                <PlatformBadge id={p.id} className="size-11 rounded-2xl" />
                <div className="min-w-0 flex-1">
                  <div className="font-semibold">{p.name}</div>
                  <div className={cn("mt-0.5 flex items-center gap-1 text-xs", state === "live" ? "text-[#3d7353]" : state === "expired" ? "text-destructive" : "text-[#646268]")}>
                    {state === "live" && <><CheckCircle2 className="size-3.5" />Connected{a?.handle ? ` as ${a.handle.startsWith("@") ? a.handle : "@" + a.handle}` : ""}</>}
                    {state === "expired" && <><AlertTriangle className="size-3.5" />Login expired. Posts will fail until you reconnect.</>}
                    {state === "none" && "Not connected"}
                    {state === "off" && "Simulated (no API key yet)"}
                  </div>
                </div>
                {a?.avatar && state === "live" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={a.avatar} alt="" className="size-9 rounded-full border border-white object-cover" />
                )}
              </div>
              {data.configured && state !== "live" && (
                <Button className="mt-4 w-full" variant={state === "expired" ? "default" : "outline"} disabled={!!busy} onClick={() => connect([p.id])}>
                  {busy === p.id ? <Loader2 className="animate-spin" /> : <Link2 />}{state === "expired" ? "Reconnect" : "Connect"}
                </Button>
              )}
            </Tile>
          );
        })}
      </div>
      <p className="mt-4 text-xs text-[#646268]">
        Logins are handled by Upload-Post: you sign in on each platform's own page and SocialPipeline never sees your passwords.
        Facebook posts go to your first connected Page and Pinterest pins to your first public board, unless FACEBOOK_PAGE_ID / PINTEREST_BOARD_ID are set.
      </p>
    </>
  );
}

export default function ConnectionsPage() {
  return <Suspense><Connections /></Suspense>;
}
