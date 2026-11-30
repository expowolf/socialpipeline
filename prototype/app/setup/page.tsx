"use client";
// Runs the deployment self-test and shows how to fix anything that's broken.
import { useCallback, useEffect, useState } from "react";
import { BellRing, CheckCircle2, CircleAlert, CircleDashed, Loader2, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { GRAD, Tile } from "@/components/ui/bento";
import { PageHeader } from "@/components/app-shell";
import { cn } from "@/lib/utils";

type Check = { id: string; label: string; ok: boolean | null; detail: string; fix?: string };

export default function SetupPage() {
  const [checks, setChecks] = useState<Check[] | null>(null);
  const [running, setRunning] = useState(false);
  const run = useCallback(async () => {
    setRunning(true);
    try { setChecks((await (await fetch("/api/setup")).json()).checks); } catch { toast.error("Couldn't run the checks"); }
    setRunning(false);
  }, []);
  useEffect(() => { run(); }, [run]);

  async function testAlert() {
    const r = await fetch("/api/alerts/test", { method: "POST" });
    const b = await r.json();
    if (r.ok) toast.success("Test alert sent. Check Discord / Slack / Telegram."); else toast.error(b.error);
  }

  const bad = checks?.filter((c) => c.ok === false).length ?? 0;
  return (
    <>
      <PageHeader
        title="Setup"
        description="Checks everything posting depends on, on this deployment, and tells you how to fix what's missing."
        actions={<div className="flex gap-2"><Button variant="outline" onClick={testAlert}><BellRing />Test alert</Button><Button onClick={run} disabled={running}>{running ? <Loader2 className="animate-spin" /> : <RefreshCw />}Run checks</Button></div>}
      />
      {checks && (
        <Tile bg={bad ? GRAD.rose : GRAD.sage} label="Summary" className="mb-4">
          <div className="text-lg font-semibold">{bad ? `${bad} thing${bad > 1 ? "s" : ""} to fix before posting works` : "Everything needed for posting checks out"}</div>
          <p className="text-sm text-[#646268]">Re-run after changing environment variables in Vercel; they only apply after a redeploy.</p>
        </Tile>
      )}
      <div className="flex flex-col gap-3">
        {!checks && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-20 rounded-[24px]" />)}
        {checks?.map((c) => (
          <Tile key={c.id} bg={GRAD.glass} label={c.label} className="p-4">
            <div className="flex gap-3">
              {c.ok === true ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-[#3d7353]" /> : c.ok === false ? <CircleAlert className="mt-0.5 size-5 shrink-0 text-destructive" /> : <CircleDashed className="mt-0.5 size-5 shrink-0 text-[#7c90a0]" />}
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{c.label}</div>
                <div className={cn("text-sm break-words", c.ok === false ? "text-destructive" : "text-[#646268]")}>{c.detail}</div>
                {c.fix && <div className="mt-1.5 rounded-xl bg-white/70 px-3 py-2 text-[13px]"><span className="font-semibold">Fix: </span>{c.fix}</div>}
              </div>
            </div>
          </Tile>
        ))}
      </div>
    </>
  );
}
