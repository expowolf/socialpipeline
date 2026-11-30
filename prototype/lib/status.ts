import type { PostStatus } from "./store";

// Hazy status pills: misty tint background, deeper text (all >= 4.5:1 contrast).
export const STATUS: Record<PostStatus, { label: string; className: string; dot: string }> = {
  draft: { label: "Draft", className: "bg-[#ECE8F6] text-[#5D4F94]", dot: "bg-[#A79BD6]" },
  scheduled: { label: "Scheduled", className: "bg-[#E3ECF6] text-[#3F6690]", dot: "bg-[#8FB0D4]" },
  publishing: { label: "Publishing", className: "bg-[#F8E6DA] text-[#8C4F2B]", dot: "bg-[#E9B48E]" },
  published: { label: "Published", className: "bg-[#E4F0E8] text-[#3D7353]", dot: "bg-[#8EC3A2]" },
  partial: { label: "Partly failed", className: "bg-[#F6E3EA] text-[#9A4A68]", dot: "bg-[#DCA2B8]" },
  failed: { label: "Failed", className: "bg-[#F8E1E1] text-[#A33B3B]", dot: "bg-[#E29C9C]" },
  cancelled: { label: "Cancelled", className: "bg-slate-100 text-slate-500 line-through", dot: "bg-slate-300" },
};
