"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, FileText, Images, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Cap, GRAD, Tile } from "@/components/ui/bento";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app-shell";
import { MediaDropzone, type UploadingItem } from "@/components/composer/media-dropzone";
import { PlatformChecklist } from "@/components/composer/platform-checklist";
import { CaptionEditor } from "@/components/composer/caption-editor";
import { SchedulePicker, scheduleToDate, type Schedule } from "@/components/composer/schedule-picker";
import { fmtDur, platformById, validate, type Draft, type MediaItem } from "@/lib/platforms";
import type { Post } from "@/lib/store";

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

function TileHead({ title, hint, right }: { title: string; hint?: string; right?: React.ReactNode }) {
  return (
    <div className="mb-4 flex items-start justify-between gap-3">
      <div>
        <div className="text-lg font-semibold tracking-tight text-[#2f3140]">{title}</div>
        {hint && <div className="text-xs text-[#646268]">{hint}</div>}
      </div>
      {right}
    </div>
  );
}

function Count({ icon: Icon, n }: { icon: typeof Images; n: number }) {
  return <span className="inline-flex items-center gap-1 rounded-full bg-white/70 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#3f4152]"><Icon className="size-3.5" />{n}</span>;
}

function defaultSchedule(): Schedule {
  const d = new Date(Date.now() + 60 * 60_000); // an hour from now
  return { mode: "now", date: d, time: hhmm(d) };
}

function Composer() {
  const router = useRouter();
  const params = useSearchParams();
  const editId = params.get("edit");
  const fromId = editId ?? params.get("duplicate");

  const [uploads, setUploads] = useState<UploadingItem[]>([]);
  const [text, setText] = useState<Pick<Draft, "caption" | "captions">>({ caption: "" });
  const [selected, setSelected] = useState<string[]>(["instagram", "tiktok"]);
  const [schedule, setSchedule] = useState<Schedule>(defaultSchedule);
  const [busy, setBusy] = useState<null | "draft" | "submit">(null);
  const [loading, setLoading] = useState(!!fromId);

  // Load a post to edit or duplicate.
  useEffect(() => {
    if (!fromId) return;
    fetch(`/api/posts?id=${fromId}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("Post not found"))))
      .then((p: Post) => {
        setUploads(p.draft.media.map((m) => ({ ...m, key: crypto.randomUUID(), preview: m.url, progress: 100, status: "done" })));
        setText({ caption: p.draft.caption, captions: p.draft.captions });
        setSelected(p.platforms);
        if (editId && p.scheduledAt) {
          const d = new Date(p.scheduledAt);
          setSchedule({ mode: "later", date: d, time: hhmm(d) });
        }
        if (editId && !["draft", "scheduled"].includes(p.status)) {
          toast.info("That post was already sent, so this is a copy.");
          router.replace(`/create?duplicate=${p.id}`);
        }
      })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, [fromId, editId, router]);

  const draft: Draft = useMemo(
    () => ({
      ...text,
      media: uploads.map(({ url, kind, name, size, type, duration, width, height }) => ({ url: url ?? "", kind, name, size: size ?? 0, type: type ?? "", duration, width, height }) as MediaItem),
    }),
    [text, uploads]
  );

  const uploading = uploads.some((u) => u.status === "uploading");
  const failedUpload = uploads.some((u) => u.status === "error");
  const problems = selected.flatMap((id) => validate(platformById(id)!, draft).map((e) => `${platformById(id)!.name}: ${e}`));
  const when = schedule.mode === "later" ? scheduleToDate(schedule) : null;
  const inPast = when !== null && when.getTime() < Date.now();

  const uploadBlocker = uploading ? "Waiting for uploads to finish…" : failedUpload ? "Remove the failed upload" : null;
  const blocker =
    uploadBlocker ?? (!selected.length ? "Pick at least one platform" : problems[0] ?? (inPast ? "Pick a time in the future" : null));

  async function save(asDraft: boolean) {
    setBusy(asDraft ? "draft" : "submit");
    try {
      const res = await fetch(editId ? `/api/posts?id=${editId}` : "/api/posts", {
        method: editId ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ draft, platforms: selected, scheduledAt: when?.toISOString() ?? null, asDraft }),
      });
      const post = await res.json();
      if (!res.ok) throw new Error(post.error);

      if (post.status === "draft") toast.success("Draft saved");
      else if (post.status === "scheduled")
        toast.success(`Scheduled for ${new Date(post.scheduledAt).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}`);
      else {
        const bad = post.results.filter((r: any) => !r.ok);
        if (bad.length) toast.error(`Failed on ${bad.map((r: any) => `${platformById(r.platform)?.name}: ${r.error}`).join("; ")}`);
        else toast.success(`Posted to ${post.results.length} platform${post.results.length > 1 ? "s" : ""}`);
      }
      window.dispatchEvent(new Event("posts-changed"));
      router.push("/posts");
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setBusy(null);
    }
  }

  const title = editId ? "Edit post" : fromId ? "Duplicate post" : "Create post";
  if (loading) return <div className="grid h-64 place-items-center text-muted-foreground"><Loader2 className="size-5 animate-spin" /></div>;

  return (
    <>
      <PageHeader
        title={title}
        description="Upload once, write your caption, pick where it goes."
        actions={
          <Button variant="outline" onClick={() => save(true)} disabled={!!busy || !!uploadBlocker}>
            {busy === "draft" ? <Loader2 className="size-4 animate-spin" /> : <FileText className="size-4" />}
            Save draft
          </Button>
        }
      />
      <div className="grid gap-3.5 lg:grid-cols-[7fr_5fr] lg:items-start">
        <div className="flex flex-col gap-3.5">
        <Tile label="Media" bg={GRAD.lavender}>
          <TileHead title="Media" hint="Photos or a video from your computer" right={uploads.length ? <Count icon={Images} n={uploads.length} /> : null} />
          <MediaDropzone items={uploads} setItems={setUploads} />
        </Tile>

        <Tile label="Caption" bg={GRAD.glass}>
          <TileHead title="Caption" hint="What do you want to say with this post?" />
          <CaptionEditor draft={draft} setDraft={(d) => setText({ caption: d.caption, captions: d.captions })} selected={selected} />
        </Tile>

        </div>

        <div className="flex flex-col gap-3.5 lg:sticky lg:top-20">
        <Tile label="Post to" bg={GRAD.glass}>
          <TileHead title="Post to" hint={`${selected.length} of 9 platforms`} />
          <PlatformChecklist draft={draft} selected={selected} setSelected={setSelected} />
        </Tile>

        <Tile label="When" bg={GRAD.mist}>
          <TileHead title="When" hint={schedule.mode === "now" ? "Goes out as soon as you post" : "Goes out at the time you pick"} />
          <SchedulePicker value={schedule} onChange={setSchedule} />
          <div className="mt-4 rounded-2xl border border-white/80 bg-white/60 p-3 text-[13px]">
            <Cap className="mb-1.5">Summary</Cap>
            <p className="text-[#3f4152]">
              {(() => { const v = uploads.find((u) => u.kind === "video"); return v?.duration ? `A ${fmtDur(v.duration)}${v.width ? ` ${v.width}×${v.height}` : ""} video` : uploads.length ? `${uploads.length} file${uploads.length > 1 ? "s" : ""}` : "Text only"; })()} to{" "}
              <span className="font-semibold">{selected.length} platform{selected.length === 1 ? "" : "s"}</span>
              {when ? <>, on <span className="font-semibold">{when.toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</span></> : ", right away"}.
            </p>
          </div>
          <Button className="mt-4 h-11 w-full rounded-xl text-[15px]" disabled={!!busy || !!blocker} onClick={() => save(false)}>
            {busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : schedule.mode === "now" ? <Send className="size-4" /> : <CalendarClock className="size-4" />}
            {schedule.mode === "now" ? "Post now" : editId ? "Update schedule" : "Schedule post"}
          </Button>
          {blocker && <p className="mt-2 text-center text-xs text-[#646268]">{blocker}</p>}
        </Tile>
        </div>
      </div>
    </>
  );
}

export default function CreatePage() {
  return <Suspense><Composer /></Suspense>;
}
