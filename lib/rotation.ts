import type { RotationEntry } from "./schemas";
import { dayIndexFor } from "./dates";

/**
 * Deterministic string-seeded PRNG: xmur3 hash feeding mulberry32.
 * The same seed always yields the same sequence, on every platform.
 */
export function seededRandom(seed: string): () => number {
  // xmur3
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  const seedFn = () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
  // mulberry32
  let a = seedFn();
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Fisher–Yates on a copy; the input array is never mutated. */
export function seededShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = items.slice();
  const rand = seededRandom(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * The append-stability contract: everything at or before `todayIndex` is
 * returned byte-for-byte unchanged; `newEntries` are interleaved at evenly
 * spaced positions strictly after it. Past days stay exactly what they were.
 */
export function insertFutureOnly(
  rotation: readonly RotationEntry[],
  newEntries: readonly RotationEntry[],
  todayIndex: number,
): RotationEntry[] {
  if (newEntries.length === 0) return rotation.slice();
  // First index allowed to change. todayIndex < 0 means "before launch":
  // everything may move. todayIndex past the end pins the whole array.
  const cut = Math.min(Math.max(todayIndex, -1), rotation.length - 1) + 1;
  const head = rotation.slice(0, cut);
  const tail = rotation.slice(cut);
  const total = tail.length + newEntries.length;
  const m = newEntries.length;
  // Slot i of the merged tail receives new entry k where k's ideal fractional
  // position is (k + 0.5) * total / m — evenly spaced, strictly increasing.
  const newSlots = new Set<number>();
  for (let k = 0; k < m; k++) newSlots.add(Math.floor(((k + 0.5) * total) / m));
  const merged: RotationEntry[] = [];
  let ni = 0;
  let oi = 0;
  for (let s = 0; s < total; s++) {
    merged.push(newSlots.has(s) ? newEntries[ni++] : tail[oi++]);
  }
  return head.concat(merged);
}

/**
 * The artwork hanging on a given Chicago calendar date, or null for dates
 * before the launch epoch.
 *
 * Wrap: after rotation.length days the wall repeats from the top (modulo).
 * That is years away per artist catalog; adding an artist after a wrap has
 * begun would shift post-wrap picks, which we accept as a documented edge.
 */
export function pickForDate(
  date: string,
  rotation: readonly RotationEntry[],
  epoch?: string,
): RotationEntry | null {
  const idx = dayIndexFor(date, epoch);
  if (idx < 0 || rotation.length === 0) return null;
  return rotation[idx % rotation.length];
}
