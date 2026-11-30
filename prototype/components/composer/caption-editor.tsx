"use client";
import { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { PlatformBadge } from "@/components/platform-badge";
import { charCount, platformById, type Draft } from "@/lib/platforms";
import { cn } from "@/lib/utils";

function Counter({ text, max }: { text: string; max: number }) {
  const n = charCount(text);
  return <span className={cn("text-xs tabular-nums", n > max ? "font-medium text-destructive" : "text-muted-foreground")}>{n}/{max}</span>;
}

export function CaptionEditor({
  draft,
  setDraft,
  selected,
}: {
  draft: Draft;
  setDraft: (d: Draft) => void;
  selected: string[];
}) {
  const custom = draft.captions !== undefined;
  // The tightest limit among selected platforms that use the main caption.
  const shared = selected.filter((id) => draft.captions?.[id] === undefined);
  const limit = Math.min(...shared.map((id) => platformById(id)?.maxChars ?? Infinity), Infinity);

  const [adapting, setAdapting] = useState(false);
  async function adapt() {
    setAdapting(true);
    try {
      const kind = draft.media.some((m) => m.kind === "video") ? "video" : draft.media.length ? "image" : "text";
      const r = await fetch("/api/captions/adapt", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ caption: draft.caption, platforms: selected, mediaKind: kind }) });
      const body = await r.json();
      if (!r.ok) throw new Error(body.error);
      setDraft({ ...draft, captions: { ...draft.captions, ...body.captions } });
      toast.success(`Captions adapted for ${Object.keys(body.captions).length} platforms. Review and edit below.`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setAdapting(false);
    }
  }

  const setOverride = (id: string, text: string) =>
    setDraft({ ...draft, captions: { ...draft.captions, [id]: text } });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="caption">Caption</Label>
          {limit !== Infinity && <Counter text={draft.caption} max={limit} />}
        </div>
        <Textarea
          id="caption"
          value={draft.caption}
          onChange={(e) => setDraft({ ...draft, caption: e.target.value })}
          placeholder="What do you want to say about this post? #hashtags @mentions"
          className="min-h-36 resize-y rounded-2xl border-[#d6d3cc] bg-white/80 text-base"
        />
      </div>

      <Button type="button" variant="outline" className="w-full rounded-2xl border-[#d6d3cc] bg-white/70" onClick={adapt} disabled={adapting || !draft.caption.trim() || !selected.length}>
        {adapting ? <Loader2 className="animate-spin" /> : <Sparkles />}
        {adapting ? "Adapting…" : "Adapt caption for each platform (AI)"}
      </Button>

      <div className="flex items-center justify-between rounded-2xl border border-[#e4e2dc] bg-white/60 px-3.5 py-2.5">
        <div>
          <Label htmlFor="custom">Customize per platform</Label>
          <p className="text-xs text-muted-foreground">Write a different caption for specific platforms.</p>
        </div>
        <Switch
          id="custom"
          checked={custom}
          onCheckedChange={(on) => setDraft({ ...draft, captions: on ? {} : undefined })}
        />
      </div>

      {custom &&
        selected.map((id) => {
          const p = platformById(id)!;
          const value = draft.captions?.[id] ?? draft.caption;
          return (
            <div key={id} className="space-y-1.5">
              <div className="flex items-center gap-2">
                <PlatformBadge id={id} className="size-5 rounded" />
                <span className="flex-1 text-sm font-medium">{p.name}</span>
                <Counter text={value} max={p.maxChars} />
              </div>
              <Textarea value={value} onChange={(e) => setOverride(id, e.target.value)} className="min-h-20 rounded-2xl border-[#d6d3cc] bg-white/80" />
            </div>
          );
        })}
    </div>
  );
}
