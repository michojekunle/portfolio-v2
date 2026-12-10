"use client";

import { useEffect, useMemo, useRef, useState, type ReactElement } from "react";
import { Check, ChevronLeft, ChevronRight, Flame, ShieldCheck, Snowflake, Sparkles, X } from "lucide-react";
import { isoWeekDates, monthCalendarCells } from "../domain/dates";
import { BASE_FREEZE_CAP, MAX_FREEZES, type StreakCalendarData } from "../domain/streak";
import type { StreakDto } from "../server/service";
import { useLang } from "./lang-context";
import { ActionButton } from "./primitives";
import { playTapPop } from "./streak-sound";

interface Props {
  readonly today: string;
  readonly streak: StreakDto;
  readonly calendar: StreakCalendarData;
  readonly onClose: () => void;
}

const WEEKDAY_HEADERS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/**
 * Interactive Streak Calendar + Freeze Vault guide showing:
 * - Month-by-month completed days, frozen days, and Perfect Week highlights
 * - This week's Mon-Sun progress & days remaining for a Perfect Week
 * - Exact rules for earning Freezes (2-day cadence up to 2, +1 per Perfect Week up to 5)
 */
export function StreakCalendarModal({ today, streak, calendar, onClose }: Props): ReactElement {
  const { pack } = useLang();
  const [todayYear, todayMonth] = today.split("-").map(Number);
  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonth0, setViewMonth0] = useState(todayMonth - 1);
  const [selectedDate, setSelectedDate] = useState<string>(today);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialogRef.current?.querySelector<HTMLElement>("button")?.focus();
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      previous?.focus();
    };
  }, [onClose]);

  const completedSet = useMemo(() => new Set(calendar.completedDates), [calendar.completedDates]);
  const frozenSet = useMemo(() => new Set(calendar.frozenDates), [calendar.frozenDates]);
  const cells = useMemo(() => monthCalendarCells(viewYear, viewMonth0), [viewYear, viewMonth0]);

  const monthLabel = useMemo(
    () =>
      new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" }).format(
        new Date(Date.UTC(viewYear, viewMonth0, 1))
      ),
    [viewYear, viewMonth0]
  );

  const shiftMonth = (delta: number): void => {
    const next = new Date(Date.UTC(viewYear, viewMonth0 + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonth0(next.getUTCMonth());
    playTapPop();
  };

  const perfectWeekStarts = useMemo(() => {
    const starts = new Set<string>();
    for (const date of calendar.completedDates) {
      const week = isoWeekDates(date);
      if (week.every((d) => completedSet.has(d))) starts.add(week[0]);
    }
    return starts;
  }, [calendar.completedDates, completedSet]);

  const selectedStatus = useMemo(() => {
    if (completedSet.has(selectedDate)) return "Completed ✓ — kept your streak moving forward.";
    if (frozenSet.has(selectedDate)) return "Protected by a Streak Freeze ❄️ — kept your streak alive.";
    if (selectedDate === today) return "Today's page is waiting — finish it to stamp today!";
    if (selectedDate > today) return "Upcoming day in the calendar.";
    return "No page completed on this day.";
  }, [completedSet, frozenSet, selectedDate, today]);

  const { thisWeek, freezeProgress } = calendar;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/55 p-3 sm:p-6"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Streak calendar and freeze vault"
        className="max-h-[94dvh] w-full max-w-xl overflow-y-auto rounded-2xl border border-(--fr-rule) bg-(--fr-paper) px-5 py-6 text-(--fr-ink) shadow-2xl sm:px-7"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-(--fr-rule) pb-3">
          <div>
            <p className="fr-ui text-[11px] font-bold uppercase tracking-[0.16em] text-(--fr-soft)">
              {pack.appName}
            </p>
            <h2 className="fr-print text-2xl font-bold text-(--fr-ink)">Streak Calendar & Freezes</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close calendar"
            className="grid size-10 place-items-center rounded-full border border-(--fr-rule) text-(--fr-soft) hover:border-(--fr-ink) hover:text-(--fr-ink)"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>

        {/* Metrics Strip */}
        <div className="mt-4 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-(--fr-rule) p-3">
            <p className="fr-ui flex items-center justify-center gap-1 text-xs font-bold uppercase text-(--fr-soft)">
              <Flame className="size-3.5 text-(--fr-mark)" aria-hidden="true" /> Streak
            </p>
            <p className="fr-print mt-1 text-3xl font-bold text-(--fr-ink)">{streak.current}</p>
          </div>
          <div className="rounded-xl border border-(--fr-rule) p-3">
            <p className="fr-ui text-xs font-bold uppercase text-(--fr-soft)">Best Run</p>
            <p className="fr-print mt-1 text-3xl font-bold text-(--fr-ink)">{streak.longest}</p>
          </div>
          <div className="rounded-xl border border-(--fr-rule) p-3">
            <p className="fr-ui flex items-center justify-center gap-1 text-xs font-bold uppercase text-(--fr-soft)">
              <Snowflake className="size-3.5 text-(--fr-key)" aria-hidden="true" /> Freezes
            </p>
            <p className="fr-print mt-1 text-3xl font-bold text-(--fr-key)">
              {freezeProgress.freezes}
              <span className="text-base text-(--fr-soft)">/{MAX_FREEZES}</span>
            </p>
          </div>
        </div>

        {/* This Week Motivation */}
        <div className="mt-4 rounded-xl border border-(--fr-rule) bg-[color-mix(in_srgb,var(--fr-mark)_5%,var(--fr-paper))] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="fr-ui text-xs font-bold uppercase tracking-wider text-(--fr-ink)">
              This Week · Perfect Week Goal
            </span>
            <span className="fr-ui text-xs font-bold text-(--fr-mark)">
              {thisWeek.isPerfectWeek
                ? "7/7 Complete ★"
                : thisWeek.perfectWeekPossible
                  ? `${thisWeek.doneCount} done · ${thisWeek.remainingCount} left`
                  : `${thisWeek.doneCount}/7 done · ${thisWeek.upcomingCount} left`}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1.5">
            {thisWeek.days.map((d) => {
              const done = d.status === "done";
              const frozen = d.status === "frozen";
              return (
                <div
                  key={d.date}
                  className={`flex flex-col items-center rounded-lg border py-1.5 ${
                    done
                      ? "border-(--fr-mark) bg-(--fr-mark) text-white"
                      : frozen
                        ? "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_14%,transparent)] text-(--fr-key)"
                        : "border-(--fr-rule) text-(--fr-soft)"
                  }`}
                >
                  <span className="fr-ui text-[10px] font-bold">{d.shortLabel}</span>
                  {done ? (
                    <Check className="mt-1 size-3.5" strokeWidth={3} aria-hidden="true" />
                  ) : frozen ? (
                    <Snowflake className="mt-1 size-3.5" aria-hidden="true" />
                  ) : (
                    <span className="fr-ui mt-0.5 text-[11px]">{d.dayNumber}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Monthly Calendar Grid */}
        <div className="mt-5">
          <div className="flex items-center justify-between">
            <h3 className="fr-print text-lg font-bold text-(--fr-ink)">{monthLabel}</h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => shiftMonth(-1)}
                aria-label="Previous month"
                className="grid size-9 place-items-center rounded-lg border border-(--fr-rule) text-(--fr-soft) hover:text-(--fr-ink)"
              >
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => shiftMonth(1)}
                aria-label="Next month"
                className="grid size-9 place-items-center rounded-lg border border-(--fr-rule) text-(--fr-soft) hover:text-(--fr-ink)"
              >
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-7 gap-1 text-center">
            {WEEKDAY_HEADERS.map((w) => (
              <span key={w} className="fr-ui pb-1 text-[11px] font-bold uppercase text-(--fr-soft)">
                {w}
              </span>
            ))}
            {cells.map((cell) => {
              const done = completedSet.has(cell.date);
              const frozen = !done && frozenSet.has(cell.date);
              const isToday = cell.date === today;
              const isSelected = cell.date === selectedDate;
              const weekMon = isoWeekDates(cell.date)[0];
              const inPerfectWeek = perfectWeekStarts.has(weekMon);

              return (
                <button
                  key={cell.date}
                  type="button"
                  onClick={() => {
                    setSelectedDate(cell.date);
                    playTapPop();
                  }}
                  aria-label={`${cell.date}${done ? ", completed" : frozen ? ", streak freeze used" : ""}`}
                  className={`relative flex h-10 flex-col items-center justify-center rounded-lg border text-xs font-semibold transition-all ${
                    done
                      ? inPerfectWeek
                        ? "border-(--fr-mark) bg-(--fr-mark) text-white"
                        : "border-(--fr-ink) bg-(--fr-ink) text-(--fr-paper)"
                      : frozen
                        ? "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_15%,transparent)] text-(--fr-key)"
                        : isToday
                          ? "border-2 border-(--fr-mark) text-(--fr-ink)"
                          : "border-transparent text-(--fr-ink)"
                  } ${!cell.inMonth ? "opacity-35" : ""} ${isSelected ? "ring-2 ring-(--fr-key) ring-offset-1" : ""}`}
                >
                  <span className="fr-ui leading-none">{cell.day}</span>
                  {frozen ? <Snowflake className="mt-0.5 size-2.5" aria-hidden="true" /> : null}
                </button>
              );
            })}
          </div>

          <p className="fr-ui mt-3 text-xs leading-5 text-(--fr-soft)">
            <strong className="text-(--fr-ink)">{selectedDate}:</strong> {selectedStatus}
          </p>

          <div className="fr-ui mt-2 flex flex-wrap items-center gap-4 text-[11px] text-(--fr-soft)">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-(--fr-ink)" /> Completed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-sm bg-(--fr-mark)" /> Perfect Week (Mon–Sun)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Snowflake className="size-3 text-(--fr-key)" aria-hidden="true" /> Freeze Saved Day
            </span>
          </div>
        </div>

        {/* How Streak Freezes Work */}
        <section aria-label="How streak freezes work" className="mt-5 rounded-xl border border-(--fr-rule) p-4">
          <h3 className="fr-ui flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-(--fr-ink)">
            <ShieldCheck className="size-4 text-(--fr-key)" aria-hidden="true" />
            How to earn Streak Freezes (up to {MAX_FREEZES})
          </h3>

          <div className="mt-3 grid grid-cols-5 gap-1.5">
            {Array.from({ length: MAX_FREEZES }, (_, i) => {
              const filled = i < freezeProgress.freezes;
              const isBonus = i >= BASE_FREEZE_CAP;
              return (
                <div
                  key={i}
                  className={`flex flex-col items-center rounded-lg border py-2 text-center ${
                    filled
                      ? isBonus
                        ? "border-(--fr-mark) bg-[color-mix(in_srgb,var(--fr-mark)_12%,transparent)] text-(--fr-mark)"
                        : "border-(--fr-key) bg-[color-mix(in_srgb,var(--fr-key)_12%,transparent)] text-(--fr-key)"
                      : "border-dashed border-(--fr-rule) text-(--fr-soft)/50"
                  }`}
                >
                  <Snowflake className="size-4" aria-hidden="true" />
                  <span className="fr-ui mt-1 text-[10px] font-bold">
                    {isBonus ? "Week ★" : "2-Day"}
                  </span>
                </div>
              );
            })}
          </div>

          <ul className="fr-ui mt-3 space-y-2 text-xs leading-5 text-(--fr-soft)">
            <li>
              <strong className="text-(--fr-ink)">2 Days in a Row (Slots 1–2):</strong> Complete 2 consecutive days to fill your first freeze, then 2 more days in a row for your second. The 2-day rule stops at <strong>2 freezes</strong> (and refills if you ever spend one).
            </li>
            <li className="flex items-start gap-1.5">
              <Sparkles className="mt-0.5 size-3.5 shrink-0 text-(--fr-mark)" aria-hidden="true" />
              <span>
                <strong className="text-(--fr-ink)">Perfect Week Bonus (Slots 3–5):</strong> Complete all 7 days Mon–Sun with zero misses to fill <strong>+1 extra freeze</strong> every perfect week, capped at <strong>5 total</strong>.
              </span>
            </li>
            <li>
              <strong className="text-(--fr-ink)">Automatic Shield:</strong> Missing a day automatically spends 1 freeze so your streak stays safe.
            </li>
          </ul>
        </section>

        <div className="mt-5">
          <ActionButton compact onClick={onClose} className="w-full" meta="✓">
            Done
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
