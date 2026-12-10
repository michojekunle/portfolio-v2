"use client";

import { useEffect, useRef, useState, type ReactElement } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { CalendarDays, Check, Flame, ShieldCheck, Snowflake, Sparkles, Volume2, VolumeX, X } from "lucide-react";
import {
  BASE_FREEZE_CAP,
  MAX_FREEZES,
  type FreezeEarnReason,
  type StreakCalendarData,
} from "../domain/streak";
import { useLang } from "./lang-context";
import { ActionButton, OutlineButton } from "./primitives";
import {
  isStreakSoundEnabled,
  playStreakCelebrationSound,
  playTapPop,
  setStreakSoundEnabled,
} from "./streak-sound";

interface Props {
  readonly previousCurrent: number;
  readonly current: number;
  readonly longest: number;
  readonly previousFreezes: number;
  readonly freezes: number;
  readonly freezeEarned: boolean;
  readonly earnedReason: FreezeEarnReason;
  readonly freezesUsed: number;
  readonly perfectWeekUnlocked: boolean;
  readonly calendar: StreakCalendarData;
  readonly today?: string;
  readonly onContinue: () => void;
  readonly onOpenCalendar: () => void;
}

/**
 * Full-screen playful, bold interactive celebration right after finishing today's page:
 * animates streak counter growth with sound, stamps Mon-Sun progress toward a Perfect Week,
 * and shows live Freeze Vault fills (2-day streak rule up to 2, Perfect Week bonus up to 5).
 */
export function StreakCelebration({
  previousCurrent,
  current,
  longest,
  previousFreezes,
  freezes,
  freezeEarned,
  earnedReason,
  freezesUsed,
  perfectWeekUnlocked,
  calendar,
  today,
  onContinue,
  onOpenCalendar,
}: Props): ReactElement {
  const { pack } = useLang();
  const reduceMotion = useReducedMotion();
  const [displayCount, setDisplayCount] = useState(reduceMotion ? current : previousCurrent);
  const [pulseCount, setPulseCount] = useState(0);
  const [soundOn, setSoundOn] = useState(() => isStreakSoundEnabled());
  const dialogRef = useRef<HTMLDivElement>(null);
  const replayTimerRef = useRef<number | null>(null);
  const { thisWeek, freezeProgress } = calendar;
  const todayDate =
    today ??
    [...thisWeek.days].reverse().find((d) => d.status === "done" || d.status === "today_pending")
      ?.date;

  useEffect(() => {
    playStreakCelebrationSound({ freezeEarned, perfectWeekUnlocked });
  }, [freezeEarned, perfectWeekUnlocked]);

  useEffect(() => {
    if (reduceMotion) {
      setDisplayCount(current);
      return;
    }
    const timer = window.setTimeout(() => {
      setDisplayCount(current);
    }, 260);
    return () => window.clearTimeout(timer);
  }, [current, reduceMotion]);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onContinue();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
      previous?.focus();
    };
  }, [onContinue]);

  const toggleSound = (): void => {
    const next = !soundOn;
    setSoundOn(next);
    setStreakSoundEnabled(next);
    if (next) playTapPop();
  };

  const triggerPlayfulFlame = (): void => {
    setPulseCount((c) => c + 1);
    playTapPop();
  };

  const replayCelebration = (): void => {
    setPulseCount((c) => c + 1);
    setDisplayCount(previousCurrent);
    if (replayTimerRef.current !== null) window.clearTimeout(replayTimerRef.current);
    replayTimerRef.current = window.setTimeout(() => {
      replayTimerRef.current = null;
      setDisplayCount(current);
    }, 140);
    playStreakCelebrationSound({ freezeEarned, perfectWeekUnlocked });
  };

  const headline = perfectWeekUnlocked
    ? "PERFECT WEEK!"
    : previousCurrent === 0
      ? "Streak ignited!"
      : `${current} day${current === 1 ? "" : "s"} strong!`;

  const weekMotivation = thisWeek.isPerfectWeek
    ? "7 of 7 days done this week — bonus freeze unlocked!"
    : thisWeek.perfectWeekPossible
      ? `${thisWeek.doneCount} day${thisWeek.doneCount === 1 ? "" : "s"} done · ${thisWeek.remainingCount} day${thisWeek.remainingCount === 1 ? "" : "s"} remaining for a perfect week`
      : `${thisWeek.doneCount} of 7 done this week · ${thisWeek.upcomingCount} day${thisWeek.upcomingCount === 1 ? "" : "s"} left (next Mon–Sun Perfect Week starts Monday)`;

  const freezeExplain = (() => {
    if (earnedReason === "both") {
      return "Double fill! You hit 2 days in a row AND completed a Perfect Week (+2 freezes).";
    }
    if (earnedReason === "perfect_week") {
      return `Perfect Week bonus! All 7 Mon–Sun days earned +1 freeze (${freezes}/${MAX_FREEZES}).`;
    }
    if (earnedReason === "two_days") {
      return freezes >= BASE_FREEZE_CAP
        ? "2 consecutive days completed — Freeze #2 filled! (2-day base cap reached; finish a Perfect Week for up to 5.)"
        : "2 consecutive days completed — Freeze #1 filled! Do 2 more days in a row for Freeze #2.";
    }
    if (freezesUsed > 0) {
      const covered = `A freeze covered ${freezesUsed} missed day${freezesUsed === 1 ? "" : "s"} so your streak survived.`;
      return freezeProgress.daysToNextBaseFreeze === 1
        ? `${covered} Complete tomorrow to refill +1 freeze.`
        : covered;
    }
    if (freezes < BASE_FREEZE_CAP) {
      return `${freezeProgress.daysToNextBaseFreeze} day${freezeProgress.daysToNextBaseFreeze === 1 ? "" : "s"} in a row to fill your next base freeze (max 2 from 2-day runs).`;
    }
    if (freezes < MAX_FREEZES) {
      return `Base freezes full (2/2) · Every Perfect Week (Mon–Sun 7/7) fills +1 bonus freeze up to ${MAX_FREEZES}!`;
    }
    return `Vault maxed at ${MAX_FREEZES}/${MAX_FREEZES} freezes — unstoppable!`;
  })();

  return (
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label="Streak celebration"
      className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-(--fr-paper) text-(--fr-ink)"
    >
      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-between px-5 pb-[max(24px,env(safe-area-inset-bottom))] pt-[max(20px,env(safe-area-inset-top))] sm:px-8 sm:py-8">
        {/* Top Controls */}
        <div className="flex items-center justify-between gap-3">
          <span className="fr-ui text-xs font-bold uppercase tracking-[0.16em] text-(--fr-soft)">
            {pack.appName}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={replayCelebration}
              className="fr-ui inline-flex min-h-10 items-center gap-1.5 rounded-full border border-(--fr-rule) px-3 text-xs font-semibold text-(--fr-soft) transition-colors hover:border-(--fr-ink) hover:text-(--fr-ink)"
            >
              <Sparkles className="size-3.5 text-(--fr-mark)" aria-hidden="true" /> Replay
            </button>
            <button
              type="button"
              onClick={toggleSound}
              aria-label={soundOn ? "Mute celebration sounds" : "Enable celebration sounds"}
              className="grid size-10 place-items-center rounded-full border border-(--fr-rule) text-(--fr-soft) transition-colors hover:border-(--fr-ink) hover:text-(--fr-ink)"
            >
              {soundOn ? <Volume2 className="size-4" aria-hidden="true" /> : <VolumeX className="size-4" aria-hidden="true" />}
            </button>
            <button
              type="button"
              onClick={onContinue}
              aria-label="Close celebration"
              className="grid size-10 place-items-center rounded-full border border-(--fr-rule) text-(--fr-soft) transition-colors hover:border-(--fr-ink) hover:text-(--fr-ink)"
            >
              <X className="size-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Center Hero: Playful Flame + Bold Counter */}
        <div className="my-6 flex flex-col items-center text-center">
          <motion.button
            key={pulseCount}
            type="button"
            onClick={triggerPlayfulFlame}
            aria-label="Tap flame for celebratory spark"
            initial={reduceMotion ? false : { scale: 0.7, rotate: -10 }}
            animate={reduceMotion ? {} : { scale: [0.7, 1.18, 0.95, 1.05, 1], rotate: [-10, 8, -4, 2, 0] }}
            transition={{ duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            whileTap={reduceMotion ? undefined : { scale: 1.24, rotate: 12 }}
            className="relative grid size-28 cursor-pointer place-items-center rounded-full border-2 border-(--fr-mark) bg-[color-mix(in_srgb,var(--fr-mark)_12%,transparent)] shadow-lg"
          >
            <Flame className="size-14 text-(--fr-mark)" strokeWidth={2.2} aria-hidden="true" />
            {perfectWeekUnlocked ? (
              <span className="fr-ui absolute -bottom-2 rounded-full bg-(--fr-mark) px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
                7/7 Week
              </span>
            ) : null}
          </motion.button>

          <motion.p
            key={displayCount}
            initial={reduceMotion ? false : { scale: 0.72, y: 12, opacity: 0.5 }}
            animate={reduceMotion ? {} : { scale: [0.72, 1.12, 1], y: 0, opacity: 1 }}
            transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            className="fr-print mt-5 text-[84px] font-bold leading-none tracking-[-0.04em] text-(--fr-ink) sm:text-[104px]"
          >
            {displayCount}
          </motion.p>
          <h1 className="fr-print mt-2 text-3xl font-bold tracking-tight text-(--fr-ink) sm:text-4xl">
            {headline}
          </h1>
          <p className="fr-ui mt-1 text-sm text-(--fr-soft)">
            Tap the flame · Best streak: <strong className="text-(--fr-ink)">{longest} day{longest === 1 ? "" : "s"}</strong>
          </p>
        </div>

        {/* Bold Weekly Strip: Specifically This Week (Mon-Sun) */}
        <section
          aria-label="This week's streak progress"
          className="rounded-2xl border-2 border-(--fr-rule) bg-[color-mix(in_srgb,var(--fr-key)_4%,var(--fr-paper))] p-5"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="fr-ui text-xs font-bold uppercase tracking-[0.14em] text-(--fr-soft)">
              This Week · Perfect Week Goal
            </p>
            <p className="fr-ui text-xs font-bold text-(--fr-mark)">
              {thisWeek.doneCount} / 7 completed
            </p>
          </div>

          <div className="mt-4 grid grid-cols-7 gap-2">
            {thisWeek.days.map((day, i) => {
              const isDone = day.status === "done";
              const isFrozen = day.status === "frozen";
              const isToday = day.date === todayDate && isDone;
              return (
                <motion.button
                  key={day.date}
                  type="button"
                  onClick={() => playTapPop()}
                  initial={reduceMotion ? false : { scale: 0.85, opacity: 0 }}
                  animate={reduceMotion ? {} : { scale: 1, opacity: 1 }}
                  transition={{ delay: i * 0.045, duration: 0.28 }}
                  className={`flex flex-col items-center justify-center rounded-xl border-2 py-3 transition-transform active:scale-95 ${
                    isDone
                      ? "border-(--fr-mark) bg-(--fr-mark) text-white shadow-sm"
                      : isFrozen
                        ? "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_14%,transparent)] text-(--fr-key)"
                        : day.status === "missed"
                          ? "border-dashed border-(--fr-rule) text-(--fr-soft)/70"
                          : "border-(--fr-rule) text-(--fr-soft)"
                  }`}
                >
                  <span className="fr-ui text-[11px] font-bold uppercase">{day.shortLabel}</span>
                  <span className="mt-1.5 grid size-7 place-items-center">
                    {isDone ? (
                      <Check className="size-5" strokeWidth={3} aria-hidden="true" />
                    ) : isFrozen ? (
                      <Snowflake className="size-4" aria-hidden="true" />
                    ) : (
                      <span className="fr-ui text-xs font-semibold">{day.dayNumber}</span>
                    )}
                  </span>
                  {isToday ? <span className="sr-only">(today)</span> : null}
                </motion.button>
              );
            })}
          </div>

          <p className="fr-print mt-4 text-center text-lg font-semibold leading-6 text-(--fr-ink) sm:text-xl">
            {weekMotivation}
          </p>
        </section>

        {/* Interactive 5-Slot Freeze Vault */}
        <section aria-label="Streak freeze vault" className="mt-4 rounded-2xl border border-(--fr-rule) p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="fr-ui flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-(--fr-ink)">
              <ShieldCheck className="size-4 text-(--fr-key)" aria-hidden="true" />
              Streak Freezes · {freezes} / {MAX_FREEZES}
            </p>
            <span className="fr-ui text-xs text-(--fr-soft)">
              2 from 2-day streaks · +3 from Perfect Weeks
            </span>
          </div>

          <div className="mt-3 grid grid-cols-5 gap-2">
            {Array.from({ length: MAX_FREEZES }, (_, idx) => {
              const filled = idx < freezes;
              const justFilled = freezeEarned && idx >= previousFreezes && idx < freezes;
              const isBonusSlot = idx >= BASE_FREEZE_CAP;
              return (
                <motion.button
                  key={idx}
                  type="button"
                  onClick={() => playTapPop()}
                  initial={justFilled && !reduceMotion ? { scale: 0.6, rotate: -18 } : false}
                  animate={justFilled && !reduceMotion ? { scale: [0.6, 1.22, 1], rotate: [-18, 10, 0] } : {}}
                  transition={{ duration: 0.55 }}
                  className={`flex flex-col items-center justify-center rounded-xl border py-2.5 text-center transition-colors ${
                    filled
                      ? isBonusSlot
                        ? "border-(--fr-mark) bg-[color-mix(in_srgb,var(--fr-mark)_15%,transparent)] text-(--fr-mark)"
                        : "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_14%,transparent)] text-(--fr-key)"
                      : "border-dashed border-(--fr-rule) text-(--fr-soft)/50"
                  }`}
                >
                  <Snowflake className="size-5" aria-hidden="true" />
                  <span className="fr-ui mt-1 text-[10px] font-bold uppercase">
                    {justFilled ? "+1 New!" : isBonusSlot ? "Week ★" : `2-Day`}
                  </span>
                </motion.button>
              );
            })}
          </div>

          <p className="fr-ui mt-3 text-sm leading-6 text-(--fr-soft)">{freezeExplain}</p>
        </section>

        {/* Bold Footer Actions */}
        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <OutlineButton onClick={onOpenCalendar} className="sm:flex-1 justify-center">
            <CalendarDays className="size-4" aria-hidden="true" /> Streak Calendar & Rules
          </OutlineButton>
          <ActionButton onClick={onContinue} className="sm:flex-1" meta="→">
            Continue
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
