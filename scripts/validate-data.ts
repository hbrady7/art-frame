/**
 * Build gate: validates every committed JSON file against the zod schemas and
 * cross-checks referential integrity (rotation ↔ catalogs ↔ config, labels ↔
 * catalogs). Runs before `next build`; a malformed edit fails the build
 * loudly instead of rendering wrongly.
 */
import fs from "node:fs";
import path from "node:path";
import {
  ArtistsConfigSchema,
  CatalogSchema,
  LabelsFileSchema,
  RotationSchema,
} from "../lib/schemas";

const root = process.cwd();
let failures = 0;

function fail(msg: string) {
  failures++;
  console.error(`✗ ${msg}`);
}

function readJson(rel: string): unknown {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const artists = ArtistsConfigSchema.parse(readJson("config/artists.json"));
console.log(`✓ config/artists.json — ${artists.length} artist(s)`);

const catalogs = new Map<string, Set<string>>();
for (const artist of artists) {
  const rel = `data/artists/${artist.slug}.json`;
  const catalog = CatalogSchema.parse(readJson(rel));
  const slugs = new Set(catalog.map((w) => w.slug));
  if (slugs.size !== catalog.length) fail(`${rel}: duplicate slugs`);
  catalogs.set(artist.slug, slugs);
  console.log(`✓ ${rel} — ${catalog.length} works`);

  const labelsRel = `data/labels/${artist.slug}.json`;
  if (fs.existsSync(path.join(root, labelsRel))) {
    const labels = LabelsFileSchema.parse(readJson(labelsRel));
    for (const slug of Object.keys(labels)) {
      if (!slugs.has(slug)) fail(`${labelsRel}: label for unknown work "${slug}"`);
    }
    console.log(`✓ ${labelsRel} — ${Object.keys(labels).length} labels`);
  }
}

const rotation = RotationSchema.parse(readJson("data/rotation.json"));
for (const [i, entry] of rotation.entries()) {
  const slugs = catalogs.get(entry.artist);
  if (!slugs) fail(`rotation[${i}]: unknown artist "${entry.artist}"`);
  else if (!slugs.has(entry.slug))
    fail(`rotation[${i}]: ${entry.artist}/${entry.slug} not in catalog`);
}
const seen = new Set<string>();
for (const [i, entry] of rotation.entries()) {
  const key = `${entry.artist}/${entry.slug}`;
  if (seen.has(key)) fail(`rotation[${i}]: duplicate entry ${key}`);
  seen.add(key);
}
console.log(`✓ data/rotation.json — ${rotation.length} entries`);

if (failures > 0) {
  console.error(`\n${failures} data validation failure(s).`);
  process.exit(1);
}
console.log("\nAll data valid.");
