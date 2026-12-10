import { localDateString } from "./dates";

/** Times offered in settings (on the hour in the learner's local timezone). */
export const REMINDER_TIMES = ["07:00", "08:00", "12:00", "18:00", "20:00", "21:00", "22:00"] as const;
export type ReminderTime = (typeof REMINDER_TIMES)[number];

export interface ReminderState {
  /** "HH:MM" in the learner's own time zone. */
  readonly time: string;
  readonly timezone: string;
  /** Local date (YYYY-MM-DD) the last reminder went out, so a learner gets at most one a day. */
  readonly lastSentOn: string | null;
  /** Local date the learner last finished a page in this language. */
  readonly lastCompletedOn: string | null;
  /** Local date a group-streak nudge went out; it counts as today's notification. */
  readonly lastNudgeOn?: string | null;
}

export function localHour(timezone: string, now: Date): number {
  const hour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", hourCycle: "h23", timeZone: timezone }).format(now);
  return Number(hour);
}

/** How many hours past `wantedHour` a delayed/skipped hourly run may still deliver that day's reminder. */
export const REMINDER_CATCHUP_HOURS = 3;

/**
 * Send now? Yes when the learner's local hour is within `[wantedHour, wantedHour + REMINDER_CATCHUP_HOURS]`,
 * today's page isn't done yet, and nothing was sent today. A catch-up window prevents GitHub Actions
 * top-of-hour jitter or a single skipped cron run from dropping the reminder all day.
 */
export function isReminderDue(state: ReminderState, now: Date): boolean {
  const [hourText] = state.time.split(":");
  const wantedHour = Number(hourText);
  if (!Number.isInteger(wantedHour) || wantedHour < 0 || wantedHour > 23) return false;

  const today = localDateString(state.timezone, now);
  if (state.lastSentOn === today) return false;
  if (state.lastNudgeOn === today) return false;
  if (state.lastCompletedOn === today) return false;
  const hour = localHour(state.timezone, now);
  return hour >= wantedHour && hour <= Math.min(23, wantedHour + REMINDER_CATCHUP_HOURS);
}
