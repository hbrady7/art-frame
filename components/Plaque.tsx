import type { Artwork, Label } from "@/lib/schemas";

/**
 * The wall label. With a written label: tombstone, one-line subtitle, and
 * the label text. Without one: the tombstone alone, set like a museum
 * label that simply has nothing more to say.
 */

/** "oil, canvas" → "Oil on canvas"; longer lists stay comma-joined. */
function displayMedia(media: string | null): string | null {
  if (!media) return null;
  const parts = media.split(",").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return null;
  const joined =
    parts.length === 2 ? `${parts[0]} on ${parts[1]}` : parts.join(", ");
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}

export default function Plaque({
  artistName,
  work,
  label,
}: {
  artistName: string;
  work: Artwork;
  label: Label | null;
}) {
  const media = displayMedia(work.media);
  // Unlabeled days show the genre as a quiet object line; the style tag
  // stays off the wall — it reads as database, not museum.
  const descriptor = work.genre
    ? work.genre.charAt(0).toUpperCase() + work.genre.slice(1)
    : "";

  return (
    <aside className="plaque">
      <p className="plaque-artist">{artistName}</p>
      <h1
        className={`plaque-title${work.title.length > 90 ? " plaque-title-long" : ""}`}
      >
        {work.title}
        {work.year && <span className="plaque-year">, {work.year}</span>}
      </h1>
      {media && <p className="plaque-media">{media}</p>}
      {!label && descriptor && (
        <p className="plaque-media">{descriptor}</p>
      )}
      {label && (
        <>
          <p className="plaque-oneliner">{label.oneLiner}</p>
          <div className="plaque-meaning">
            {label.meaning.split(/\n\n+/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
        </>
      )}
    </aside>
  );
}
