import { describe, it, expect } from "vitest";
import path from "node:path";
import {
  getArtists,
  getCatalog,
  getRotation,
  labelFor,
  artworkFor,
  artistName,
} from "../lib/data";

const fixtures = path.join(__dirname, "fixtures");

describe("data layer against fixtures", () => {
  it("loads and validates config, catalog, and rotation", () => {
    expect(getArtists(fixtures)).toEqual([
      { slug: "test-artist", name: "Test Artist" },
    ]);
    expect(getCatalog("test-artist", fixtures)).toHaveLength(2);
    expect(getRotation(fixtures)).toHaveLength(2);
  });

  it("returns the label for a labeled work", () => {
    const label = labelFor("test-artist", "labeled-work", fixtures);
    expect(label?.oneLiner).toBe("A fixture, labeled");
  });

  it("gracefully returns null for a work with no label", () => {
    expect(labelFor("test-artist", "unlabeled-work", fixtures)).toBeNull();
  });

  it("gracefully returns null when the labels file itself is missing", () => {
    expect(labelFor("artist-with-no-labels-file", "anything", fixtures)).toBeNull();
  });

  it("resolves rotation entries to artwork records", () => {
    const work = artworkFor(
      { artist: "test-artist", slug: "unlabeled-work" },
      fixtures,
    );
    expect(work.title).toBe("An Unlabeled Work");
    expect(work.year).toBeNull();
  });

  it("throws loudly when rotation points at a missing work", () => {
    expect(() =>
      artworkFor({ artist: "test-artist", slug: "ghost" }, fixtures),
    ).toThrow(/not in the catalog/);
  });

  it("maps artist slugs to display names", () => {
    expect(artistName("test-artist", fixtures)).toBe("Test Artist");
  });
});
