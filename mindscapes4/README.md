# Mindscapes prototypes (3 and 4)

Standalone scroll prototypes for the landing page, separate from the Astro site in this repo:
seven world images in windows, each overlaid with pre-rendered letter art that spills past its
edges. Phone-first.

- `mindscapes3/` — upright pictures in tilted, vignetted cutouts; grid letter art; woodcut eye ornament.
- `mindscapes4/` — camera-viewfinder windows: white frame lines, film grain, vertical parallax, letters drifting against the picture.
- `fonts/` — Chapbook (body), Courier Prime Bold (the letter art), and the edited Heritage Display title (`heritage-display/mindscapes-title.svg`, built by `make_mindscapes_font.py`).

Each prototype folder has the same layout:

- `index.src.html` — the page source, with font placeholders.
- `build.py` — inlines the fonts and the title drawing into `index.html` (the deployable page, git-ignored) and writes half-size `art/*.m.webp` copies for phones. Needs Python 3 with Pillow.
- `deploy.py` — copies `index.html`, `art/` and `worlds/` to a web root (edit the path at the top).
- `tools/render.cjs` — renders the letter art for every world (or the ones named on the command line) into `art/`. Needs Node with Playwright on `NODE_PATH`. Run it after changing `tools/text-art.js` or a world's zoom, anchor or size.
- `tools/beams.cjs` — finds the brightest edge stretches of each picture (`tools/beams.json`).
- `worlds/` — the source pictures; `art/` — the rendered letter layers (committed, so a clone is deployable without re-rendering).

```
cd mindscapes4
NODE_PATH=/path/to/node_modules node tools/render.cjs   # only if the art needs re-rendering
python3 build.py
python3 deploy.py
```

Font licences: Heritage Display (Daniel Schriër) is for non-profit / display use; Chapbook (Feòrag) is
CC BY-NC-SA, with the author's permission for commercial use but not commercial redistribution.
Keep the repo private, or drop the font files before making it public.
