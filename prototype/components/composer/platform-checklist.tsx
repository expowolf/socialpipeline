"use client";
// Platform picker: a grid of logo tiles you toggle on/off, each showing whether
// it's live or simulated and any problem with the current post.
import { Check, CircleAlert } from "lucide-react";
import { PlatformBadge } from "@/components/platform-badge";
import { PLATFORMS, validate, warnings, type Draft } from "@/lib/platforms";
import { cn } from "@/lib/utils";
import { useConfig } from "@/components/use-config";

export function PlatformChecklist({ draft, selected, setSelected }: { draft: Draft; selected: string[]; setSelected: (ids: string[]) => void }) {
  const cfg = useConfig();
  const all = selected.length === PLATFORMS.length;
  const toggle = (id: string) => setSelected(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div>
      <div className="mb-3 flex justify-end">
        <button type="button" onClick={() => setSelected(all ? [] : PLATFORMS.map((p) => p.id))}
          className="text-xs font-semibold text-[#3f4152] underline-offset-4 hover:underline">
          {all ? "Clear all" : "Select all"}
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {PLATFORMS.map((p) => {
          const on = selected.includes(p.id);
          const errs = on ? validate(p, draft) : [];
          const warns = on && !errs.length ? warnings(p, draft) : [];
          const live = cfg && cfg.routes[p.id] !== "simulated";
          return (
            <button key={p.id} type="button" role="checkbox" aria-checked={on} onClick={() => toggle(p.id)}
              title={[...errs, ...warns].join(" · ") || p.name}
              className={cn(
                "relative flex min-h-[92px] flex-col items-center justify-center gap-1.5 rounded-2xl border px-1.5 py-2.5 text-center transition-all",
                on ? "border-[#4e5166]/50 bg-white shadow-[0_6px_18px_-10px_rgb(78_81_102/.6)]" : "border-white/80 bg-white/40 opacity-70 hover:opacity-100",
                errs.length > 0 && "border-[#d47a7a]/60"
              )}>
              <span className={cn("absolute right-1.5 top-1.5 grid size-4 place-items-center rounded-full border",
                on ? "border-[#4e5166] bg-[#4e5166] text-white" : "border-[#d6d3cc] bg-white")}>
                {on && <Check className="size-3" strokeWidth={3} />}
              </span>
              <PlatformBadge id={p.id} className="size-8 rounded-xl" />
              <span className="text-[12px] leading-tight font-medium text-[#2f3140]">{p.name.replace(" Page", "").replace(" Shorts", "")}</span>
              {errs.length ? (
                <span className="flex items-center gap-0.5 text-[10px] leading-tight text-destructive"><CircleAlert className="size-3 shrink-0" />{errs[0]}</span>
              ) : warns.length ? (
                <span className="text-[10px] leading-tight text-[#8c4f2b]">⚠ {warns[0]}</span>
              ) : cfg ? (
                <span className={cn("text-[10px] font-semibold uppercase tracking-wide", live ? "text-[#3d7353]" : "text-[#a3a1a5]")}>{live ? "live" : "simulated"}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
