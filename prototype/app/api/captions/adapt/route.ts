// Smart Platform Adaptation: rewrite one caption into a caption per platform
// that fits each platform's culture and character limit. Uses Claude with
// structured output, so the response is validated JSON, never free text.
// Needs ANTHROPIC_API_KEY. Model: CAPTION_MODEL (default claude-opus-5-5 at low
// effort; set CAPTION_MODEL=claude-haiku-5-5 for the cheapest option).
import { NextResponse } from "next/server";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import { PLATFORMS, charCount, platformById } from "@/lib/platforms";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const MODEL = process.env.CAPTION_MODEL || "claude-opus-5-5";

const STYLE: Record<string, string> = {
  tiktok: "conversational, hook in the first line, casual energy, 3-5 relevant hashtags at the end",
  instagram: "warm and visual, a strong first line before the 'more' cut, line breaks, a call to action, up to ~8 relevant hashtags at the end",
  youtube: "a YouTube Shorts TITLE: searchable keywords up front, clear and specific, no hashtag spam (at most 1-2), MAX 100 characters",
  x: "punchy and direct, one idea, at most 1-2 hashtags, fits in one post",
  threads: "conversational and personal, like talking to followers, few or no hashtags",
  linkedin: "professional and insightful: what was learned or why it matters, short paragraphs, 0-3 hashtags",
  facebook: "friendly and community-oriented, can be a little longer, invite comments",
  pinterest: "descriptive and keyword-rich for search: what it is and why to save it, no hashtags needed",
  bluesky: "casual and genuine, short, few or no hashtags, MAX 300 characters",
};

const Output = z.object({
  captions: z.array(z.object({ platform: z.string(), caption: z.string() })),
});

const client = new Anthropic(); // reads ANTHROPIC_API_KEY

export async function POST(req: Request) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: "AI captions need ANTHROPIC_API_KEY. Add it in Vercel → Environment Variables (see Setup)." }, { status: 400 });
  }
  const { caption, platforms, mediaKind } = (await req.json()) as { caption: string; platforms: string[]; mediaKind?: "video" | "image" | "text" };
  const targets = (platforms ?? []).filter((id) => platformById(id));
  if (!caption?.trim()) return NextResponse.json({ error: "Write a caption first, then adapt it" }, { status: 400 });
  if (!targets.length) return NextResponse.json({ error: "Pick at least one platform" }, { status: 400 });

  const rules = targets
    .map((id) => { const p = platformById(id)!; return `- ${id}: ${STYLE[id] ?? "natural for the platform"}. Hard limit ${p.maxChars} characters.`; })
    .join("\n");

  const system = `You adapt a creator's social media caption for each platform they post to.
Keep the creator's meaning, facts, voice and any @mentions or links exactly; never invent claims, prices, dates, links, promo codes or quotes that aren't in the original.
Match each platform's culture, and stay well under each platform's character limit (emoji count as one character).
Return one entry per requested platform, using the platform id exactly as given.`;

  try {
    const response = await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: "low", format: betaZodOutputFormat(Output) },
      // If a safety classifier declines, the API retries on a fallback model in the same call.
      ...(MODEL.startsWith("claude-haiku") ? {} : { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const }),
      system,
      messages: [{
        role: "user",
        content: `Post type: ${mediaKind ?? "unknown"}\n\nPlatforms and rules:\n${rules}\n\nOriginal caption:\n<caption>\n${caption}\n</caption>`,
      }],
    });

    if (response.stop_reason === "refusal") {
      return NextResponse.json({ error: "The AI declined to rewrite this caption. Edit it by hand." }, { status: 422 });
    }
    const parsed = response.parsed_output;
    if (!parsed) return NextResponse.json({ error: "The AI returned an unexpected format. Try again." }, { status: 502 });

    // Enforce the hard limits ourselves too: never hand back a caption that would be rejected.
    const captions: Record<string, string> = {};
    for (const id of targets) {
      const text = parsed.captions.find((c) => c.platform === id)?.caption?.trim();
      if (!text) continue;
      const max = PLATFORMS.find((p) => p.id === id)!.maxChars;
      captions[id] = charCount(text) <= max ? text : [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)].slice(0, max - 1).map((s) => s.segment).join("").trimEnd() + "…";
    }
    return NextResponse.json({ captions, model: response.model });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError) return NextResponse.json({ error: "ANTHROPIC_API_KEY is invalid" }, { status: 401 });
    if (error instanceof Anthropic.RateLimitError) return NextResponse.json({ error: "AI is busy (rate limited). Try again in a minute." }, { status: 429 });
    if (error instanceof Anthropic.APIError) return NextResponse.json({ error: `AI error ${error.status}: ${error.message}` }, { status: 502 });
    return NextResponse.json({ error: "Couldn't reach the AI service" }, { status: 502 });
  }
}
