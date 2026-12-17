# Mindscapes site

Landing page for Mindscapes, a multi-disciplinary research project based in Oxford crafting digital worlds for creating and understanding LLM minds.

Built with [Astro](https://astro.build), deployed on Vercel, with submissions stored in Neon Postgres via [Drizzle](https://orm.drizzle.team).

## Getting started

```sh
npm install
cp .env.example .env   # or: vercel env pull .env
npm run dev            # http://localhost:4321
```

The site runs without a database; the interest form just replies that submissions aren't open yet until `DATABASE_URL` is set.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Local dev server |
| `npm run build` | Production build (static page + Vercel function for the API) |
| `npm run preview` | Preview the build |
| `npm run db:push` | Apply `src/db/schema.ts` to the database |
| `npm run db:studio` | Browse submissions in Drizzle Studio |

## Environment

| Variable | Used for |
| --- | --- |
| `DATABASE_URL` | Pooled Neon connection used by the form endpoint (required in Vercel) |
| `DATABASE_URL_UNPOOLED` | Direct connection used by `db:push` / `db:studio` (falls back to `DATABASE_URL`) |

Adding Neon through the Vercel Marketplace sets these automatically.

## Project layout

```
src/
  pages/index.astro            Landing page: the planet, with the eye and sprout cut out of it (Megan's design;
                               exported from her prototype, see the comment at the top). Old /#interest links go to /join/
  pages/join.astro             Join: the interest form as its own page, posting to /api/interest
  pages/writing/               Writing: the index and each post (Persona Geology; see persona/README.md)
  pages/api/interest.ts        POST endpoint for the interest form
  components/SiteBar.astro     The bar on the writing and join pages: the drawn title, and writing | join
  components/InterestForm.astro  (unused since the planet homepage) the old "Keep me posted" / "Get involved" dialog
  scripts/worlds.ts            (unused since the video homepage) Megan's viewfinder homepage: starts the viewfinders
  scripts/viewfinders.js       (unused since the video homepage) the viewfinder scroll (three.js), kept for reference
  scripts/worldvideo.ts        Plays the world video and syncs the name, progress bar and wordmark glitch
  components/StiltEye.astro    The logo: an eye on stilts that blinks, glances, squints, walks and flinches
  data/video-timeline.json     Segment timings for the video (generated)
  db/schema.ts                 Database table and the list of roles
  assets/worlds/               World art (a* landscape / b* portrait), source for the video and ads
public/video/                  Rendered world videos and posters (generated)
public/home/                   The planet, the grain tile and the title mask for the landing page
public/worlds/, public/art/    World pictures and their letter-art layers, copied from mindscapes4/
public/fonts/                  Chapbook (writing) and Absans (landing, join and the bar)
persona/                      Builds public/persona/ (Persona Geology companion + wiki), see persona/README.md
mindscapes3/, mindscapes4/    Megan's standalone prototypes and the tools that render the letter art
fonts/                        Chapbook, Courier Prime and the drawn Heritage Display title
marketing/video/               Renders the world videos
marketing/ads/                 Instagram ad template, render script and rendered PNGs
```

## Common changes

**Add or edit a world** — add the landscape and portrait images to `src/assets/worlds/`, add an entry to `WORLDS` in `marketing/video/render.py` (name, tint colour, shade colour, tint amount `k`), then re-render the videos (below).

**Change the backdrop look** — the tint and bloom are in `marketing/video/grade.html`; drift, transitions and timing are in `marketing/video/render.py`. Re-render afterwards.

**Edit roles** — update `ROLES` in `src/db/schema.ts`. Each role's `description` appears under it in the form when non-empty. Role keys are stored in the database, so keep existing keys stable.

**Change the database schema** — edit `src/db/schema.ts`, then run `npm run db:push`.

## Interest form

Submissions go to the `interest` table, one row per email:

- `intent` is `updates` (keep me posted) or `involved` (get involved, with one or more `roles`).
- Submitting again with the same email updates the row.
- An `updates` submission never downgrades someone who has already asked to get involved.
- A hidden honeypot field silently drops bot submissions.

## Letter art

Each world's letter layer is rendered ahead of time by `mindscapes4/tools/render.cjs` (see `mindscapes4/README.md`), then `python3 mindscapes4/build.py` makes the half-size phone copies. Copy `mindscapes4/art/*.webp` into `public/art/` afterwards.

## World videos

The homepage's background is a pre-rendered video rather than a live canvas, so browsers only decode video (in hardware) instead of redrawing the scene every frame.

```sh
python3 marketing/video/render.py   # needs Google Chrome, ffmpeg, Pillow and numpy; ~1 minute
```

This grades each world, adds the slow drift and the glitch transitions, and writes landscape and portrait MP4s plus posters to `public/video/` and the segment timings to `src/data/video-timeline.json`. Each visit starts on a random world; ↻ jumps to the next transition.

## Instagram ads

```sh
./marketing/ads/render.sh
```

Renders feed (1080×1350) and story (1080×1920) versions of each ad into `marketing/ads/out/` using headless Chrome. The template is `marketing/ads/ad.html`; the variant, size and world are chosen with `?v=brand|pitch|roles&s=feed|story&w=<world>`.

## Font licences

- **Chapbook** (Feòrag) is licensed CC BY-NC-SA 2.0 (see `fonts/chapbook/About-Chapbook.pdf`). The author allows commercial *use* without asking, but commercial *redistribution*, including on a website with paid advertising, needs her permission (feorag@antipope.org). Self-hosting it on a non-commercial site with no ads is allowed with credit and a link to the licence.
- **Heritage Display** (Daniel Schriër): Megan's notes say non-profit / display use; not yet checked against the original licence. The site only ships the title as drawn SVG paths, not the font file.
- **Courier Prime** (letter art, rendered ahead of time), **JetBrains Mono** and **Absans** (Collletttivo; `fonts/absans/LICENSE.txt`) are under the SIL Open Font License.

## Deploying

Pushing to `main` deploys via Vercel. The page is prerendered; only `/api/interest` runs as a serverless function.
