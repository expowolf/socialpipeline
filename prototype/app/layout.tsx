import "./globals.css";
import { Inter } from "next/font/google";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/app-shell";
import { CronTicker } from "@/components/cron-ticker";
import { Toaster } from "@/components/ui/sonner";

const geist = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata = { title: "SocialPipeline", description: "Post once, publish everywhere." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable)}>
      <body className="min-h-screen bg-slate-50 text-foreground antialiased">
        <AppShell>{children}</AppShell>
        <CronTicker />
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
