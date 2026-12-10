"use client";

const SOUND_KEY = "learn-streak-sound";

export function isStreakSoundEnabled(): boolean {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setStreakSoundEnabled(enabled: boolean): void {
  try {
    window.localStorage.setItem(SOUND_KEY, enabled ? "on" : "off");
  } catch {}
}

function createContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { readonly webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  try {
    return new Ctor();
  } catch {
    return null;
  }
}

function scheduleTone(
  ctx: AudioContext,
  freq: number,
  startOffsetSec: number,
  durationSec: number,
  gainPeak: number,
  type: OscillatorType = "triangle"
): void {
  const start = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

/** Playful marimba/bell chime when tapping the streak flame or interactive calendar cells. */
export function playTapPop(): void {
  if (!isStreakSoundEnabled()) return;
  const ctx = createContext();
  if (!ctx) return;
  void ctx.resume().catch(() => undefined);
  scheduleTone(ctx, 587.33, 0, 0.12, 0.09, "sine");
  scheduleTone(ctx, 880, 0.04, 0.14, 0.07, "triangle");
  window.setTimeout(() => void ctx.close().catch(() => undefined), 350);
}

/**
 * Rising streak fanfare:
 * - Warm ascending notes for today's streak count increment
 * - High crystalline icy shimmer when a streak freeze slot fills
 * - Full major chord sparkle when a Mon-Sun Perfect Week is completed
 */
export function playStreakCelebrationSound(options: {
  readonly freezeEarned: boolean;
  readonly perfectWeekUnlocked: boolean;
}): void {
  if (!isStreakSoundEnabled()) return;
  const ctx = createContext();
  if (!ctx) return;
  void ctx.resume().catch(() => undefined);

  // Rising warm streak chime (G4 -> B4 -> D5 -> G5)
  scheduleTone(ctx, 392.0, 0.04, 0.18, 0.11, "triangle");
  scheduleTone(ctx, 493.88, 0.14, 0.18, 0.12, "triangle");
  scheduleTone(ctx, 587.33, 0.24, 0.22, 0.13, "triangle");
  scheduleTone(ctx, 783.99, 0.36, 0.35, 0.15, "sine");

  if (options.freezeEarned) {
    // Crisp icy snowflake sparkle
    scheduleTone(ctx, 1046.5, 0.52, 0.24, 0.1, "sine");
    scheduleTone(ctx, 1318.51, 0.62, 0.36, 0.11, "sine");
  }

  if (options.perfectWeekUnlocked) {
    // Bold celebratory week chord fanfare
    scheduleTone(ctx, 523.25, 0.72, 0.3, 0.1, "triangle");
    scheduleTone(ctx, 659.25, 0.78, 0.32, 0.1, "triangle");
    scheduleTone(ctx, 783.99, 0.84, 0.34, 0.11, "triangle");
    scheduleTone(ctx, 1046.5, 0.9, 0.48, 0.13, "sine");
    scheduleTone(ctx, 1567.98, 0.98, 0.5, 0.09, "sine");
  }

  window.setTimeout(() => void ctx.close().catch(() => undefined), 1800);
}
