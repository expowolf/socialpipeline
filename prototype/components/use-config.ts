"use client";
import { useEffect, useState } from "react";

export interface AppConfig {
  routes: Record<string, "direct" | "uploadpost" | "simulated">;
  storage: "supabase" | "local";
}

let cache: Promise<AppConfig> | null = null;

/** How each platform publishes (live vs simulated). Fetched once per page load. */
export function useConfig() {
  const [cfg, setCfg] = useState<AppConfig | null>(null);
  useEffect(() => {
    cache ??= fetch("/api/config").then((r) => r.json());
    cache.then(setCfg).catch(() => {});
  }, []);
  return cfg;
}
