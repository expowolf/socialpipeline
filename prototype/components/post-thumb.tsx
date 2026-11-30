import { Film, Image as ImageIcon, Type } from "lucide-react";
import type { Post } from "@/lib/store";
import { cn } from "@/lib/utils";

export function PostThumb({ post, className }: { post: Post; className?: string }) {
  const m = post.draft.media[0];
  return (
    <span className={cn("relative grid shrink-0 place-items-center overflow-hidden rounded border bg-slate-100", className)}>
      {!m ? (
        <Type className="size-4 text-slate-400" />
      ) : !m.url ? (
        m.kind === "video" ? <Film className="size-4 text-slate-400" /> : <ImageIcon className="size-4 text-slate-400" />
      ) : m.kind === "image" ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={m.url} alt="" className="size-full object-cover" />
      ) : (
        <>
          <video src={m.url} className="size-full object-cover" muted preload="metadata" />
          <Film className="absolute left-0.5 top-0.5 size-3 text-white drop-shadow" />
        </>
      )}
      {post.draft.media.length > 1 && (
        <span className="absolute bottom-0.5 right-0.5 rounded bg-black/60 px-1 text-[9px] font-medium text-white">+{post.draft.media.length - 1}</span>
      )}
    </span>
  );
}
