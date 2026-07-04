import { LAUNCH_EPOCH } from "@/lib/dates";
import { getRotation, artworkFor, labelFor, artistName } from "@/lib/data";
import { pickForDate } from "@/lib/rotation";
import ArtImage from "./ArtImage";
import Plaque from "./Plaque";
import WallBehavior from "./WallBehavior";

/**
 * One wall, one work, one label. The caller has already validated the date
 * (real, not before launch, not in the future).
 */
export default function Wall({
  date,
  isToday,
}: {
  date: string;
  isToday: boolean;
}) {
  const entry = pickForDate(date, getRotation());
  if (!entry) throw new Error(`no rotation entry for ${date}`);
  const work = artworkFor(entry);
  const label = labelFor(entry.artist, entry.slug);
  const name = artistName(entry.artist);

  return (
    <main className="wall">
      <WallBehavior date={date} epoch={LAUNCH_EPOCH} isToday={isToday} />
      <section className="canvas-zone">
        <ArtImage
          sources={[work.imageUrl, work.imageUrlLarge]}
          alt={`${work.title}${work.year ? ` (${work.year})` : ""} — ${name}`}
        />
      </section>
      <Plaque artistName={name} work={work} label={label} />
    </main>
  );
}
