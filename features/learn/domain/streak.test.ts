import { describe, expect, it } from "vitest";
import {
  BASE_FREEZE_CAP,
  EMPTY_STREAK,
  MAX_FREEZES,
  applyCompletion,
  buildStreakCalendar,
  viewStreak,
  type StreakState,
} from "./streak";

const streak = (overrides: Partial<StreakState> = {}): StreakState => ({
  current: 5,
  longest: 5,
  freezes: 2,
  lastCompletedDate: "2026-11-19",
  totalCompletions: 5,
  frozenDates: [],
  ...overrides,
});

describe("applyCompletion", () => {
  it("starts a brand-new streak at 1 with 0 freezes", () => {
    const result = applyCompletion(EMPTY_STREAK, "2026-11-20");
    expect(result.state.current).toBe(1);
    expect(result.state.freezes).toBe(0);
    expect(result.state.totalCompletions).toBe(1);
    expect(result.freezeEarned).toBe(false);
  });

  it("fills 1 freeze after 2 consecutive days, 1 more after next 2 days, and stops at 2", () => {
    const d1 = applyCompletion(EMPTY_STREAK, "2026-11-30", []); // Mon
    expect(d1.state.freezes).toBe(0);

    const d2 = applyCompletion(d1.state, "2026-12-01", ["2026-11-30"]); // Tue (+1 freeze -> 1)
    expect(d2.freezeEarned).toBe(true);
    expect(d2.earnedReason).toBe("two_days");
    expect(d2.state.freezes).toBe(1);

    const d3 = applyCompletion(d2.state, "2026-12-02", ["2026-11-30", "2026-12-01"]); // Wed
    expect(d3.state.freezes).toBe(1);

    const d4 = applyCompletion(d3.state, "2026-12-03", ["2026-11-30", "2026-12-01", "2026-12-02"]); // Thu (+1 freeze -> 2)
    expect(d4.freezeEarned).toBe(true);
    expect(d4.earnedReason).toBe("two_days");
    expect(d4.state.freezes).toBe(BASE_FREEZE_CAP);

    const d5 = applyCompletion(d4.state, "2026-12-04", ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]);
    const d6 = applyCompletion(d5.state, "2026-12-05", [
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
    ]); // Sat: even 2-day count stays at 2!
    expect(d6.state.freezes).toBe(BASE_FREEZE_CAP);
    expect(d6.freezeEarned).toBe(false);

    // Sun completes the Mon-Sun Perfect Week -> earns +1 bonus freeze up to 3!
    const d7 = applyCompletion(d6.state, "2026-12-06", [
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(d7.perfectWeekUnlocked).toBe(true);
    expect(d7.freezeEarned).toBe(true);
    expect(d7.earnedReason).toBe("perfect_week");
    expect(d7.state.freezes).toBe(3);
  });

  it("caps perfect week bonus freezes at 5", () => {
    const monToSat = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12"];
    const w4 = applyCompletion(streak({ freezes: 4, lastCompletedDate: "2026-12-12", current: 20 }), "2026-12-13", monToSat);
    expect(w4.perfectWeekUnlocked).toBe(true);
    expect(w4.state.freezes).toBe(MAX_FREEZES);

    const w5 = applyCompletion(
      streak({ freezes: MAX_FREEZES, lastCompletedDate: "2026-12-19", current: 27 }),
      "2026-12-20",
      ["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19"]
    );
    expect(w5.perfectWeekUnlocked).toBe(true);
    expect(w5.freezeEarned).toBe(false);
    expect(w5.state.freezes).toBe(MAX_FREEZES);
  });

  it("is idempotent when the day is already completed", () => {
    const state = streak({ lastCompletedDate: "2026-11-20" });
    const result = applyCompletion(state, "2026-11-20");
    expect(result.alreadyCompleted).toBe(true);
    expect(result.state).toBe(state);
  });

  it("spends one freeze to bridge one missed day and records the frozen date", () => {
    const result = applyCompletion(streak({ lastCompletedDate: "2026-11-18" }), "2026-11-20");
    expect(result.state.current).toBe(6);
    expect(result.freezesUsed).toBe(1);
    expect(result.state.freezes).toBe(1);
    expect(result.state.frozenDates).toEqual(["2026-11-19"]);
  });

  it("resets to 1 when missed days exceed available freezes", () => {
    const result = applyCompletion(streak({ lastCompletedDate: "2026-11-15", freezes: 2 }), "2026-11-20");
    expect(result.state.current).toBe(1);
    expect(result.freezesUsed).toBe(0);
    expect(result.state.freezes).toBe(2);
  });
});

describe("viewStreak and buildStreakCalendar", () => {
  it("reports days done and days remaining specifically for the current week", () => {
    // 2026-12-10 is Thursday; Mon-Thu done = 4 done, 3 remaining for perfect week
    const cal = buildStreakCalendar(
      streak({ current: 4, freezes: 2, lastCompletedDate: "2026-12-10" }),
      ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10"],
      "2026-12-10"
    );
    expect(cal.thisWeek.doneCount).toBe(4);
    expect(cal.thisWeek.remainingCount).toBe(3);
    expect(cal.thisWeek.upcomingCount).toBe(3);
    expect(cal.thisWeek.perfectWeekPossible).toBe(true);
    expect(cal.thisWeek.isPerfectWeek).toBe(false);

    // If Monday was missed/frozen and Tue-Thu were completed, Perfect Week is no longer possible this Mon-Sun week.
    const withGap = buildStreakCalendar(
      streak({ current: 4, freezes: 1, lastCompletedDate: "2026-12-10", frozenDates: ["2026-12-07"] }),
      ["2026-12-08", "2026-12-09", "2026-12-10"],
      "2026-12-10"
    );
    expect(withGap.thisWeek.doneCount).toBe(3);
    expect(withGap.thisWeek.frozenCount).toBe(1);
    expect(withGap.thisWeek.perfectWeekPossible).toBe(false);
    expect(withGap.thisWeek.upcomingCount).toBe(3);
  });

  it("keeps the streak visible while freezes can cover the gap", () => {
    expect(viewStreak(streak({ lastCompletedDate: "2026-11-18" }), "2026-11-20").current).toBe(5);
  });

  it("shows 0 once the gap outruns the freezes, without writing anything", () => {
    const state = streak({ lastCompletedDate: "2026-11-10", freezes: 1 });
    expect(viewStreak(state, "2026-11-20").current).toBe(0);
    expect(state.freezes).toBe(1);
  });
});
