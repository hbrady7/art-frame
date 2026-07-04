# art-frame

One artwork on the wall, rehung overnight. A fullscreen daily frame for a
13.6″ MacBook Air: image, title, year, and a museum wall label, drawn from
Salvador Dalí's WikiArt catalog (1,178 works). Zero-cost forever: WikiArt
image hotlinks + GitHub + Vercel Hobby, all data committed as JSON, no
database, no keys, no cron.

**Launch epoch: 2026-07-04, America/Chicago.** Day N since the epoch shows
`rotation[N % rotation.length]`. All date math works on Chicago calendar
dates and is DST-immune (see `lib/dates.ts`).

## Run

```bash
npm install
npm run dev          # http://localhost:3000
npm test             # the "nothing breaks" guarantee — run before every push
npm run build        # validates all data JSON first, then next build
```

`/` is today's wall. `/day/YYYY-MM-DD` is any past day's frame; future dates
404. Arrow keys walk the archive. The screen refreshes itself just after
midnight Chicago time.

## Add an artist

```bash
npm run add-artist -- <wikiart-slug> "<Display Name>"
# e.g. npm run add-artist -- rene-magritte "René Magritte"
```

The script fetches the catalog (paginated JSON, with a text-list fallback),
registers the artist, and inserts the shuffled new works into the rotation
**strictly after today** — indexes at or before today never change, so past
days stay exactly what they were. It then enriches every work
(style/genre/media + canonical image) from the painting pages; it's
checkpointed (`data/.checkpoints/`), so re-run it if interrupted. Commit the
resulting JSON; the push deploys it.

## Extend labels

Labels live in `data/labels/<artist>.json`, keyed by work slug — written by
hand (well, by Claude's hand), never generated at runtime. The repeatable
session task is: **"label the next N works in rotation order."**

```bash
npm run label:status          # prints the date coverage runs through + next works to label
npm run fetch-label-images    # downloads viewing copies + manifest for the next unlabeled stretch
```

Write each label while actually looking at the downloaded image (that's what
`groundedInImage` asserts). Voice: 120–180 words — what you're looking at,
where it sits in the artist's arc that year, one thing to look for. Never
invent provenance, commissions, or reception; no filler awe. `oneLiner` ≤ 12
words. A day without a label renders a clean metadata-only plaque, so
coverage can lapse gracefully.

## Change the look

The entire look lives in **`app/globals.css`** (design tokens + all styling)
plus two components: `components/Wall.tsx` (composition) and
`components/Plaque.tsx` (label typesetting). The typeface is chosen in
`app/layout.tsx` (next/font). Data and logic are untouchable from here — a
redesign cannot break the rotation or the schemas.

The reference viewport is **1470×956** (13.6″ Air, fullscreen). To retarget
a different screen, adjust the composition variables at the top of
`globals.css` (`--plaque-w`, `--wall-pad-*`) and re-check with
`npx tsx scripts/shot.ts out.png /` (screenshots at the reference size; edit
the viewport there if the hardware changes).

## Wall duty

- Keep the Mac awake: [Amphetamine](https://apps.apple.com/us/app/amphetamine/id937984704) (or `caffeinate -d`), fullscreen the browser, done.
- Vercel deployment protection is on by default for this project; turn it off
  (Project → Settings → Deployment Protection → Vercel Authentication →
  Disabled) so the wall URL loads without SSO.
- If WikiArt ever blocks hotlinking, flip `IMAGE_PROXY_ENABLED` in
  `lib/flags.ts` — image traffic then routes through `/api/img` on our origin.

## How it holds together

- `config/artists.json` — enabled artists.
- `data/artists/<slug>.json` — one catalog per artist (zod-validated).
- `data/labels/<slug>.json` — wall labels, keyed by slug.
- `data/rotation.json` — **the** source of truth for what hangs when.
  Seeded once with a fixed-seed Fisher–Yates shuffle (`"art-frame-v1"`);
  additions are future-only insertions. When the rotation is exhausted it
  wraps by modulo (years away; adding an artist after a wrap has begun would
  shift post-wrap picks — accepted edge).
- `lib/` — pure functions (`todayChicago`, `dayIndexFor`, `pickForDate`,
  `labelFor`), unit-tested across DST boundaries, insertion stability, wrap,
  and missing labels (`npm test`, 31 tests).
- A malformed data edit fails `npm run build` loudly (zod at build time) —
  it can never render wrongly.
