import { z } from "zod";

/**
 * Every JSON file under config/ and data/ is validated against these schemas
 * before the app will render it. A malformed edit fails the build (see
 * scripts/validate-data.ts) and fails loudly at load time — it never renders
 * wrongly.
 */

export const ArtistConfigSchema = z.object({
  slug: z.string().min(1),
  name: z.string().min(1),
});
export const ArtistsConfigSchema = z.array(ArtistConfigSchema).min(1);
export type ArtistConfig = z.infer<typeof ArtistConfigSchema>;

export const ArtworkSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  /** WikiArt year strings ("1931", "c.1919") or null when unknown. */
  year: z.string().nullable(),
  style: z.string().nullable(),
  genre: z.string().nullable(),
  media: z.string().nullable(),
  imageUrl: z.url(),
  imageUrlLarge: z.url(),
});
export const CatalogSchema = z.array(ArtworkSchema).min(1);
export type Artwork = z.infer<typeof ArtworkSchema>;

export const LabelSchema = z.object({
  /** The wall label proper — what you're looking at, where it sits, what to look for. */
  meaning: z.string().min(1),
  /** A subtitle of at most a dozen words. */
  oneLiner: z.string().min(1),
  /** True only when the label was written while looking at the actual image. */
  groundedInImage: z.boolean(),
  /** ISO date the label was written. */
  writtenAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});
export const LabelsFileSchema = z.record(z.string(), LabelSchema);
export type Label = z.infer<typeof LabelSchema>;

export const RotationEntrySchema = z.object({
  artist: z.string().min(1),
  slug: z.string().min(1),
});
export const RotationSchema = z.array(RotationEntrySchema).min(1);
export type RotationEntry = z.infer<typeof RotationEntrySchema>;
