/**
 * Prints how far label coverage currently extends: the last date, walking
 * forward from today, whose rotation entry has a label — plus the first few
 * unlabeled works in rotation order, which is exactly the next labeling batch.
 *
 *   npm run label:status
 */
import { getRotation, labelFor, artworkFor } from "../lib/data";
import { todayChicago, dayIndexFor, LAUNCH_EPOCH } from "../lib/dates";

const rotation = getRotation();
const today = todayChicago();
const todayIdx = Math.max(0, dayIndexFor(today));

const addDays = (date: string, days: number): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

let covered = 0;
let firstGapIdx: number | null = null;
for (let i = todayIdx; i < rotation.length; i++) {
  const entry = rotation[i];
  if (labelFor(entry.artist, entry.slug)) covered++;
  else {
    firstGapIdx = i;
    break;
  }
}

let total = 0;
for (const entry of rotation) if (labelFor(entry.artist, entry.slug)) total++;

console.log(`rotation length:      ${rotation.length} (epoch ${LAUNCH_EPOCH})`);
console.log(`today:                ${today} → rotation index ${todayIdx}`);
console.log(`labels written:       ${total}`);
if (firstGapIdx === null) {
  console.log("coverage:             every remaining rotation day is labeled");
} else {
  const lastCovered = covered > 0 ? addDays(today, covered - 1) : null;
  console.log(
    `coverage from today:  ${covered} day(s)${lastCovered ? ` — labeled through ${lastCovered}` : " — today is unlabeled"}`,
  );
  console.log("\nnext works to label (rotation order):");
  for (let i = firstGapIdx; i < Math.min(firstGapIdx + 10, rotation.length); i++) {
    const entry = rotation[i];
    if (labelFor(entry.artist, entry.slug)) continue;
    const work = artworkFor(entry);
    console.log(`  ${addDays(today, i - todayIdx)}  ${entry.artist}/${entry.slug}  "${work.title}" (${work.year ?? "n.d."})`);
  }
}
