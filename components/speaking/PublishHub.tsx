"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { toast } from "sonner";
import { distillHookAndCaption } from "@/lib/speaking/content-bridge";
import {
  CAROUSEL_PLATFORMS,
  DAILY_X_TARGET,
  PUBLISHING_PLATFORMS,
  VIDEO_CROSSPOST_PLATFORMS,
} from "@/lib/speaking/methodology";
import { safeMediaOrExternalUrl } from "@/lib/speaking/url";
import { VIDEO_CATEGORIES } from "@/lib/videos/types";
import { isVideoEmbedPlatform, validatePlatformUrl } from "@/lib/videos/validation";
import type {
  ContentKind,
  CurriculumDay,
  DailySession,
  PlatformId,
  PublicationRecord,
  VoiceBlueprintRecord,
  XTakeEntry,
} from "@/lib/speaking/types";
import { cn } from "@/lib/utils";

export function pubKey(
  platform: PlatformId,
  slotNumber: 1 | 2,
  contentKind: ContentKind
): string {
  return `${platform}:${slotNumber}:${contentKind}`;
}

interface PublishHubProps {
  day: CurriculumDay;
  session: DailySession;
  blueprint: VoiceBlueprintRecord;
  publications: Record<string, PublicationRecord>;
  savingSection: string | null;
  onUpdateSession: (patch: Partial<DailySession>) => void;
  onUpdatePublication: (key: string, patch: Partial<PublicationRecord>) => void;
  onSaveDistribution: () => Promise<void>;
  onToggleComplete: () => Promise<void>;
}

function emptyPub(
  dayNumber: number,
  platform: PlatformId,
  slotNumber: 1 | 2,
  contentKind: ContentKind
): PublicationRecord {
  return {
    dayNumber,
    platform,
    slotNumber,
    contentKind,
    published: false,
    url: "",
    caption: "",
    publishedAt: null,
    notes: "",
    videoCategory: "Speaking Challenge",
    syncToVideos: isVideoEmbedPlatform(platform),
    siteVideoId: null,
  };
}

export function PublishHub({
  day,
  session,
  blueprint,
  publications,
  savingSection,
  onUpdateSession,
  onUpdatePublication,
  onSaveDistribution,
  onToggleComplete,
}: PublishHubProps): React.ReactElement {
  const distilled = useMemo(
    () => distillHookAndCaption({ day, session, blueprint }),
    [day, session, blueprint]
  );

  const [sharedCaption, setSharedCaption] = useState(distilled.caption);
  const [slotCategories, setSlotCategories] = useState<{ 1: string; 2: string }>(() => {
    const pickCat = (slot: 1 | 2): string => {
      for (const platId of VIDEO_CROSSPOST_PLATFORMS) {
        const saved = publications[pubKey(platId, slot, "video")]?.videoCategory;
        if (saved && saved.trim()) return saved;
      }
      return "Speaking Challenge";
    };
    return { 1: pickCat(1), 2: pickCat(2) };
  });
  const [takeText, setTakeText] = useState("");
  const [takeUrl, setTakeUrl] = useState("");

  const getPub = (
    platform: PlatformId,
    slotNumber: 1 | 2,
    contentKind: ContentKind
  ): PublicationRecord =>
    publications[pubKey(platform, slotNumber, contentKind)] ??
    emptyPub(day.dayNumber, platform, slotNumber, contentKind);

  const primarySet = new Set(blueprint.primaryPlatforms);

  const videoSlotCount = ([1, 2] as const).filter((slot) =>
    VIDEO_CROSSPOST_PLATFORMS.some(
      (platId) => getPub(platId, slot, "video").published
    )
  ).length;
  const carouselCount = CAROUSEL_PLATFORMS.filter(
    (p) => getPub(p.id, 1, "carousel").published
  ).length;

  const xCount = Math.max(0, Math.min(DAILY_X_TARGET, session.xTakesCount ?? 0));
  const xPercent = Math.round((xCount / DAILY_X_TARGET) * 100);

  const handleRefreshDistiller = (): void => {
    setSharedCaption(distilled.caption);
    toast.success("Distilled Hook, CTA & caption from your PREM notes");
  };

  const handleApplyCaptionToVideoSlot = (slotNumber: 1 | 2): void => {
    const caption = sharedCaption.trim() || distilled.caption;
    for (const platId of VIDEO_CROSSPOST_PLATFORMS) {
      const k = pubKey(platId, slotNumber, "video");
      onUpdatePublication(k, { caption });
    }
    toast.success(`Applied shared caption to Video Slot 0${slotNumber} across TikTok, IG & YouTube`);
  };

  const handleApplySlotCategory = (slotNumber: 1 | 2, category: string): void => {
    setSlotCategories((prev) => ({ ...prev, [slotNumber]: category }));
    for (const platId of VIDEO_CROSSPOST_PLATFORMS) {
      const k = pubKey(platId, slotNumber, "video");
      onUpdatePublication(k, { videoCategory: category });
    }
  };

  const handleCopyText = async (label: string, text: string): Promise<void> => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(`Copied ${label}`);
    } catch {
      toast.error("Copy unavailable in this browser context");
    }
  };

  const handleStepXCount = (delta: number): void => {
    const next = Math.max(0, Math.min(DAILY_X_TARGET, xCount + delta));
    onUpdateSession({ xTakesCount: next });
  };

  const handleAddXTake = (): void => {
    const cleanText = takeText.trim();
    const cleanUrl = takeUrl.trim();
    if (!cleanText && !cleanUrl) {
      toast.error("Enter a take summary or x.com post URL");
      return;
    }
    if (cleanUrl) {
      const check = validatePlatformUrl("x", cleanUrl);
      if (!check.ok) {
        toast.error(check.error);
        return;
      }
    }
    const newEntry: XTakeEntry = {
      id:
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: cleanText || "Published X take",
      url: cleanUrl || undefined,
      createdAt: new Date().toISOString(),
    };
    const nextTakes = [newEntry, ...(session.xTakes ?? [])].slice(0, 50);
    const nextCount = Math.min(DAILY_X_TARGET, Math.max(xCount + 1, nextTakes.length));
    onUpdateSession({
      xTakes: nextTakes,
      xTakesCount: nextCount,
    });
    setTakeText("");
    setTakeUrl("");
  };

  const handleRemoveXTake = (id: string): void => {
    const nextTakes = (session.xTakes ?? []).filter((t) => t.id !== id);
    onUpdateSession({ xTakes: nextTakes });
  };

  return (
    <section className="rounded-[6px] border border-(--rule) bg-(--paper) p-4 sm:p-6 space-y-6">
      {/* Header + Live Cadence Ledger */}
      <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-(--rule-2)">
        <div className="space-y-1">
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-(--ink-2)">
            Distribution Ledger · Day {day.dayNumber}
          </div>
          <h2 className="font-display text-xl sm:text-2xl font-normal text-(--ink) m-0">
            Publish Once Everywhere
          </h2>
          <p className="text-xs text-(--ink-2) m-0">
            2 daily videos cross-posted to TikTok / Instagram / YouTube, cross-platform carousels, and up to {DAILY_X_TARGET} X takes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/speaking/progress#videos-manager"
            className="inline-flex items-center gap-1 rounded-[4px] border border-(--rule) bg-(--bg) px-3 py-2 min-h-[38px] text-xs font-medium text-(--ink-2) hover:text-(--ink) no-underline"
          >
            Review /videos
          </Link>
          <button
            type="button"
            onClick={() => void onSaveDistribution()}
            disabled={savingSection === "publications" || savingSection === "session"}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-(--rule) bg-(--bg) px-3.5 py-2 min-h-[38px] text-xs font-medium text-(--ink) cursor-pointer hover:border-(--ink)"
          >
            {savingSection === "publications" ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            Save Distribution
          </button>
        </div>
      </div>

      {/* Monospace Output Pulse Strip */}
      <div className="grid grid-cols-3 divide-x divide-(--rule-2) rounded-[4px] border border-(--rule-2) bg-(--bg)">
        <div className="px-3 py-2.5 sm:px-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
            Daily Videos
          </div>
          <div className="font-mono text-sm sm:text-base text-(--ink) tabular-nums mt-0.5">
            {videoSlotCount} <span className="text-(--ink-2)">/ 2</span>
          </div>
        </div>
        <div className="px-3 py-2.5 sm:px-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
            Carousels
          </div>
          <div className="font-mono text-sm sm:text-base text-(--ink) tabular-nums mt-0.5">
            {carouselCount} <span className="text-(--ink-2)">live</span>
          </div>
        </div>
        <div className="px-3 py-2.5 sm:px-4">
          <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
            X Takes
          </div>
          <div className="font-mono text-sm sm:text-base text-(--ink) tabular-nums mt-0.5">
            {xCount} <span className="text-(--ink-2)">/ {DAILY_X_TARGET}</span>
          </div>
        </div>
      </div>

      {/* 01 / Hook, CTA & Shared Caption Distiller */}
      <div className="rounded-[4px] border border-(--rule-2) bg-(--bg) p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
              01
            </span>
            <h3 className="text-sm font-medium text-(--ink) m-0">
              Hook, CTA &amp; Caption Distiller
            </h3>
          </div>
          <button
            type="button"
            onClick={handleRefreshDistiller}
            className="inline-flex items-center gap-1.5 rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-(--ink) cursor-pointer hover:border-(--ink)"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Regenerate from PREM
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-[4px] border border-(--rule-2) bg-(--paper) p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
                Spoken Opening Hook
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText("hook", distilled.hook)}
                className="inline-flex items-center gap-1 font-mono text-[10px] text-(--ink-2) hover:text-(--ink) cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy
              </button>
            </div>
            <p className="text-xs text-(--ink) leading-relaxed m-0">{distilled.hook}</p>
          </div>

          <div className="rounded-[4px] border border-(--rule-2) bg-(--paper) p-3 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
                Closing CTA
              </span>
              <button
                type="button"
                onClick={() => void handleCopyText("CTA", distilled.cta)}
                className="inline-flex items-center gap-1 font-mono text-[10px] text-(--ink-2) hover:text-(--ink) cursor-pointer"
              >
                <Copy className="h-3 w-3" aria-hidden="true" />
                Copy
              </button>
            </div>
            <p className="text-xs text-(--ink) leading-relaxed m-0">{distilled.cta}</p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor={`shared-caption-${day.dayNumber}`}
            className="block font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)"
          >
            Shared Cross-Post Caption (Editable)
          </label>
          <textarea
            id={`shared-caption-${day.dayNumber}`}
            rows={3}
            value={sharedCaption}
            onChange={(e) => setSharedCaption(e.target.value)}
            className="w-full rounded-[4px] border border-(--rule) bg-(--paper) p-2.5 text-base sm:text-xs text-(--ink) focus:border-(--ink) focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleApplyCaptionToVideoSlot(1)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              Apply to Video 01
            </button>
            <button
              type="button"
              onClick={() => handleApplyCaptionToVideoSlot(2)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              Apply to Video 02
            </button>
            <button
              type="button"
              onClick={() => void handleCopyText("caption", sharedCaption)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 min-h-[34px] text-xs font-medium text-(--ink-2) cursor-pointer hover:text-(--ink)"
            >
              Copy Caption
            </button>
          </div>
        </div>
      </div>

      {/* 02 / Twice-Daily Videos — Same Video Cross-Posted */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Video className="h-4 w-4 text-(--ink-2)" aria-hidden="true" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
            02
          </span>
          <h3 className="text-base font-medium text-(--ink) m-0">
            Twice-Daily Videos · Same Video Across TikTok, Instagram &amp; YouTube
          </h3>
        </div>

        {([1, 2] as const).map((slotNumber) => (
          <div
            key={slotNumber}
            className="rounded-[4px] border border-(--rule-2) bg-(--bg) p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-(--rule-2)">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-(--ink)">
                  Video Slot 0{slotNumber}
                </span>
                <span className="text-xs text-(--ink-2)">
                  {slotNumber === 1
                    ? "Primary daily video (same edit cross-posted)"
                    : "Second daily video (same edit cross-posted)"}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <label
                  htmlFor={`slot-cat-${day.dayNumber}-${slotNumber}`}
                  className="font-mono text-[10px] uppercase tracking-[0.12em] text-(--ink-2)"
                >
                  /videos Category:
                </label>
                <select
                  id={`slot-cat-${day.dayNumber}-${slotNumber}`}
                  value={slotCategories[slotNumber]}
                  onChange={(e) => handleApplySlotCategory(slotNumber, e.target.value)}
                  className="rounded-[4px] border border-(--rule) bg-(--paper) px-2 py-1 text-base sm:text-xs text-(--ink)"
                >
                  {VIDEO_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
              {VIDEO_CROSSPOST_PLATFORMS.map((platId) => {
                const platMeta = PUBLISHING_PLATFORMS.find((item) => item.id === platId) ?? {
                  id: platId,
                  label: platId,
                  placeholder: "https://...",
                };
                const k = pubKey(platId, slotNumber, "video");
                const p = getPub(platId, slotNumber, "video");
                const isPrimary = primarySet.has(platId);
                const urlCheck = p.url.trim()
                  ? validatePlatformUrl(platId, p.url)
                  : p.published
                  ? { ok: false as const, error: `Enter a valid ${platMeta.label} URL.` }
                  : { ok: true as const, normalizedUrl: "" };

                return (
                  <div
                    key={k}
                    className={cn(
                      "rounded-[4px] border bg-(--paper) p-3 space-y-2.5",
                      isPrimary ? "border-(--ink)/45" : "border-(--rule-2)"
                    )}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-medium text-(--ink)">
                            {platMeta.label}
                          </span>
                          {isPrimary && (
                            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-(--ink-2)">
                              · Primary
                            </span>
                          )}
                          {p.siteVideoId && (
                            <Link
                              href="/speaking/progress#videos-manager"
                              className="font-mono text-[10px] text-(--good) no-underline hover:underline"
                            >
                              /videos
                            </Link>
                          )}
                        </div>
                      </div>
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-(--ink) cursor-pointer shrink-0">
                        <input
                          type="checkbox"
                          checked={p.published}
                          onChange={(e) =>
                            onUpdatePublication(k, { published: e.target.checked })
                          }
                          className="accent-(--ink)"
                        />
                        Live
                      </label>
                    </div>

                    <input
                      type="url"
                      aria-label={`Slot ${slotNumber} ${platMeta.label} video URL`}
                      aria-invalid={!urlCheck.ok}
                      value={p.url}
                      onChange={(e) => onUpdatePublication(k, { url: e.target.value })}
                      placeholder={platMeta.placeholder}
                      className={cn(
                        "w-full rounded-[4px] border bg-(--bg) px-2.5 py-2 text-base sm:text-xs text-(--ink)",
                        !urlCheck.ok ? "border-destructive" : "border-(--rule)"
                      )}
                    />
                    {!urlCheck.ok && (
                      <p className="text-[11px] text-destructive m-0">{urlCheck.error}</p>
                    )}

                    <div className="flex items-center justify-between gap-2">
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-(--ink-2) cursor-pointer">
                        <input
                          type="checkbox"
                          checked={p.syncToVideos ?? true}
                          onChange={(e) =>
                            onUpdatePublication(k, { syncToVideos: e.target.checked })
                          }
                          className="accent-(--ink)"
                        />
                        Sync /videos
                      </label>
                      <input
                        type="date"
                        aria-label={`Slot ${slotNumber} ${platMeta.label} date`}
                        value={p.publishedAt ? p.publishedAt.slice(0, 10) : ""}
                        onChange={(e) =>
                          onUpdatePublication(k, {
                            publishedAt: e.target.value
                              ? `${e.target.value}T12:00:00.000Z`
                              : null,
                          })
                        }
                        className="rounded-[4px] border border-(--rule) bg-(--bg) px-2 py-1 font-mono text-base sm:text-[11px] text-(--ink)"
                      />
                    </div>

                    <input
                      type="text"
                      aria-label={`Slot ${slotNumber} ${platMeta.label} caption`}
                      value={p.caption}
                      onChange={(e) => onUpdatePublication(k, { caption: e.target.value })}
                      placeholder="Caption override (optional)"
                      className="w-full rounded-[4px] border border-(--rule) bg-(--bg) px-2.5 py-1.5 text-base sm:text-xs text-(--ink)"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* 03 / Carousels Across All Platforms */}
      <div className="space-y-3 pt-2 border-t border-(--rule-2)">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-(--ink-2)" aria-hidden="true" />
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
            03
          </span>
          <h3 className="text-base font-medium text-(--ink) m-0">
            Carousels Across Platforms
          </h3>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {CAROUSEL_PLATFORMS.map((plat) => {
            const k = pubKey(plat.id, 1, "carousel");
            const p = getPub(plat.id, 1, "carousel");
            const isEmbeddable = isVideoEmbedPlatform(plat.id);
            const urlCheck = p.url.trim()
              ? validatePlatformUrl(plat.id, p.url)
              : p.published
              ? { ok: false as const, error: `Enter a valid ${plat.label} URL.` }
              : { ok: true as const, normalizedUrl: "" };

            return (
              <div
                key={k}
                className="rounded-[4px] border border-(--rule-2) bg-(--bg) p-3.5 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-(--ink)">{plat.label}</span>
                      {p.siteVideoId && (
                        <Link
                          href="/speaking/progress#videos-manager"
                          className="font-mono text-[10px] text-(--good) no-underline hover:underline"
                        >
                          On /videos
                        </Link>
                      )}
                    </div>
                  </div>
                  <label className="inline-flex items-center gap-1.5 text-xs font-medium text-(--ink) cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={p.published}
                      onChange={(e) =>
                        onUpdatePublication(k, { published: e.target.checked })
                      }
                      className="accent-(--ink)"
                    />
                    Published
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-[1fr_132px] gap-2">
                  <input
                    type="url"
                    aria-label={`${plat.label} URL`}
                    aria-invalid={!urlCheck.ok}
                    value={p.url}
                    onChange={(e) => onUpdatePublication(k, { url: e.target.value })}
                    placeholder={plat.placeholder}
                    className={cn(
                      "w-full rounded-[4px] border bg-(--paper) px-2.5 py-2 text-base sm:text-xs text-(--ink)",
                      !urlCheck.ok ? "border-destructive" : "border-(--rule)"
                    )}
                  />
                  <input
                    type="date"
                    aria-label={`${plat.label} date`}
                    value={p.publishedAt ? p.publishedAt.slice(0, 10) : ""}
                    onChange={(e) =>
                      onUpdatePublication(k, {
                        publishedAt: e.target.value
                          ? `${e.target.value}T12:00:00.000Z`
                          : null,
                      })
                    }
                    className="w-full rounded-[4px] border border-(--rule) bg-(--paper) px-2 py-2 font-mono text-base sm:text-[11px] text-(--ink)"
                  />
                </div>
                {!urlCheck.ok && (
                  <p className="text-[11px] text-destructive m-0">{urlCheck.error}</p>
                )}

                {isEmbeddable && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] text-(--ink-2) cursor-pointer">
                      <input
                        type="checkbox"
                        checked={p.syncToVideos ?? true}
                        onChange={(e) =>
                          onUpdatePublication(k, { syncToVideos: e.target.checked })
                        }
                        className="accent-(--ink)"
                      />
                      Load onto /videos
                    </label>
                    <select
                      value={p.videoCategory ?? "Speaking Challenge"}
                      aria-label={`${plat.label} category`}
                      onChange={(e) =>
                        onUpdatePublication(k, { videoCategory: e.target.value })
                      }
                      className="rounded-[4px] border border-(--rule) bg-(--paper) px-2 py-1 text-base sm:text-xs text-(--ink)"
                    >
                      {VIDEO_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <input
                  type="text"
                  aria-label={`${plat.label} notes`}
                  value={p.notes}
                  onChange={(e) => onUpdatePublication(k, { notes: e.target.value })}
                  placeholder="Carousel link notes / slide count"
                  className="w-full rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 text-base sm:text-xs text-(--ink)"
                />
              </div>
            );
          })}
        </div>
      </div>

      {/* 04 / Daily Takes on X (Up to 50 Posts / Day) */}
      <div className="space-y-4 pt-2 border-t border-(--rule-2)">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-(--ink-2)" aria-hidden="true" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-(--ink-2)">
              04
            </span>
            <h3 className="text-base font-medium text-(--ink) m-0">
              Daily Takes on X · Up to {DAILY_X_TARGET} Posts / Day
            </h3>
          </div>
          <div className="font-mono text-sm text-(--ink) tabular-nums">
            {xCount} / {DAILY_X_TARGET}{" "}
            <span className="text-xs text-(--ink-2)">({xPercent}%)</span>
          </div>
        </div>

        <div className="h-1.5 w-full rounded-full bg-(--rule-2) overflow-hidden">
          <div
            className={cn(
              "h-full transition-all duration-300",
              xCount >= DAILY_X_TARGET ? "bg-(--good)" : "bg-(--ink)"
            )}
            style={{ width: `${xPercent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-[4px] border border-(--rule-2) bg-(--bg) p-3.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleStepXCount(-1)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-3 py-2 min-h-[38px] font-mono text-xs text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              -1
            </button>
            <button
              type="button"
              onClick={() => handleStepXCount(1)}
              className="rounded-[4px] bg-(--ink) text-(--bg) px-3.5 py-2 min-h-[38px] font-mono text-xs font-medium cursor-pointer hover:opacity-90"
            >
              +1 Take
            </button>
            <button
              type="button"
              onClick={() => handleStepXCount(5)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-3 py-2 min-h-[38px] font-mono text-xs text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              +5
            </button>
            <button
              type="button"
              onClick={() => handleStepXCount(10)}
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-3 py-2 min-h-[38px] font-mono text-xs text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              +10
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-(--ink-2)">
            Exact count:
            <input
              type="number"
              min={0}
              max={DAILY_X_TARGET}
              value={xCount}
              onChange={(e) =>
                onUpdateSession({
                  xTakesCount: Math.max(
                    0,
                    Math.min(DAILY_X_TARGET, Number(e.target.value) || 0)
                  ),
                })
              }
              className="w-20 rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-1.5 font-mono text-base sm:text-xs tabular-nums text-(--ink)"
            />
          </label>
        </div>

        {/* Log individual notable takes or X thread URLs */}
        <div className="rounded-[4px] border border-(--rule-2) bg-(--bg) p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-(--ink-2)">
              Log Notable X Take / URL (Optional · Auto-Increments Counter)
            </span>
            <button
              type="button"
              onClick={() => setTakeText(distilled.xOpener)}
              className="font-mono text-[11px] text-(--ink-2) hover:text-(--ink) underline cursor-pointer"
            >
              Prefill from PREM Point
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[1fr_240px_auto] gap-2">
            <input
              type="text"
              aria-label="X take summary"
              value={takeText}
              onChange={(e) => setTakeText(e.target.value)}
              placeholder="Core thought or post line..."
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-2 text-base sm:text-xs text-(--ink)"
            />
            <input
              type="url"
              aria-label="X post URL"
              value={takeUrl}
              onChange={(e) => setTakeUrl(e.target.value)}
              placeholder="https://x.com/michael/status/..."
              className="rounded-[4px] border border-(--rule) bg-(--paper) px-2.5 py-2 text-base sm:text-xs text-(--ink)"
            />
            <button
              type="button"
              onClick={handleAddXTake}
              className="inline-flex items-center justify-center gap-1 rounded-[4px] border border-(--rule) bg-(--paper) px-3 py-2 min-h-[38px] text-xs font-medium text-(--ink) cursor-pointer hover:border-(--ink)"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Log Take
            </button>
          </div>

          {(session.xTakes ?? []).length > 0 && (
            <ul className="divide-y divide-(--rule-2) border-t border-(--rule-2) pt-2 m-0 list-none p-0">
              {(session.xTakes ?? []).map((entry) => {
                const safeHref = safeMediaOrExternalUrl(entry.url ?? "");
                return (
                  <li
                    key={entry.id}
                    className="py-2 flex items-start justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-(--ink) m-0 leading-relaxed">{entry.text}</p>
                      {safeHref && (
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 font-mono text-[11px] text-(--ink-2) hover:text-(--ink) no-underline"
                        >
                          View on X
                          <ExternalLink className="h-3 w-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveXTake(entry.id)}
                      aria-label="Remove logged X take"
                      className="rounded-[4px] p-1.5 text-(--ink-2) hover:text-destructive cursor-pointer shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>

      {/* Footer Controls + Mark Day Complete */}
      <div className="pt-4 border-t border-(--rule-2) flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-5">
          <label className="inline-flex items-center gap-2 text-xs text-(--ink) cursor-pointer">
            <input
              type="checkbox"
              checked={session.practiceOnly}
              onChange={(e) => onUpdateSession({ practiceOnly: e.target.checked })}
              className="accent-(--ink)"
            />
            Practice-only
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-(--ink) cursor-pointer">
            <input
              type="checkbox"
              checked={session.isPublic}
              onChange={(e) => onUpdateSession({ isPublic: e.target.checked })}
              className="accent-(--ink)"
            />
            Archive public-ready
          </label>
          <label className="inline-flex items-center gap-2 text-xs text-(--ink-2)">
            Conversations:
            <input
              type="number"
              min={0}
              max={1000}
              value={session.audienceInteractionsCount || 0}
              onChange={(e) =>
                onUpdateSession({
                  audienceInteractionsCount: Number(e.target.value) || 0,
                })
              }
              className="w-20 rounded-[4px] border border-(--rule) bg-(--bg) px-2 py-1.5 font-mono text-base sm:text-xs tabular-nums text-(--ink)"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={() => void onToggleComplete()}
          disabled={savingSection === "complete"}
          className={cn(
            "w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-[6px] px-5 py-3 min-h-[48px] text-sm font-medium cursor-pointer transition-all",
            session.status === "completed"
              ? "border border-(--good) bg-(--good)/15 text-(--good)"
              : "bg-(--ink) text-(--bg) hover:opacity-90"
          )}
        >
          {savingSection === "complete" ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : session.status === "completed" ? (
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          ) : (
            <Check className="h-4 w-4" aria-hidden="true" />
          )}
          {session.status === "completed"
            ? `Day ${day.dayNumber} Completed`
            : `Mark Day ${day.dayNumber} Complete`}
        </button>
      </div>
    </section>
  );
}
