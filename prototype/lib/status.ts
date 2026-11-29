import type { PostStatus } from "./store";

// Appsmith-style status pills: tinted background, darker text.
export const STATUS: Record<PostStatus, { label: string; className: string; dot: string }> = {
  draft: { label: "Draft", className: "bg-slate-100 text-slate-700", dot: "bg-slate-400" },
  scheduled: { label: "Scheduled", className: "bg-blue-50 text-blue-700", dot: "bg-blue-500" },
  publishing: { label: "Publishing", className: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
  published: { label: "Published", className: "bg-emerald-50 text-emerald-700", dot: "bg-emerald-500" },
  partial: { label: "Partly failed", className: "bg-orange-50 text-orange-700", dot: "bg-orange-500" },
  failed: { label: "Failed", className: "bg-red-50 text-red-700", dot: "bg-red-500" },
  cancelled: { label: "Cancelled", className: "bg-slate-100 text-slate-500 line-through", dot: "bg-slate-300" },
};
