/**
 * Seed tooling: fetch an artist's WikiArt catalog, write the data files, and
 * insert the works into the rotation (future-only — past days never change).
 *
 *   npm run add-artist -- <wikiart-slug> "<Display Name>"
 *
 * Strategy A: WikiArt's paginated masonry JSON. Strategy B (fallback when A
 * yields almost nothing): parse the /all-works/text-list page for slugs.
 * Either way, a per-painting enrichment pass then fills style/genre/media and
 * the canonical og:image, checkpointed so re-runs resume where they left off.
 * WikiArt's bot detection rejects curl but accepts Node's fetch; keep delays
 * polite regardless.
 */
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import {
  ArtistsConfigSchema,
  CatalogSchema,
  RotationSchema,
  type Artwork,
  type RotationEntry,
} from "../lib/schemas";
import { seededShuffle, insertFutureOnly } from "../lib/rotation";
import { todayChicago, dayIndexFor } from "../lib/dates";

const ROOT = process.cwd();
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36";
const HEADERS = { "User-Agent": UA, "Accept-Language": "en-US,en;q=0.9" };
const ROTATION_SEED = "art-frame-v1";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const politeDelay = () => sleep(1500 + Math.floor(Math.random() * 500));

function writeJsonAtomic(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  fs.renameSync(tmp, file);
}

function readJsonIfExists(file: string): unknown | null {
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : null;
}

async function fetchText(url: string): Promise<{ status: number; text: string }> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS });
      const text = await res.text();
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return { status: res.status, text };
    } catch (err) {
      if (attempt === 3) throw err;
      console.log(`  retry ${attempt} for ${url}: ${err}`);
      await sleep(4000 * attempt);
    }
  }
  throw new Error("unreachable");
}

/** Strip a WikiArt size suffix ("...jpg!Large.jpg" → "...jpg"). */
const stripSuffix = (url: string) => url.replace(/!.*$/, "");
const largeForm = (url: string) => `${stripSuffix(url)}!Large.jpg`;

interface ListedWork {
  slug: string;
  title: string;
  year: string | null;
  image: string | null;
}

/** Strategy A: paginated masonry JSON, looped until an empty page. */
async function fetchListStrategyA(artistSlug: string): Promise<{ works: ListedWork[]; reportedTotal: number | null }> {
  const works: ListedWork[] = [];
  let reportedTotal: number | null = null;
  for (let page = 1; page <= 200; page++) {
    const url = `https://www.wikiart.org/en/${artistSlug}/mode/all-paintings?json=2&layout=new&page=${page}&resultType=masonry`;
    const { status, text } = await fetchText(url);
    if (status !== 200 || !text) break;
    let json: { Paintings?: unknown[] | null; AllPaintingsCount?: number };
    try {
      json = JSON.parse(text);
    } catch {
      console.log(`  page ${page}: non-JSON response, stopping strategy A`);
      break;
    }
    const paintings = (json.Paintings ?? []) as Array<{
      title?: string;
      year?: string;
      image?: string;
      paintingUrl?: string;
    }>;
    if (reportedTotal === null && typeof json.AllPaintingsCount === "number") {
      reportedTotal = json.AllPaintingsCount;
    }
    if (paintings.length === 0) break;
    for (const p of paintings) {
      const slug = p.paintingUrl?.split("/").filter(Boolean).pop();
      if (!slug || !p.title) continue;
      const year = p.year && p.year !== "?" ? String(p.year) : null;
      works.push({ slug, title: p.title, year, image: p.image ?? null });
    }
    if (works.length % 100 < 20) {
      console.log(`  strategy A: page ${page}, ${works.length}/${reportedTotal ?? "?"} works`);
    }
    await politeDelay();
  }
  return { works, reportedTotal };
}

/** Strategy B: parse the text-list page for painting slugs (title + slug only). */
async function fetchListStrategyB(artistSlug: string): Promise<ListedWork[]> {
  console.log("  strategy B: parsing /all-works/text-list");
  const { status, text } = await fetchText(
    `https://www.wikiart.org/en/${artistSlug}/all-works/text-list`,
  );
  if (status !== 200 || !text) return [];
  const $ = cheerio.load(text);
  const works: ListedWork[] = [];
  $(`a[href^="/en/${artistSlug}/"]`).each((_, el) => {
    const href = $(el).attr("href") ?? "";
    const slug = href.split("/").filter(Boolean).pop();
    const title = $(el).text().trim();
    if (!slug || !title || href.includes("#") || href.includes("?")) return;
    if (slug === artistSlug || slug.startsWith("all-works")) return;
    const yearText = $(el).parent().text().replace(title, "").match(/\b(1[5-9]\d\d|20\d\d)\b/);
    works.push({ slug, title, year: yearText ? yearText[1] : null, image: null });
  });
  return works;
}

interface Enrichment {
  ogImage: string | null;
  style: string | null;
  genre: string | null;
  media: string | null;
}

/** Fetch one painting page and pull og:image + Style/Genre/Media. */
async function fetchPaintingDetail(artistSlug: string, slug: string): Promise<Enrichment | null> {
  const { status, text } = await fetchText(
    `https://www.wikiart.org/en/${artistSlug}/${slug}`,
  );
  if (status !== 200 || !text) return null;
  const $ = cheerio.load(text);
  const ogImage = $('meta[property="og:image"]').attr("content") ?? null;
  const dict = (labelText: string): string | null => {
    let value: string | null = null;
    $("li").each((_, li) => {
      const s = $(li).children("s").first();
      if (s.text().trim().toLowerCase() !== labelText) return;
      const links = $(li)
        .find("a")
        .map((_, a) => $(a).text().trim())
        .get()
        .filter(Boolean);
      const text = links.length > 0 ? links.join(", ") : $(li).text().replace(s.text(), "").trim();
      if (text) value = text;
      return false;
    });
    return value;
  };
  return {
    ogImage,
    style: dict("style:"),
    genre: dict("genre:"),
    media: dict("media:"),
  };
}

async function main() {
  const [artistSlug, displayName] = process.argv.slice(2);
  if (!artistSlug || !displayName) {
    console.error('usage: npm run add-artist -- <wikiart-slug> "<Display Name>"');
    process.exit(1);
  }

  const catalogFile = path.join(ROOT, "data", "artists", `${artistSlug}.json`);
  const rotationFile = path.join(ROOT, "data", "rotation.json");
  const configFile = path.join(ROOT, "config", "artists.json");
  const checkpointFile = path.join(ROOT, "data", ".checkpoints", `${artistSlug}.json`);

  // ---- 1. The list pass (or reuse an existing catalog when resuming) ----
  let catalog: Artwork[];
  const existingCatalog = readJsonIfExists(catalogFile);
  if (existingCatalog) {
    catalog = CatalogSchema.parse(existingCatalog);
    console.log(`resuming: catalog exists with ${catalog.length} works`);
  } else {
    console.log(`fetching catalog list for ${artistSlug}…`);
    const listResult = await fetchListStrategyA(artistSlug);
    const { reportedTotal } = listResult;
    let works = listResult.works;
    if (works.length < 50) {
      console.log(`  strategy A yielded only ${works.length}; falling back`);
      works = await fetchListStrategyB(artistSlug);
    }
    // Dedupe by slug, drop imageless-and-unfetchable entries.
    const bySlug = new Map<string, ListedWork>();
    for (const w of works) if (!bySlug.has(w.slug)) bySlug.set(w.slug, w);
    const unique = [...bySlug.values()];
    console.log(`list pass: ${works.length} rows → ${unique.length} unique works (WikiArt reports ${reportedTotal ?? "?"})`);

    catalog = unique
      .filter((w) => w.image !== null) // strategy B entries get images during enrichment
      .map((w) => ({
        slug: w.slug,
        title: w.title,
        year: w.year,
        style: null,
        genre: null,
        media: null,
        imageUrl: stripSuffix(w.image!),
        imageUrlLarge: largeForm(w.image!),
      }));
    // Strategy B entries have no image yet; keep them with a placeholder that
    // enrichment must replace, or drop them if it can't.
    const pending = unique.filter((w) => w.image === null);
    for (const w of pending) {
      catalog.push({
        slug: w.slug,
        title: w.title,
        year: w.year,
        style: null,
        genre: null,
        media: null,
        imageUrl: `https://uploads.wikiart.org/pending/${w.slug}.jpg`,
        imageUrlLarge: `https://uploads.wikiart.org/pending/${w.slug}.jpg!Large.jpg`,
      });
    }
    catalog.sort((a, b) => a.slug.localeCompare(b.slug));
    writeJsonAtomic(catalogFile, catalog);
    console.log(`wrote ${catalogFile} (${catalog.length} works)`);
  }

  // ---- 2. Register the artist ----
  const artistsRaw = readJsonIfExists(configFile);
  const artists = artistsRaw ? ArtistsConfigSchema.parse(artistsRaw) : [];
  if (!artists.some((a) => a.slug === artistSlug)) {
    artists.push({ slug: artistSlug, name: displayName });
    writeJsonAtomic(configFile, artists);
    console.log(`registered ${displayName} in config/artists.json`);
  }

  // ---- 3. Rotation: initial seed, or future-only insertion ----
  const rotationRaw = readJsonIfExists(rotationFile);
  const entries: RotationEntry[] = catalog.map((w) => ({ artist: artistSlug, slug: w.slug }));
  if (!rotationRaw) {
    const rotation = seededShuffle(entries, ROTATION_SEED);
    writeJsonAtomic(rotationFile, rotation);
    console.log(`seeded rotation.json with ${rotation.length} entries (seed "${ROTATION_SEED}")`);
  } else {
    const rotation = RotationSchema.parse(rotationRaw);
    const present = new Set(rotation.map((e) => `${e.artist}/${e.slug}`));
    const fresh = entries.filter((e) => !present.has(`${e.artist}/${e.slug}`));
    if (fresh.length > 0) {
      const shuffled = seededShuffle(fresh, `${ROTATION_SEED}:${artistSlug}`);
      const todayIdx = dayIndexFor(todayChicago());
      const next = insertFutureOnly(rotation, shuffled, todayIdx);
      writeJsonAtomic(rotationFile, next);
      console.log(
        `inserted ${fresh.length} new works into the future rotation (today index ${todayIdx}; indexes ≤ today untouched)`,
      );
    } else {
      console.log("rotation already contains every work; nothing to insert");
    }
  }

  // ---- 4. Enrichment pass: style/genre/media + canonical og:image ----
  // Rotation order first so the label-coverage horizon enriches earliest.
  const rotation = RotationSchema.parse(readJsonIfExists(rotationFile));
  const orderIndex = new Map(rotation.map((e, i) => [`${e.artist}/${e.slug}`, i]));
  const checkpoint = (readJsonIfExists(checkpointFile) as { done: string[] } | null) ?? { done: [] };
  const done = new Set(checkpoint.done);
  const queue = catalog
    .filter((w) => !done.has(w.slug))
    .sort(
      (a, b) =>
        (orderIndex.get(`${artistSlug}/${a.slug}`) ?? 1e9) -
        (orderIndex.get(`${artistSlug}/${b.slug}`) ?? 1e9),
    );
  console.log(`enrichment: ${queue.length} works to fetch (${done.size} already done)`);

  let processed = 0;
  for (const work of queue) {
    try {
      const detail = await fetchPaintingDetail(artistSlug, work.slug);
      if (detail) {
        work.style = detail.style;
        work.genre = detail.genre;
        work.media = detail.media;
        if (detail.ogImage) {
          work.imageUrl = stripSuffix(detail.ogImage);
          work.imageUrlLarge = largeForm(detail.ogImage);
        }
      }
    } catch (err) {
      console.log(`  ${work.slug}: enrichment failed (${err}); keeping list data`);
    }
    done.add(work.slug);
    processed++;
    if (processed % 20 === 0 || processed === queue.length) {
      writeJsonAtomic(catalogFile, catalog);
      writeJsonAtomic(checkpointFile, { done: [...done] });
    }
    if (processed % 50 === 0) {
      console.log(`  enriched ${processed}/${queue.length}`);
    }
    await politeDelay();
  }
  // Drop any strategy-B placeholder that enrichment couldn't resolve.
  const before = catalog.length;
  catalog = catalog.filter((w) => !w.imageUrl.includes("/pending/"));
  if (catalog.length !== before) {
    console.log(`dropped ${before - catalog.length} works with no resolvable image`);
  }
  writeJsonAtomic(catalogFile, catalog);
  writeJsonAtomic(checkpointFile, { done: [...done] });

  // ---- 5. Sample-validate 30 primary image URLs ----
  console.log("validating a 30-work image sample…");
  const step = Math.max(1, Math.floor(catalog.length / 30));
  const sample = catalog.filter((_, i) => i % step === 0).slice(0, 30);
  let failures = 0;
  for (const w of sample) {
    try {
      const res = await fetch(w.imageUrl, {
        headers: { ...HEADERS, Range: "bytes=0-2047" },
      });
      if (res.status >= 400) failures++;
      res.body?.cancel();
    } catch {
      failures++;
    }
    await sleep(400);
  }
  console.log(`image sample: ${failures}/${sample.length} failures`);
  if (failures > sample.length / 5) {
    console.log("flipping primary image URLs to the !Large.jpg form");
    for (const w of catalog) w.imageUrl = w.imageUrlLarge;
    writeJsonAtomic(catalogFile, catalog);
  }

  // ---- 6. Summary ----
  const finalRotation = RotationSchema.parse(readJsonIfExists(rotationFile));
  const labelsFile = path.join(ROOT, "data", "labels", `${artistSlug}.json`);
  const labels = (readJsonIfExists(labelsFile) as Record<string, unknown> | null) ?? {};
  console.log("\n—— summary ——");
  console.log(`works in catalog:   ${catalog.length}`);
  console.log(`rotation length:    ${finalRotation.length}`);
  console.log(`labels for artist:  ${Object.keys(labels).length}`);
  if (catalog.length < 800 && artistSlug === "salvador-dali") {
    console.log("⚠️  LOUD FLAG: Dalí catalog landed under ~800 works — investigate before shipping.");
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
