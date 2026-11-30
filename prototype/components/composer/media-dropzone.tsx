"use client";
import { useRef, useState } from "react";
import { Film, ImagePlus, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import type { MediaItem } from "@/lib/platforms";
import { cn } from "@/lib/utils";

export interface UploadingItem extends Partial<MediaItem> {
  key: string;
  preview: string; // local object URL for instant preview
  kind: "image" | "video";
  name: string;
  progress: number; // 0-100
  status: "uploading" | "done" | "error";
}

const EXT_TYPES: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", heic: "image/heic", heif: "image/heif",
  mp4: "video/mp4", m4v: "video/mp4", mov: "video/quicktime", webm: "video/webm",
};

/** The file's MIME type; some systems (often HEIC/MOV) report none, so fall back to the extension. */
export function mimeOf(file: File) {
  return file.type || EXT_TYPES[file.name.split(".").pop()?.toLowerCase() ?? ""] || "";
}

/** Video length + size, or photo size, read locally before uploading (for pre-flight checks). */
function readMeta(file: File, kind: "image" | "video", src: string): Promise<{ duration?: number; width?: number; height?: number }> {
  return new Promise((resolve) => {
    const done = (m: { duration?: number; width?: number; height?: number }) => resolve(m);
    if (kind === "video") {
      const v = document.createElement("video");
      v.preload = "metadata";
      v.onloadedmetadata = () => done({ duration: isFinite(v.duration) ? v.duration : undefined, width: v.videoWidth || undefined, height: v.videoHeight || undefined });
      v.onerror = () => done({});
      v.src = src;
    } else {
      const img = new Image();
      img.onload = () => done({ width: img.naturalWidth, height: img.naturalHeight });
      img.onerror = () => done({});
      img.src = src;
    }
    setTimeout(() => done({}), 8000);
  });
}

// Ask the server where to put the file, then send it there with progress.
async function uploadFile(file: File, type: string, onProgress: (pct: number) => void): Promise<string> {
  const res = await fetch("/api/uploads", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: file.name, type, size: file.size }),
  });
  const target = await res.json().catch(() => ({ error: `Upload setup failed (${res.status})` }));
  if (!res.ok) throw new Error(target.error);

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", target.uploadUrl);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    xhr.onload = () => {
      if (xhr.status < 300) return resolve();
      let msg = `Upload failed (${xhr.status})`;
      try { const b = JSON.parse(xhr.responseText); msg += `: ${b.message ?? b.error ?? xhr.responseText}`; } catch { if (xhr.responseText) msg += `: ${xhr.responseText.slice(0, 160)}`; }
      reject(new Error(msg));
    };
    xhr.onerror = () => reject(new Error("Network error during upload (check your connection, or CORS on the storage host)"));
    if (target.mode === "supabase") {
      // Same request supabase-js's uploadToSignedUrl sends.
      const form = new FormData();
      form.append("cacheControl", "3600");
      form.append("", file);
      xhr.setRequestHeader("x-upsert", "false");
      if (target.apiKey) {
        xhr.setRequestHeader("apikey", target.apiKey);
        xhr.setRequestHeader("Authorization", `Bearer ${target.apiKey}`);
      }
      xhr.send(form);
    } else {
      xhr.setRequestHeader("Content-Type", type);
      xhr.send(file);
    }
  });
  return target.publicUrl;
}

export function MediaDropzone({
  items,
  setItems,
}: {
  items: UploadingItem[];
  setItems: React.Dispatch<React.SetStateAction<UploadingItem[]>>;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const patch = (key: string, p: Partial<UploadingItem>) =>
    setItems((all) => all.map((i) => (i.key === key ? { ...i, ...p } : i)));

  function addFiles(files: FileList | null) {
    for (const file of Array.from(files ?? [])) {
      const type = mimeOf(file);
      const kind = type.startsWith("video/") ? "video" : type.startsWith("image/") ? "image" : null;
      if (!kind) {
        toast.error(`${file.name}: only photos and videos`);
        continue;
      }
      const key = crypto.randomUUID();
      const preview = URL.createObjectURL(file);
      setItems((all) => [...all, { key, kind, name: file.name, size: file.size, type, preview, progress: 0, status: "uploading" }]);
      readMeta(file, kind, preview).then((meta) => patch(key, meta));
      uploadFile(file, type, (progress) => patch(key, { progress }))
        .then((url) => patch(key, { url, status: "done", progress: 100 }))
        .catch((e) => {
          patch(key, { status: "error" });
          toast.error(`${file.name}: ${e.message}`);
        });
    }
  }

  function remove(key: string) {
    setItems((all) => {
      const gone = all.find((i) => i.key === key);
      if (gone) URL.revokeObjectURL(gone.preview);
      return all.filter((i) => i.key !== key);
    });
  }

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => input.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => { e.preventDefault(); setDragging(false); addFiles(e.dataTransfer.files); }}
        className={cn(
          "flex w-full flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed px-6 py-10 text-center transition-colors",
          dragging ? "border-[#4e5166] bg-white/80" : "border-[#4e5166]/25 bg-white/45 hover:border-[#4e5166]/45 hover:bg-white/65"
        )}
      >
        <span className="grid size-12 place-items-center rounded-2xl bg-white shadow-sm">
          <ImagePlus className="size-6 text-[#4e5166]" />
        </span>
        <span className="font-medium">Drop photos or a video here</span>
        <span className="text-sm text-muted-foreground">or click to browse your computer</span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*,video/*"
        multiple
        hidden
        onChange={(e) => { addFiles(e.target.files); e.target.value = ""; }}
      />

      {items.length > 0 && (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {items.map((i) => (
            <div key={i.key} className="group relative aspect-square overflow-hidden rounded-2xl border border-white/80 bg-white/60 shadow-sm">
              {i.kind === "image" ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={i.preview} alt={i.name} className="size-full object-cover" />
              ) : (
                <video src={i.preview} className="size-full object-cover" muted playsInline />
              )}
              {i.kind === "video" && (
                <span className="absolute left-1.5 top-1.5 rounded bg-black/60 p-1 text-white"><Film className="size-3" /></span>
              )}
              {i.status === "uploading" && (
                <div className="absolute inset-0 grid place-items-center bg-black/40 text-sm font-medium text-white">
                  <span className="flex items-center gap-1.5"><Loader2 className="size-4 animate-spin" />{i.progress}%</span>
                </div>
              )}
              {i.status === "error" && (
                <div className="absolute inset-0 grid place-items-center bg-destructive/70 text-xs font-medium text-white">Failed</div>
              )}
              <button
                type="button"
                onClick={() => remove(i.key)}
                className="absolute right-1.5 top-1.5 rounded-full bg-black/60 p-1 text-white opacity-80 hover:opacity-100"
                aria-label={`Remove ${i.name}`}
              >
                <X className="size-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
