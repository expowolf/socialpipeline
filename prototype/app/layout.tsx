import "./globals.css";
import { Antonio, Inter, Sacramento } from "next/font/google";
import { cn } from "@/lib/utils";
import { AppShell } from "@/components/app-shell";
import { CronTicker } from "@/components/cron-ticker";
import { Toaster } from "@/components/ui/sonner";

const geist = Inter({ subsets: ["latin"], variable: "--font-sans" });
// Logo lettering, matched to the hand sketch: monoline cursive + thin condensed caps.
const logoScript = Sacramento({ subsets: ["latin"], weight: "400", variable: "--font-sacramento" });
const logoCaps = Antonio({ subsets: ["latin"], weight: "100", variable: "--font-antonio" });

export const metadata = { title: "SocialPipeline", description: "Post once, publish everywhere." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={cn("font-sans", geist.variable, logoScript.variable, logoCaps.variable)}>
      <body className="min-h-screen text-foreground antialiased">
        <AppShell>{children}</AppShell>
        <CronTicker />
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
