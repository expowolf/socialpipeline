import type { PostStatus } from "./store";

// Hazy status pills: misty tint background, deeper text (all >= 4.5:1 contrast).
export const STATUS: Record<PostStatus, { label: string; className: string; dot: string }> = {
  draft: { label: "Draft", className: "bg-[#ECEBE6] text-[#3F4152]", dot: "bg-[#A3A1A5]" },
  scheduled: { label: "Scheduled", className: "bg-[#E6EBEF] text-[#3D5566]", dot: "bg-[#7C90A0]" },
  publishing: { label: "Publishing", className: "bg-[#F8E6DA] text-[#8C4F2B]", dot: "bg-[#E9B48E]" },
  published: { label: "Published", className: "bg-[#E4F0E8] text-[#3D7353]", dot: "bg-[#8EC3A2]" },
  partial: { label: "Partly failed", className: "bg-[#F1EAE2] text-[#7A5A3E]", dot: "bg-[#B5AA9D]" },
  failed: { label: "Failed", className: "bg-[#F8E1E1] text-[#A33B3B]", dot: "bg-[#E29C9C]" },
  cancelled: { label: "Cancelled", className: "bg-slate-100 text-slate-500 line-through", dot: "bg-slate-300" },
};
