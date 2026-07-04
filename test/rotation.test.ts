import { describe, it, expect } from "vitest";
import {
  seededRandom,
  seededShuffle,
  insertFutureOnly,
  pickForDate,
} from "../lib/rotation";
import type { RotationEntry } from "../lib/schemas";

const entry = (n: number | string, artist = "a"): RotationEntry => ({
  artist,
  slug: `work-${n}`,
});
const rotationOf = (n: number): RotationEntry[] =>
  Array.from({ length: n }, (_, i) => entry(i));

describe("seededRandom / seededShuffle", () => {
  it("is deterministic for the same seed", () => {
    const a = seededShuffle(rotationOf(100), "art-frame-v1");
    const b = seededShuffle(rotationOf(100), "art-frame-v1");
    expect(a).toEqual(b);
  });

  it("differs for a different seed", () => {
    const a = seededShuffle(rotationOf(100), "art-frame-v1");
    const b = seededShuffle(rotationOf(100), "art-frame-v1:someone-else");
    expect(a).not.toEqual(b);
  });

  it("does not mutate its input and keeps every element", () => {
    const input = rotationOf(50);
    const copy = input.map((e) => ({ ...e }));
    const out = seededShuffle(input, "s");
    expect(input).toEqual(copy);
    expect([...out].sort((x, y) => x.slug.localeCompare(y.slug))).toEqual(
      [...input].sort((x, y) => x.slug.localeCompare(y.slug)),
    );
  });

  it("produces values in [0, 1)", () => {
    const rand = seededRandom("check");
    for (let i = 0; i < 1000; i++) {
      const v = rand();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
});

describe("insertFutureOnly — the append-stability contract", () => {
  it("never touches entries at or before today's index", () => {
    const rotation = rotationOf(200);
    const added = Array.from({ length: 60 }, (_, i) => entry(i, "new-artist"));
    const today = 47;
    const next = insertFutureOnly(rotation, added, today);
    // Simulates adding an artist mid-run: indexes ≤ today must be untouched.
    expect(next.slice(0, today + 1)).toEqual(rotation.slice(0, today + 1));
    expect(next.length).toBe(260);
  });

  it("preserves the relative order of existing future entries", () => {
    const rotation = rotationOf(100);
    const added = [entry(1, "b"), entry(2, "b"), entry(3, "b")];
    const next = insertFutureOnly(rotation, added, 10);
    const survivors = next.filter((e) => e.artist === "a");
    expect(survivors).toEqual(rotation);
  });

  it("spreads new entries roughly evenly through the future", () => {
    const rotation = rotationOf(300);
    const added = Array.from({ length: 30 }, (_, i) => entry(i, "b"));
    const next = insertFutureOnly(rotation, added, 0);
    const positions = next
      .map((e, i) => (e.artist === "b" ? i : -1))
      .filter((i) => i >= 0);
    const gaps = positions.slice(1).map((p, i) => p - positions[i]);
    // Ideal gap is 11; nothing should clump or straggle badly.
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(6);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(17);
  });

  it("handles more new entries than remaining future", () => {
    const rotation = rotationOf(10);
    const added = Array.from({ length: 50 }, (_, i) => entry(i, "b"));
    const next = insertFutureOnly(rotation, added, 8);
    expect(next.slice(0, 9)).toEqual(rotation.slice(0, 9));
    expect(next.length).toBe(60);
    expect(next.filter((e) => e.artist === "b").length).toBe(50);
  });

  it("appends at the end when today is the last index", () => {
    const rotation = rotationOf(5);
    const added = [entry("x", "b")];
    const next = insertFutureOnly(rotation, added, 4);
    expect(next.slice(0, 5)).toEqual(rotation);
    expect(next[5]).toEqual(entry("x", "b"));
  });

  it("with no new entries returns an identical rotation", () => {
    const rotation = rotationOf(5);
    expect(insertFutureOnly(rotation, [], 2)).toEqual(rotation);
  });

  it("is idempotent-safe when run twice on consecutive days", () => {
    // Add artist B on day 10, then artist C on day 11: B and C insertions
    // must both leave everything ≤ their own day untouched.
    const rotation = rotationOf(100);
    const afterB = insertFutureOnly(
      rotation,
      Array.from({ length: 20 }, (_, i) => entry(i, "b")),
      10,
    );
    const afterC = insertFutureOnly(
      afterB,
      Array.from({ length: 20 }, (_, i) => entry(i, "c")),
      11,
    );
    expect(afterC.slice(0, 12)).toEqual(afterB.slice(0, 12));
    expect(afterB.slice(0, 11)).toEqual(rotation.slice(0, 11));
  });
});

describe("pickForDate", () => {
  const rotation = rotationOf(7);

  it("maps the epoch to index 0 and counts forward", () => {
    expect(pickForDate("2026-07-04", rotation)).toEqual(entry(0));
    expect(pickForDate("2026-07-10", rotation)).toEqual(entry(6));
  });

  it("wraps with modulo when the rotation is exhausted", () => {
    expect(pickForDate("2026-07-11", rotation)).toEqual(entry(0));
    expect(pickForDate("2026-07-12", rotation)).toEqual(entry(1));
    // A full lap plus three.
    expect(pickForDate("2026-07-21", rotation)).toEqual(entry(3));
  });

  it("returns null before the launch epoch", () => {
    expect(pickForDate("2026-07-03", rotation)).toBeNull();
    expect(pickForDate("1999-01-01", rotation)).toBeNull();
  });
});
