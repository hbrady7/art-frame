import { describe, it, expect } from "vitest";
import {
  todayChicago,
  dayIndexFor,
  isValidDateString,
  LAUNCH_EPOCH,
} from "../lib/dates";

describe("todayChicago", () => {
  it("formats as YYYY-MM-DD", () => {
    expect(todayChicago(new Date("2026-07-04T12:00:00Z"))).toBe("2026-07-04");
  });

  it("rolls the date at Chicago midnight, not UTC midnight (CDT = UTC-5)", () => {
    expect(todayChicago(new Date("2026-07-05T04:59:00Z"))).toBe("2026-07-04");
    expect(todayChicago(new Date("2026-07-05T05:01:00Z"))).toBe("2026-07-05");
  });

  it("rolls at 06:00 UTC in winter (CST = UTC-6)", () => {
    expect(todayChicago(new Date("2027-01-10T05:59:00Z"))).toBe("2027-01-09");
    expect(todayChicago(new Date("2027-01-10T06:01:00Z"))).toBe("2027-01-10");
  });
});

describe("dayIndexFor across DST boundaries", () => {
  it("advances exactly one index per calendar day over a full year", () => {
    // Walk every day of a year containing both DST transitions
    // (US 2027: spring forward Mar 14, fall back Nov 7).
    let prev = dayIndexFor("2027-01-01");
    for (let i = 1; i < 365; i++) {
      const d = new Date(Date.UTC(2027, 0, 1 + i)).toISOString().slice(0, 10);
      const idx = dayIndexFor(d);
      expect(idx).toBe(prev + 1);
      prev = idx;
    }
  });

  it("spring-forward day is still exactly one day after its predecessor", () => {
    expect(dayIndexFor("2027-03-14") - dayIndexFor("2027-03-13")).toBe(1);
  });

  it("fall-back day is still exactly one day after its predecessor", () => {
    expect(dayIndexFor("2027-11-07") - dayIndexFor("2027-11-06")).toBe(1);
  });

  it("day 0 is the launch epoch", () => {
    expect(dayIndexFor(LAUNCH_EPOCH)).toBe(0);
    expect(dayIndexFor("2026-07-05")).toBe(1);
  });

  it("dates before the epoch are negative", () => {
    expect(dayIndexFor("2026-07-03")).toBe(-1);
  });
});

describe("isValidDateString", () => {
  it("accepts real dates", () => {
    expect(isValidDateString("2026-07-04")).toBe(true);
    expect(isValidDateString("2028-02-29")).toBe(true); // leap year
  });

  it("rejects malformed and impossible dates", () => {
    expect(isValidDateString("2027-02-29")).toBe(false);
    expect(isValidDateString("2026-13-01")).toBe(false);
    expect(isValidDateString("2026-00-10")).toBe(false);
    expect(isValidDateString("2026-7-4")).toBe(false);
    expect(isValidDateString("not-a-date")).toBe(false);
    expect(isValidDateString("2026-07-04T00:00:00Z")).toBe(false);
  });
});
