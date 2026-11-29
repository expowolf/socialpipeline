"use client";
import { useCallback, useEffect, useState } from "react";
import type { Post } from "@/lib/store";

/** All posts, refreshed whenever something dispatches "posts-changed". */
export function usePosts() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const load = useCallback(() => fetch("/api/posts").then((r) => r.json()).then(setPosts).catch(() => setPosts([])), []);
  useEffect(() => {
    load();
    window.addEventListener("posts-changed", load);
    return () => window.removeEventListener("posts-changed", load);
  }, [load]);
  return { posts, reload: load };
}
