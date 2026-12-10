import { addDays, daysBetween, isoWeekDates } from "./dates";

/** Max freezes reachable via the 2-days-in-a-row rule. */
export const BASE_FREEZE_CAP = 2;
/** Consecutive active days required to fill one base freeze (while under BASE_FREEZE_CAP). */
export const TWO_DAY_FREEZE_STEP = 2;
/** Maximum total freezes reachable by adding +1 per Mon-Sun perfect week. */
export const MAX_FREEZES = 5;
/** Legacy export kept for clarity: a perfect week spans 7 Mon-Sun days. */
export const FREEZE_EARN_INTERVAL = 7;

const MAX_STORED_FROZEN_DATES = 120;

export interface StreakState {
  readonly current: number;
  readonly longest: number;
  readonly freezes: number;
  readonly lastCompletedDate: string | null;
  readonly totalCompletions: number;
  readonly frozenDates?: readonly string[];
}

export const EMPTY_STREAK: StreakState = {
  current: 0,
  longest: 0,
  freezes: 0,
  lastCompletedDate: null,
  totalCompletions: 0,
  frozenDates: [],
};

export interface StreakView {
  readonly current: number;
  readonly completedToday: boolean;
  /** Streak is alive but today's session is still needed to keep it. */
  readonly atRisk: boolean;
}

/** Pure read, never writes or consumes freezes. */
export function viewStreak(state: StreakState, today: string): StreakView {
  const last = state.lastCompletedDate;
  if (last === null) return { current: 0, completedToday: false, atRisk: false };

  const gap = Math.max(0, daysBetween(last, today));
  if (gap === 0) return { current: state.current, completedToday: true, atRisk: false };
  if (gap === 1) return { current: state.current, completedToday: false, atRisk: true };

  const missedDays = gap - 1;
  return missedDays <= state.freezes
    ? { current: state.current, completedToday: false, atRisk: true }
    : { current: 0, completedToday: false, atRisk: false };
}

export type FreezeEarnReason = "two_days" | "perfect_week" | "both" | null;

export interface CompletionResult {
  readonly state: StreakState;
  readonly alreadyCompleted: boolean;
  readonly freezesUsed: number;
  readonly freezeEarned: boolean;
  readonly earnedReason: FreezeEarnReason;
  readonly perfectWeekUnlocked: boolean;
}

function countConsecutiveDaysEndingAt(date: string, completedSet: ReadonlySet<string>): number {
  let count = 0;
  let cursor = date;
  while (completedSet.has(cursor)) {
    count += 1;
    cursor = addDays(cursor, -1);
  }
  return count;
}

/**
 * Updates streak and freeze counts upon completing a session on `today`.
 *
 * Rules:
 * 1. Completing 2 consecutive active days fills +1 freeze, and the next 2 active days
 *    fills +1 more, stopping at BASE_FREEZE_CAP (2) for the 2-day rule.
 * 2. Completing every day (Mon-Sun, 7/7) of the current calendar week earns +1 bonus
 *    freeze, capped at MAX_FREEZES (5) total.
 * 3. Missing a day spends 1 stored freeze automatically (recording the covered dates).
 */
export function applyCompletion(
  state: StreakState,
  today: string,
  completedDatesBeforeToday: readonly string[] = []
): CompletionResult {
  const last = state.lastCompletedDate;

  if (last !== null && daysBetween(last, today) <= 0) {
    return {
      state,
      alreadyCompleted: true,
      freezesUsed: 0,
      freezeEarned: false,
      earnedReason: null,
      perfectWeekUnlocked: false,
    };
  }

  let current = 1;
  let freezes = Math.max(0, Math.min(MAX_FREEZES, state.freezes));
  let freezesUsed = 0;
  const newlyFrozen: string[] = [];

  if (last !== null) {
    const missedDays = daysBetween(last, today) - 1;
    if (missedDays <= 0) {
      current = state.current + 1;
    } else if (missedDays <= freezes) {
      current = state.current + 1;
      freezes -= missedDays;
      freezesUsed = missedDays;
      for (let i = 1; i <= missedDays; i += 1) {
        newlyFrozen.push(addDays(last, i));
      }
    }
  }

  const completedBefore = new Set(completedDatesBeforeToday.filter((d) => daysBetween(d, today) > 0));
  if (last !== null && daysBetween(last, today) > 0) completedBefore.add(last);

  const yesterday = addDays(today, -1);
  const consecutiveBefore =
    completedDatesBeforeToday.length > 0
      ? countConsecutiveDaysEndingAt(yesterday, completedBefore)
      : last === yesterday
        ? state.current
        : 0;
  const consecutiveToday = consecutiveBefore + 1;

  let earnedTwoDay = false;
  if (consecutiveToday > 0 && consecutiveToday % TWO_DAY_FREEZE_STEP === 0 && freezes < BASE_FREEZE_CAP) {
    freezes += 1;
    earnedTwoDay = true;
  }

  // Mon–Sun Perfect Week check: all 7 calendar days of today's ISO week completed without needing a gap day.
  const weekDates = isoWeekDates(today);
  const perfectWeekUnlocked = weekDates.every((d) => d === today || completedBefore.has(d));
  let earnedPerfectWeek = false;
  if (perfectWeekUnlocked && freezes < MAX_FREEZES) {
    freezes += 1;
    earnedPerfectWeek = true;
  }

  const earnedReason: FreezeEarnReason =
    earnedTwoDay && earnedPerfectWeek
      ? "both"
      : earnedTwoDay
        ? "two_days"
        : earnedPerfectWeek
          ? "perfect_week"
          : null;

  const mergedFrozen = [...new Set([...(state.frozenDates ?? []), ...newlyFrozen])].sort().slice(-MAX_STORED_FROZEN_DATES);

  return {
    state: {
      current,
      longest: Math.max(state.longest, current),
      freezes,
      lastCompletedDate: today,
      totalCompletions: state.totalCompletions + 1,
      frozenDates: mergedFrozen,
    },
    alreadyCompleted: false,
    freezesUsed,
    freezeEarned: earnedTwoDay || earnedPerfectWeek,
    earnedReason,
    perfectWeekUnlocked,
  };
}

export type DayStatus = "done" | "frozen" | "today_pending" | "missed" | "upcoming";

export interface WeekDayStatus {
  readonly date: string;
  readonly shortLabel: string;
  readonly dayNumber: number;
  readonly status: DayStatus;
}

export interface WeekSummary {
  readonly days: readonly WeekDayStatus[];
  readonly doneCount: number;
  readonly frozenCount: number;
  readonly remainingCount: number;
  readonly upcomingCount: number;
  readonly perfectWeekPossible: boolean;
  readonly isPerfectWeek: boolean;
}

export interface FreezeProgressInfo {
  readonly freezes: number;
  readonly baseCap: number;
  readonly maxFreezes: number;
  readonly consecutiveActive: number;
  readonly daysToNextBaseFreeze: number;
}

export interface StreakCalendarData {
  readonly completedDates: readonly string[];
  readonly frozenDates: readonly string[];
  readonly thisWeek: WeekSummary;
  readonly freezeProgress: FreezeProgressInfo;
}

const SHORT_DAY_LABELS = ["M", "T", "W", "T", "F", "S", "S"] as const;

export function buildStreakCalendar(
  state: StreakState,
  completedDates: readonly string[],
  today: string
): StreakCalendarData {
  const completedSet = new Set(completedDates);
  if (state.lastCompletedDate) completedSet.add(state.lastCompletedDate);
  const frozenSet = new Set((state.frozenDates ?? []).filter((d) => !completedSet.has(d)));

  const week = isoWeekDates(today);
  const days: WeekDayStatus[] = week.map((date, idx) => {
    const dayNumber = Number(date.split("-")[2]);
    let status: DayStatus;
    if (completedSet.has(date)) status = "done";
    else if (frozenSet.has(date)) status = "frozen";
    else if (date === today) status = "today_pending";
    else if (daysBetween(date, today) > 0) status = "missed";
    else status = "upcoming";
    return { date, shortLabel: SHORT_DAY_LABELS[idx], dayNumber, status };
  });

  const doneCount = days.filter((d) => d.status === "done").length;
  const frozenCount = days.filter((d) => d.status === "frozen").length;
  const upcomingCount = days.filter((d) => d.status === "upcoming" || d.status === "today_pending").length;
  const remainingCount = 7 - doneCount;
  const hasGapInWeek = days.some((d) => d.status === "missed" || d.status === "frozen");
  const isPerfectWeek = doneCount === 7;
  const perfectWeekPossible = !hasGapInWeek;

  const anchor = completedSet.has(today) ? today : addDays(today, -1);
  const consecutiveActive = countConsecutiveDaysEndingAt(anchor, completedSet);
  const freezes = Math.max(0, Math.min(MAX_FREEZES, state.freezes));
  const daysToNextBaseFreeze =
    freezes >= BASE_FREEZE_CAP ? 0 : consecutiveActive % TWO_DAY_FREEZE_STEP === 1 ? 1 : 2;

  return {
    completedDates: [...completedSet].sort(),
    frozenDates: [...frozenSet].sort(),
    thisWeek: {
      days,
      doneCount,
      frozenCount,
      remainingCount,
      upcomingCount,
      perfectWeekPossible,
      isPerfectWeek,
    },
    freezeProgress: {
      freezes,
      baseCap: BASE_FREEZE_CAP,
      maxFreezes: MAX_FREEZES,
      consecutiveActive,
      daysToNextBaseFreeze,
    },
  };
}
