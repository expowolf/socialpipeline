"use client";
// App navigation, adapted from the App1 dashboard sidebar for SocialPipeline.
import Link from "next/link";
import { usePathname } from "next/navigation";
import { BarChart3, CalendarDays, FlaskConical, LayoutDashboard, LayoutList, Link2, Palette, PenSquare, Settings2, Zap } from "lucide-react";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarMenu, SidebarMenuBadge, SidebarMenuButton, SidebarMenuItem, SidebarRail,
} from "@/components/ui/sidebar";
import { Logo, LogoMark } from "@/components/logo";
import { useConfig } from "@/components/use-config";
import { usePosts } from "@/components/use-posts";

export const NAV = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/create", label: "Create post", icon: PenSquare },
  { href: "/posts", label: "Posts", icon: LayoutList, badge: "drafts" as const },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/insights", label: "Insights", icon: BarChart3 },
];
export const NAV_SETTINGS = [
  { href: "/connections", label: "Connections", icon: Link2 },
  { href: "/setup", label: "Setup", icon: Settings2 },
  { href: "/brand", label: "Brand", icon: Palette },
];

export const isActivePath = (path: string, href: string) => (href === "/" ? path === "/" : path.startsWith(href));

function ModeCard() {
  const cfg = useConfig();
  if (!cfg) return null;
  const live = Object.values(cfg.routes).filter((r) => r !== "simulated").length;
  return (
    <div className="rounded-lg border bg-white/70 p-2.5 text-xs text-muted-foreground group-data-[collapsible=icon]:hidden">
      <div className="flex items-center gap-1.5 font-medium text-foreground">
        {live ? <Zap className="size-3.5 text-primary" /> : <FlaskConical className="size-3.5" />}
        {live ? `Live posting on` : "Simulation mode"}
      </div>
      <div className="mt-0.5">Storage: {cfg.storage === "supabase" ? "Supabase" : "this computer"}</div>
    </div>
  );
}

export function AppSidebar() {
  const path = usePathname();
  const { posts } = usePosts();
  const drafts = posts?.filter((p) => p.status === "draft").length ?? 0;

  const item = ({ href, label, icon: Icon, badge }: { href: string; label: string; icon: typeof LayoutDashboard; badge?: "drafts" }) => (
    <SidebarMenuItem key={href}>
      <SidebarMenuButton isActive={isActivePath(path, href)} tooltip={label} render={<Link href={href} />}>
        <Icon />
        <span>{label}</span>
      </SidebarMenuButton>
      {badge === "drafts" && drafts > 0 && <SidebarMenuBadge>{drafts}</SidebarMenuBadge>}
    </SidebarMenuItem>
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="px-3 pt-4 pb-2">
        <Link href="/" className="group-data-[collapsible=icon]:hidden"><Logo /></Link>
        <Link href="/" className="hidden group-data-[collapsible=icon]:block" aria-label="Home"><LogoMark size={32} /></Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>{NAV.map(item)}</SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>Settings</SidebarGroupLabel>
          <SidebarGroupContent><SidebarMenu>{NAV_SETTINGS.map(item)}</SidebarMenu></SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="p-3"><ModeCard /></SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
