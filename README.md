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
  pages/index.astro            Landing page markup and styles
  pages/api/interest.ts        POST endpoint for the interest form
  components/InterestForm.astro  "Keep me posted" / "Get involved" dialog
  scripts/worldshow.ts         Canvas slideshow: world rendering, drift, glitch transitions
  scripts/look.ts              Backdrop treatment (tint shape, tint strength, lens)
  db/schema.ts                 Database table and the list of roles
  assets/worlds/               World art (a* landscape / b* portrait), optimised to WebP at build
marketing/ads/                 Instagram ad template, render script and rendered PNGs
```

## Common changes

**Add or edit a world** — add the landscape and portrait images to `src/assets/worlds/` and an entry to `defs` in `src/pages/index.astro` (name, tint colour, shade colour, tint amount `k`).

**Change the backdrop look** — edit `src/scripts/look.ts`. Tint can be `flat`, `gradient`, `radial` or `natural`; lens can be `none`, `chromatic`, `bloom` or `anamorphic`.

**Edit roles** — update `ROLES` in `src/db/schema.ts`. Each role's `description` appears under it in the form when non-empty. Role keys are stored in the database, so keep existing keys stable.

**Change the database schema** — edit `src/db/schema.ts`, then run `npm run db:push`.

## Interest form

Submissions go to the `interest` table, one row per email:

- `intent` is `updates` (keep me posted) or `involved` (get involved, with one or more `roles`).
- Submitting again with the same email updates the row.
- An `updates` submission never downgrades someone who has already asked to get involved.
- A hidden honeypot field silently drops bot submissions.

## Instagram ads

```sh
./marketing/ads/render.sh
```

Renders feed (1080×1350) and story (1080×1920) versions of each ad into `marketing/ads/out/` using headless Chrome. The template is `marketing/ads/ad.html`; the variant, size and world are chosen with `?v=brand|pitch|roles&s=feed|story&w=<world>`.

## Deploying

Pushing to `main` deploys via Vercel. The page is prerendered; only `/api/interest` runs as a serverless function.
