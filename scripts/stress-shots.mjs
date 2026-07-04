// Design stress harness: temporarily hang a chosen work as today's pick,
// screenshot it, and restore rotation.json byte-for-byte. Dev only.
//   node scripts/stress-shots.mjs <outdir> <slug> [<slug>…]
import fs from "node:fs";
import { execSync } from "node:child_process";

const [outDir, ...slugs] = process.argv.slice(2);
const ROT = "data/rotation.json";
const original = fs.readFileSync(ROT, "utf8");

try {
  for (const slug of slugs) {
    const rotation = JSON.parse(original);
    const idx = rotation.findIndex((e) => e.slug === slug);
    if (idx < 0) {
      console.error(`${slug}: not in rotation, skipping`);
      continue;
    }
    [rotation[0], rotation[idx]] = [rotation[idx], rotation[0]];
    fs.writeFileSync(ROT, JSON.stringify(rotation, null, 2) + "\n");
    execSync(`npx tsx scripts/shot.ts ${outDir}/stress-${slug.slice(0, 40)}.png /`, {
      stdio: "inherit",
    });
  }
} finally {
  fs.writeFileSync(ROT, original);
  const check = fs.readFileSync(ROT, "utf8") === original;
  console.log(`rotation.json restored byte-identical: ${check}`);
}
