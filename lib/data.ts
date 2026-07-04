import fs from "node:fs";
import path from "node:path";
import {
  ArtistsConfigSchema,
  CatalogSchema,
  LabelsFileSchema,
  RotationSchema,
  type ArtistConfig,
  type Artwork,
  type Label,
  type RotationEntry,
} from "./schemas";

/**
 * Loaders for the committed-JSON data layer. Everything is zod-validated on
 * first read and cached; a malformed file throws loudly rather than rendering
 * wrongly. `baseDir` is overridable so tests can point at fixtures.
 */

const cache = new Map<string, unknown>();
// In dev, skip the cache so edits to labels/data preview on refresh. In
// production the files only change with a deploy, so caching is sound.
const CACHE = process.env.NODE_ENV === "production";

function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, "utf8"));
}

function load<T>(file: string, parse: (raw: unknown) => T): T {
  if (!CACHE) return parse(readJson(file));
  const hit = cache.get(file);
  if (hit !== undefined) return hit as T;
  const value = parse(readJson(file));
  cache.set(file, value);
  return value;
}

export function getArtists(baseDir: string = process.cwd()): ArtistConfig[] {
  return load(path.join(baseDir, "config", "artists.json"), (raw) =>
    ArtistsConfigSchema.parse(raw),
  );
}

export function getCatalog(
  artist: string,
  baseDir: string = process.cwd(),
): Artwork[] {
  return load(path.join(baseDir, "data", "artists", `${artist}.json`), (raw) =>
    CatalogSchema.parse(raw),
  );
}

export function getRotation(baseDir: string = process.cwd()): RotationEntry[] {
  return load(path.join(baseDir, "data", "rotation.json"), (raw) =>
    RotationSchema.parse(raw),
  );
}

/** The label for one artwork, or null when none has been written yet. */
export function labelFor(
  artist: string,
  slug: string,
  baseDir: string = process.cwd(),
): Label | null {
  const file = path.join(baseDir, "data", "labels", `${artist}.json`);
  if (!fs.existsSync(file)) return null;
  const labels = load(file, (raw) => LabelsFileSchema.parse(raw));
  return labels[slug] ?? null;
}

/** The full artwork record behind a rotation entry. */
export function artworkFor(
  entry: RotationEntry,
  baseDir: string = process.cwd(),
): Artwork {
  const work = getCatalog(entry.artist, baseDir).find(
    (a) => a.slug === entry.slug,
  );
  if (!work) {
    throw new Error(
      `rotation references ${entry.artist}/${entry.slug} which is not in the catalog`,
    );
  }
  return work;
}

export function artistName(
  slug: string,
  baseDir: string = process.cwd(),
): string {
  const artist = getArtists(baseDir).find((a) => a.slug === slug);
  return artist ? artist.name : slug;
}
