import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireSpeakingAuth } from "@/lib/speaking/auth";
import { createDefaultVoiceBlueprint } from "@/lib/speaking/defaults";

export const dynamic = "force-dynamic";

const AnchorStorySchema = z.object({
  id: z.string().min(1).max(60),
  title: z.string().max(200),
  lesson: z.string().max(400),
  summary: z.string().max(2000),
});

const BlueprintPutSchema = z.object({
  positioning: z.string().max(300).default("Engineer. Writer. Builder."),
  targetAudience: z.string().max(1000).default(""),
  storyFourLines: z.string().max(2000).default(""),
  industryContrarian: z.string().max(2000).default(""),
  startingPoint: z.string().max(1000).default(""),
  anchorStories: z.array(AnchorStorySchema).max(10).default([]),
  primaryPlatforms: z
    .array(z.enum(["instagram", "tiktok", "x", "youtube", "website"]))
    .max(5)
    .default(["tiktok", "x"]),
});

export async function GET(): Promise<NextResponse> {
  const auth = await requireSpeakingAuth();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { supabase } = auth;

  const { data, error } = await supabase
    .from("speaking_voice_blueprint")
    .select("*")
    .eq("id", 1)
    .maybeSingle();

  if (error) {
    console.error("[speaking/blueprint] GET error:", error);
    return NextResponse.json({ blueprint: createDefaultVoiceBlueprint() });
  }

  return NextResponse.json({ blueprint: data ?? createDefaultVoiceBlueprint() });
}

export async function PUT(request: NextRequest): Promise<NextResponse> {
  const auth = await requireSpeakingAuth();
  if (auth.unauthorized) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const { supabase } = auth;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = BlueprintPutSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0].message },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const { data, error } = await supabase
    .from("speaking_voice_blueprint")
    .upsert(
      {
        id: 1,
        positioning: d.positioning,
        target_audience: d.targetAudience,
        story_four_lines: d.storyFourLines,
        industry_contrarian: d.industryContrarian,
        starting_point: d.startingPoint,
        anchor_stories: d.anchorStories,
        primary_platforms: d.primaryPlatforms,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    )
    .select()
    .single();

  if (error) {
    console.error("[speaking/blueprint] PUT error:", error);
    return NextResponse.json(
      { error: "Failed to save Voice Blueprint" },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, blueprint: data });
}
