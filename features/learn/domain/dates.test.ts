import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  endOfLocalDay,
  isoWeekDates,
  isoWeekday,
  isValidTimeZone,
  localDateString,
  monthCalendarCells,
  resolveTimeZone,
  startOfIsoWeek,
} from "./dates";

describe("localDateString", () => {
  it("rolls Lagos (UTC+1) to the next day an hour before UTC does", () => {
    const instant = new Date("2026-11-20T23:30:00.000Z");
    expect(localDateString("UTC", instant)).toBe("2026-11-20");
    expect(localDateString("Africa/Lagos", instant)).toBe("2026-11-21");
  });

  it("keeps Los Angeles on the previous day for a UTC-morning instant", () => {
    expect(localDateString("America/Los_Angeles", new Date("2026-11-20T05:00:00.000Z"))).toBe("2026-11-19");
  });

  it("falls back to UTC for an invalid timezone instead of throwing", () => {
    expect(localDateString("Not/AZone", new Date("2026-11-20T12:00:00.000Z"))).toBe("2026-11-20");
  });
});

describe("endOfLocalDay", () => {
  it("is 23:00Z for Lagos on a UTC-morning instant", () => {
    expect(endOfLocalDay("Africa/Lagos", new Date("2026-11-20T10:00:00.000Z")).toISOString()).toBe(
      "2026-11-20T23:00:00.000Z"
    );
  });

  it("is 08:00Z the next UTC day for Los Angeles in winter (UTC-8)", () => {
    expect(endOfLocalDay("America/Los_Angeles", new Date("2026-11-20T10:00:00.000Z")).toISOString()).toBe(
      "2026-11-21T08:00:00.000Z"
    );
  });

  it("is 07:00Z the next UTC day for Los Angeles in summer (UTC-7, DST)", () => {
    expect(endOfLocalDay("America/Los_Angeles", new Date("2026-07-20T10:00:00.000Z")).toISOString()).toBe(
      "2026-07-21T07:00:00.000Z"
    );
  });

  it("is strictly after the instant it was computed from", () => {
    const now = new Date("2026-11-20T23:59:59.000Z");
    expect(endOfLocalDay("Africa/Lagos", now).getTime()).toBeGreaterThan(now.getTime());
  });
});

describe("daysBetween", () => {
  it("counts whole calendar days", () => {
    expect(daysBetween("2026-11-18", "2026-11-20")).toBe(2);
    expect(daysBetween("2026-11-20", "2026-11-20")).toBe(0);
  });

  it("crosses month and year boundaries", () => {
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-02-28", "2026-03-01")).toBe(1);
  });

  it("returns a negative number when the dates are reversed", () => {
    expect(daysBetween("2026-11-20", "2026-11-18")).toBe(-2);
  });
});

describe("timezone validation", () => {
  it("accepts real IANA zones and rejects junk", () => {
    expect(isValidTimeZone("Africa/Lagos")).toBe(true);
    expect(isValidTimeZone("Mars/Olympus")).toBe(false);
    expect(resolveTimeZone(null)).toBe("UTC");
  });
});

describe("calendar and ISO week helpers", () => {
  it("computes Mon-Sun ISO week dates around any date", () => {
    // 2026-12-10 is a Thursday (weekday 4)
    expect(isoWeekday("2026-12-10")).toBe(4);
    expect(startOfIsoWeek("2026-12-10")).toBe("2026-12-07");
    expect(isoWeekDates("2026-12-10")).toEqual([
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-10",
      "2026-12-11",
      "2026-12-12",
      "2026-12-13",
    ]);
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
  });

  it("builds a complete Mon-Sun padded month grid", () => {
    const dec2026 = monthCalendarCells(2026, 11);
    expect(dec2026.length).toBeGreaterThanOrEqual(35);
    expect(isoWeekday(dec2026[0].date)).toBe(1);
    expect(dec2026.filter((c) => c.inMonth)).toHaveLength(31);
  });
});
