"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarClock, FileText, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/app-shell";
import { MediaDropzone, type UploadingItem } from "@/components/composer/media-dropzone";
import { PlatformChecklist } from "@/components/composer/platform-checklist";
import { CaptionEditor } from "@/components/composer/caption-editor";
import { SchedulePicker, scheduleToDate, type Schedule } from "@/components/composer/schedule-picker";
import { platformById, validate, type Draft, type MediaItem } from "@/lib/platforms";
import type { Post } from "@/lib/store";

const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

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
      media: uploads.map(({ url, kind, name, size, type }) => ({ url: url ?? "", kind, name, size: size ?? 0, type: type ?? "" }) as MediaItem),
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
      <div className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="space-y-5">
          <Card>
            <CardHeader>
              <CardTitle>Media</CardTitle>
              <CardDescription>Photos or a video from your computer.</CardDescription>
            </CardHeader>
            <CardContent><MediaDropzone items={uploads} setItems={setUploads} /></CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Caption</CardTitle>
              <CardDescription>What do you want to say with this post?</CardDescription>
            </CardHeader>
            <CardContent>
              <CaptionEditor draft={draft} setDraft={(d) => setText({ caption: d.caption, captions: d.captions })} selected={selected} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-5 lg:sticky lg:top-6 lg:self-start">
          <Card>
            <CardHeader>
              <CardTitle>Post to</CardTitle>
              <CardDescription>{selected.length} of 9 selected</CardDescription>
            </CardHeader>
            <CardContent><PlatformChecklist draft={draft} selected={selected} setSelected={setSelected} /></CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>When</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <SchedulePicker value={schedule} onChange={setSchedule} />
              <Button className="h-10 w-full" disabled={!!busy || !!blocker} onClick={() => save(false)}>
                {busy === "submit" ? <Loader2 className="size-4 animate-spin" /> : schedule.mode === "now" ? <Send className="size-4" /> : <CalendarClock className="size-4" />}
                {schedule.mode === "now" ? "Post now" : editId ? "Update schedule" : "Schedule post"}
              </Button>
              {blocker && <p className="text-center text-xs text-muted-foreground">{blocker}</p>}
            </CardContent>
          </Card>
        </div>
      </div>
    </>
  );
}

export default function CreatePage() {
  return <Suspense><Composer /></Suspense>;
}
