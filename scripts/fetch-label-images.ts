/**
 * Label-writing support: download viewing copies of the next N unlabeled
 * works in rotation order (starting from today), resized for inspection, plus
 * a manifest.json with each work's metadata. This is how labels stay grounded
 * in the actual image — you look at the picture, then you write.
 *
 *   npm run fetch-label-images -- [count] [outDir]
 *
 * Defaults: count 140, outDir .label-work (gitignored).
 */
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { getRotation, labelFor, artworkFor } from "../lib/data";
import { todayChicago, dayIndexFor } from "../lib/dates";

const count = Number(process.argv[2] ?? 140);
const outDir = path.resolve(process.argv[3] ?? ".label-work");
const imgDir = path.join(outDir, "images");
fs.mkdirSync(imgDir, { recursive: true });

const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";

interface ManifestRow {
  rotationIndex: number;
  date: string;
  artist: string;
  slug: string;
  title: string;
  year: string | null;
  style: string | null;
  genre: string | null;
  media: string | null;
  imagePath: string | null;
}

const addDays = (date: string, days: number): string => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
};

async function download(url: string): Promise<Buffer | null> {
  try {
    const res = await fetch(url, { headers: { "User-Agent": UA } });
    if (res.status >= 400) return null;
    return Buffer.from(await res.arrayBuffer());
  } catch {
    return null;
  }
}

async function main() {
  const rotation = getRotation();
  const today = todayChicago();
  const startIdx = Math.max(0, dayIndexFor(today));

  const targets: { rotationIndex: number }[] = [];
  for (let i = startIdx; i < rotation.length && targets.length < count; i++) {
    const e = rotation[i];
    if (!labelFor(e.artist, e.slug)) targets.push({ rotationIndex: i });
  }
  console.log(`downloading ${targets.length} viewing copies to ${imgDir}`);

  const manifest: ManifestRow[] = [];
  let done = 0;
  const workers = Array.from({ length: 5 }, async (_, w) => {
    for (let t = w; t < targets.length; t += 5) {
      const { rotationIndex } = targets[t];
      const entry = rotation[rotationIndex];
      const work = artworkFor(entry);
      const dest = path.join(imgDir, `${String(rotationIndex).padStart(4, "0")}-${entry.slug}.jpg`);
      let ok = fs.existsSync(dest);
      if (!ok) {
        const buf =
          (await download(work.imageUrl)) ?? (await download(work.imageUrlLarge));
        if (buf) {
          try {
            await sharp(buf)
              .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
              .jpeg({ quality: 80 })
              .toFile(dest);
            ok = true;
          } catch (err) {
            console.log(`  ${entry.slug}: image decode failed (${err})`);
          }
        } else {
          console.log(`  ${entry.slug}: download failed`);
        }
      }
      manifest.push({
        rotationIndex,
        date: addDays(today, rotationIndex - startIdx),
        artist: entry.artist,
        slug: entry.slug,
        title: work.title,
        year: work.year,
        style: work.style,
        genre: work.genre,
        media: work.media,
        imagePath: ok ? dest : null,
      });
      done++;
      if (done % 25 === 0) console.log(`  ${done}/${targets.length}`);
      await new Promise((r) => setTimeout(r, 250));
    }
  });
  await Promise.all(workers);

  manifest.sort((a, b) => a.rotationIndex - b.rotationIndex);
  fs.writeFileSync(
    path.join(outDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
  );
  const missing = manifest.filter((m) => !m.imagePath);
  console.log(
    `done: ${manifest.length - missing.length} images, ${missing.length} missing, manifest at ${path.join(outDir, "manifest.json")}`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
