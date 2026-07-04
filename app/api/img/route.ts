import { IMAGE_PROXY_ENABLED } from "@/lib/flags";

/**
 * Dormant hotlink insurance. Off by default (lib/flags.ts); while off this
 * route answers 404 and costs nothing. When enabled it proxies WikiArt
 * upload URLs — and only those — through our origin.
 */
const ALLOWED_HOST = /^uploads\d*\.wikiart\.org$/;

export async function GET(request: Request) {
  if (!IMAGE_PROXY_ENABLED) {
    return new Response("Not found", { status: 404 });
  }
  const raw = new URL(request.url).searchParams.get("url");
  if (!raw) return new Response("Missing url", { status: 400 });

  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED_HOST.test(target.hostname)) {
    return new Response("Forbidden", { status: 403 });
  }

  const upstream = await fetch(target, {
    headers: { "User-Agent": "art-frame/1.0" },
  });
  if (!upstream.ok || !upstream.body) {
    return new Response("Upstream error", { status: 502 });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "image/jpeg",
      "Cache-Control": "public, max-age=86400, immutable",
    },
  });
}
