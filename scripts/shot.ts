/**
 * The designer's mirror: screenshot any route at the reference viewport
 * (13.6" MacBook Air fullscreen, 1470×956). Dev dependency only.
 *
 *   npx tsx scripts/shot.ts <outfile.png> [path] [--reduced-motion]
 */
import { chromium } from "playwright";

const [out, route = "/", ...flags] = process.argv.slice(2);
if (!out) {
  console.error("usage: npx tsx scripts/shot.ts <outfile.png> [path]");
  process.exit(1);
}

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1470, height: 956 },
    deviceScaleFactor: 2,
    reducedMotion: flags.includes("--reduced-motion") ? "reduce" : "no-preference",
  });
  await page.goto(`http://localhost:3000${route}`, { waitUntil: "networkidle" });
  // Let the hang fade finish.
  await page.waitForTimeout(2300);
  await page.screenshot({ path: out });
  await browser.close();
  console.log(`shot: ${out} (${route})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
