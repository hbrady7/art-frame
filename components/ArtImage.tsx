"use client";

import { useEffect, useRef, useState } from "react";
import { IMAGE_PROXY_ENABLED } from "@/lib/flags";

/**
 * The painting itself. A plain <img> — full source quality, no optimizer
 * in the way — that fades in once, like lights coming up. Falls back from
 * the original file to the !Large.jpg rendition, then (if enabled) to the
 * same-origin proxy.
 */
export default function ArtImage({
  sources,
  alt,
}: {
  sources: string[];
  alt: string;
}) {
  const chain = IMAGE_PROXY_ENABLED
    ? [...sources, ...sources.map((s) => `/api/img?url=${encodeURIComponent(s)}`)]
    : sources;
  const [attempt, setAttempt] = useState(0);
  const [hung, setHung] = useState(false);
  const ref = useRef<HTMLImageElement>(null);

  // If the image was already complete before hydration, hang it now.
  useEffect(() => {
    if (ref.current?.complete && ref.current.naturalWidth > 0) setHung(true);
  }, []);

  if (attempt >= chain.length) {
    return (
      <p style={{ color: "var(--ink-faint)", fontStyle: "italic" }}>
        The picture could not be fetched today.
      </p>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      ref={ref}
      key={chain[attempt]}
      className={`canvas${hung ? " hung" : ""}`}
      src={chain[attempt]}
      alt={alt}
      referrerPolicy="no-referrer"
      onLoad={() => setHung(true)}
      onError={() => setAttempt((a) => a + 1)}
    />
  );
}
