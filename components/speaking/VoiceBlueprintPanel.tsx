"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Loader2, Save, ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { PUBLISHING_PLATFORMS } from "@/lib/speaking/methodology";
import type { PlatformId, VoiceBlueprintRecord } from "@/lib/speaking/types";
import { cn } from "@/lib/utils";

interface VoiceBlueprintPanelProps {
  initialBlueprint: VoiceBlueprintRecord;
}

export function VoiceBlueprintPanel({
  initialBlueprint,
}: VoiceBlueprintPanelProps): React.ReactElement {
  const router = useRouter();
  const [bp, setBp] = useState<VoiceBlueprintRecord>(initialBlueprint);
  const [saving, setSaving] = useState(false);

  const establishedCount = [
    bp.positioning.trim(),
    bp.targetAudience.trim(),
    bp.storyFourLines.trim(),
    bp.industryContrarian.trim(),
    bp.startingPoint.trim(),
    ...bp.anchorStories.slice(0, 5).map((s) => s.summary.trim() || s.lesson.trim()),
  ].filter(Boolean).length;

  const totalAnchors = 5 + Math.min(5, bp.anchorStories.length);

  const togglePrimaryPlatform = (id: PlatformId): void => {
    const exists = bp.primaryPlatforms.includes(id);
    if (exists) {
      if (bp.primaryPlatforms.length <= 1) return;
      setBp((prev) => ({
        ...prev,
        primaryPlatforms: prev.primaryPlatforms.filter((p) => p !== id),
      }));
      return;
    }
    const next =
      bp.primaryPlatforms.length >= 2
        ? [bp.primaryPlatforms[1], id]
        : [...bp.primaryPlatforms, id];
    setBp((prev) => ({ ...prev, primaryPlatforms: next }));
  };

  const handleSave = async (): Promise<void> => {
    setSaving(true);
    try {
      const res = await fetch("/api/speaking/blueprint", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bp),
      });
      if (res.status === 401) {
        toast.error("Session locked or expired. Please unlock again.");
        router.push("/speaking/unlock?next=%2Fspeaking%2Fblueprint");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save blueprint");
      toast.success("Voice Blueprint saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save blueprint");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[820px] space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/speaking"
          className="inline-flex items-center gap-1.5 font-mono text-xs text-(--ink-2) hover:text-(--ink) no-underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Dashboard
        </Link>
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2) tabular-nums">
          {establishedCount} / {totalAnchors} anchors established
        </span>
      </div>

      <header className="rounded-[6px] border border-(--rule) bg-(--paper) p-4 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-(--ink-2)">
              Personal Positioning & Reusable Story Vault
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-normal text-(--ink) m-0">
              Your Voice Blueprint
            </h1>
            <p className="text-sm text-(--ink-2) max-w-[58ch] m-0 leading-relaxed">
              Capture your positioning, core beliefs, and 5 anchor stories once. Pull any story straight into Step 1 (&ldquo;E — Example&rdquo;) before recording—no blank page.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={saving}
            className="inline-flex items-center justify-center gap-1.5 rounded-[4px] bg-(--ink) text-(--bg) px-4 py-2.5 min-h-[42px] text-xs font-medium cursor-pointer disabled:opacity-50 shrink-0"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Save Blueprint
          </button>
        </div>
      </header>

      {/* Primary Platforms Rule (2 focus platforms) */}
      <section className="rounded-[6px] border border-(--rule) bg-(--paper) p-4 sm:p-6 space-y-3">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
            01 · Primary Distribution Focus (Pick 2)
          </div>
          <p className="text-xs text-(--ink-2) mt-1 mb-0">
            Even when cross-posting across TikTok, IG, YouTube, and X daily, mark the 2 channels you prioritize first.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {PUBLISHING_PLATFORMS.map((p) => {
            const active = bp.primaryPlatforms.includes(p.id);
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => togglePrimaryPlatform(p.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-[4px] border px-3 py-2 min-h-[38px] text-xs font-medium cursor-pointer transition-colors",
                  active
                    ? "border-(--ink) bg-(--ink) text-(--bg)"
                    : "border-(--rule) bg-(--bg) text-(--ink-2) hover:text-(--ink)"
                )}
              >
                {active && <Check className="h-3 w-3" aria-hidden="true" />}
                {p.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Core Positioning & Contrarian Answers */}
      <section className="rounded-[6px] border border-(--rule) bg-(--paper) p-4 sm:p-6 space-y-4">
        <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
          02 · Perspective & Thesis
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="bp-positioning" className="block text-xs font-medium text-(--ink)">
              Positioning Line
            </label>
            <input
              id="bp-positioning"
              type="text"
              value={bp.positioning}
              onChange={(e) => setBp((p) => ({ ...p, positioning: e.target.value }))}
              className="w-full rounded-[4px] border border-(--rule) bg-(--bg) px-3 py-2 text-base sm:text-sm text-(--ink)"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bp-starting" className="block text-xs font-medium text-(--ink)">
              Where I&apos;m Starting From (Day 1 Anchor)
            </label>
            <input
              id="bp-starting"
              type="text"
              value={bp.startingPoint}
              onChange={(e) => setBp((p) => ({ ...p, startingPoint: e.target.value }))}
              placeholder="Current focus, Rust / AI infra / Zamir..."
              className="w-full rounded-[4px] border border-(--rule) bg-(--bg) px-3 py-2 text-base sm:text-sm text-(--ink)"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="bp-audience" className="block text-xs font-medium text-(--ink)">
              Who I Speak To & What Keeps Them Stuck
            </label>
            <textarea
              id="bp-audience"
              rows={2}
              value={bp.targetAudience}
              onChange={(e) => setBp((p) => ({ ...p, targetAudience: e.target.value }))}
              className="w-full rounded-[4px] border border-(--rule) bg-(--bg) p-2.5 text-base sm:text-sm text-(--ink)"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bp-story4" className="block text-xs font-medium text-(--ink)">
              My Story in 4 Short Lines
            </label>
            <textarea
              id="bp-story4"
              rows={4}
              value={bp.storyFourLines}
              onChange={(e) => setBp((p) => ({ ...p, storyFourLines: e.target.value }))}
              placeholder="1. Where I started&#10;2. What forced me to care&#10;3. What I build & study now&#10;4. Where I'm headed"
              className="w-full rounded-[4px] border border-(--rule) bg-(--bg) p-2.5 text-base sm:text-sm text-(--ink)"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="bp-contrarian" className="block text-xs font-medium text-(--ink)">
              What My Industry / Peers Get Wrong
            </label>
            <textarea
              id="bp-contrarian"
              rows={4}
              value={bp.industryContrarian}
              onChange={(e) => setBp((p) => ({ ...p, industryContrarian: e.target.value }))}
              placeholder="Contrarian views you're willing to defend clearly..."
              className="w-full rounded-[4px] border border-(--rule) bg-(--bg) p-2.5 text-base sm:text-sm text-(--ink)"
            />
          </div>
        </div>
      </section>

      {/* 5 Core Reusable Anchor Stories */}
      <section className="rounded-[6px] border border-(--rule) bg-(--paper) p-4 sm:p-6 space-y-4">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
            03 · Five Reusable Anchor Stories
          </div>
          <p className="text-xs text-(--ink-2) mt-1 mb-0">
            Keep these as short factual spines—you can pull any story directly into your PREM Example box.
          </p>
        </div>

        <div className="divide-y divide-(--rule-2)">
          {bp.anchorStories.map((story, idx) => (
            <div key={story.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
              <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-[0.12em] text-(--ink-2)">
                <span>0{idx + 1}</span>
                <span>·</span>
                <span>Anchor Story</span>
              </div>
              <input
                type="text"
                aria-label={`Story ${idx + 1} title`}
                value={story.title}
                onChange={(e) => {
                  const next = [...bp.anchorStories];
                  next[idx] = { ...story, title: e.target.value };
                  setBp((p) => ({ ...p, anchorStories: next }));
                }}
                placeholder="Story title..."
                className="w-full rounded-[4px] border border-(--rule) bg-(--bg) px-3 py-2 text-base sm:text-sm font-medium text-(--ink)"
              />
              <input
                type="text"
                aria-label={`Story ${idx + 1} lesson`}
                value={story.lesson}
                onChange={(e) => {
                  const next = [...bp.anchorStories];
                  next[idx] = { ...story, lesson: e.target.value };
                  setBp((p) => ({ ...p, anchorStories: next }));
                }}
                placeholder="Core takeaway / point it proves..."
                className="w-full rounded-[4px] border border-(--rule) bg-(--bg) px-3 py-2 text-base sm:text-xs text-(--ink)"
              />
              <textarea
                rows={2}
                aria-label={`Story ${idx + 1} details`}
                value={story.summary}
                onChange={(e) => {
                  const next = [...bp.anchorStories];
                  next[idx] = { ...story, summary: e.target.value };
                  setBp((p) => ({ ...p, anchorStories: next }));
                }}
                placeholder="2-3 concrete lines (what happened, what broke, what shifted)..."
                className="w-full rounded-[4px] border border-(--rule) bg-(--bg) p-2.5 text-base sm:text-xs text-(--ink-2)"
              />
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
