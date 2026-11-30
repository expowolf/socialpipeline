"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, LayoutList, Palette, Plus, Zap, FlaskConical } from "lucide-react";
import { Logo, LogoMark } from "@/components/logo";
import { useConfig } from "@/components/use-config";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/", label: "Create", icon: Plus },
  { href: "/posts", label: "Posts", icon: LayoutList },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/brand", label: "Brand", icon: Palette },
];

function NavLink({ href, label, icon: Icon, active }: (typeof NAV)[number] & { active: boolean }) {
  return (
    <Link
      href={href}
      className={cn(
        "relative flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-white/70 hover:text-slate-900",
        active && "bg-white shadow-sm text-slate-900 before:absolute before:inset-y-1.5 before:-left-3 before:w-[3px] before:rounded-r before:bg-primary"
      )}
    >
      <Icon className="size-4" />
      {label}
    </Link>
  );
}

function ModeBadge() {
  const cfg = useConfig();
  if (!cfg) return null;
  const live = Object.values(cfg.routes).filter((r) => r !== "simulated").length;
  return (
    <div className="rounded-lg border border-white/70 bg-white/60 p-2.5 text-xs text-slate-600">
      <div className="flex items-center gap-1.5 font-medium text-slate-800">
        {live ? <Zap className="size-3.5 text-primary" /> : <FlaskConical className="size-3.5" />}
        {live ? `${live} of 9 platforms live` : "Simulation mode"}
      </div>
      <div className="mt-0.5">Storage: {cfg.storage === "supabase" ? "Supabase" : "this computer"}</div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const isActive = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-56 shrink-0 flex-col border-r border-white/60 bg-white/60 px-3 py-3 backdrop-blur-xl lg:flex">
        <Link href="/" className="mb-6 px-1 pt-1"><Logo /></Link>
        <nav className="flex flex-col gap-0.5">
          {NAV.map((n) => <NavLink key={n.href} {...n} active={isActive(n.href)} />)}
        </nav>
        <div className="mt-auto"><ModeBadge /></div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-40 flex h-12 items-center gap-1 border-b border-white/60 bg-white/70 px-3 backdrop-blur-xl lg:hidden">
          <Link href="/" className="mr-2" aria-label="Home"><LogoMark size={30} /></Link>
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href}
              className={cn("flex items-center gap-1.5 rounded px-2.5 py-1.5 text-[13px] text-slate-600", isActive(href) && "bg-slate-100 font-medium text-slate-900")}>
              <Icon className="size-4" />{label}
            </Link>
          ))}
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5 lg:px-8 lg:py-6">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end gap-3">
      <div className="min-w-0 flex-1">
        <h1 className="text-xl font-semibold text-slate-900">{title}</h1>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}
