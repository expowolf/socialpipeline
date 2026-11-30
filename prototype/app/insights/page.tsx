"use client";
import { PageHeader } from "@/components/app-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { InsightsBento } from "@/components/ui/insights-bento";
import { usePosts } from "@/components/use-posts";

export default function InsightsPage() {
  const { posts } = usePosts();
  return (
    <>
      <PageHeader title="Insights" description="How your posting is going: volume, platforms, timing and delivery." />
      {posts ? <InsightsBento posts={posts} /> : <Skeleton className="h-[720px] w-full rounded-3xl" />}
    </>
  );
}
