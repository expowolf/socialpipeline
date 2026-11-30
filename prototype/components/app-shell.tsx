"use client";
// App frame, adapted from the App1 dashboard: collapsible sidebar + sticky header.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, Search } from "lucide-react";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar, NAV, NAV_SETTINGS, isActivePath } from "@/components/app-sidebar";
import { usePosts } from "@/components/use-posts";

function FailureBell() {
  const { posts } = usePosts();
  const failed = posts?.filter((p) => p.status === "failed" || p.status === "partial").length ?? 0;
  return (
    <Button variant="ghost" size="icon" aria-label={`Notifications${failed ? `: ${failed} failed posts` : ""}`} className="relative" render={<Link href="/posts?tab=failed" />}>
      <Bell />
      {failed > 0 && <span className="absolute right-1.5 top-1.5 size-2 rounded-full bg-[#b5aa9d] ring-2 ring-background" />}
    </Button>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const current = [...NAV, ...NAV_SETTINGS].find((n) => isActivePath(path, n.href));
  return (
    <TooltipProvider>
      <SidebarProvider>
        <AppSidebar />
        {/* min-w-0 lets the inset shrink below its content's min width (see App1). */}
        <SidebarInset className="min-w-0 bg-transparent">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-white/70 bg-white/70 px-4 backdrop-blur-xl sm:px-6">
            <SidebarTrigger aria-label="Toggle navigation" />
            <nav aria-label="Breadcrumb" className="flex min-w-0 items-center gap-1.5 text-sm">
              <span className="hidden text-muted-foreground sm:inline">SocialPipeline</span>
              <span className="hidden text-muted-foreground/60 sm:inline">/</span>
              <span className="truncate font-medium">{current?.label ?? "Home"}</span>
            </nav>
            <div className="ml-auto flex items-center gap-1">
              <Button variant="ghost" size="icon" aria-label="Search posts" render={<Link href="/posts" />}><Search /></Button>
              <FailureBell />
              <Avatar className="ml-1 size-8">
                <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">You</AvatarFallback>
              </Avatar>
            </div>
          </header>
          <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col p-4 sm:p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
