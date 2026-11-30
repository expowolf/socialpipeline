"use client";
import Link from "next/link";
import { Ban, Copy, Pencil, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import type { Post } from "@/lib/store";

/** Edit / Duplicate / Cancel / Delete, depending on the post's status. */
export function PostActions({ post, onChange }: { post: Post; onChange: () => void }) {
  const editable = post.status === "draft" || post.status === "scheduled";

  async function remove() {
    const verb = post.status === "draft" ? "Delete this draft" : "Cancel this scheduled post";
    if (!confirm(`${verb}?`)) return;
    const r = await fetch(`/api/posts?id=${post.id}`, { method: "DELETE" });
    const body = await r.json();
    if (r.ok) toast.success(body.deleted ? "Draft deleted" : "Post cancelled");
    else toast.error(body.error);
    onChange();
  }

  return (
    <div className="flex items-center justify-end gap-0.5">
      {editable && (
        <Button variant="ghost" size="icon" className="size-8" title="Edit" render={<Link href={`/create?edit=${post.id}`} />}>
          <Pencil className="size-4" />
        </Button>
      )}
      <Button variant="ghost" size="icon" className="size-8" title="Duplicate" render={<Link href={`/create?duplicate=${post.id}`} />}>
        <Copy className="size-4" />
      </Button>
      {editable && (
        <Button variant="ghost" size="icon" className="size-8 text-destructive hover:text-destructive" title={post.status === "draft" ? "Delete" : "Cancel"} onClick={remove}>
          {post.status === "draft" ? <Trash2 className="size-4" /> : <Ban className="size-4" />}
        </Button>
      )}
    </div>
  );
}
