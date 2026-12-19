# Figure style for Persona Geology on Mindscapes (shared by every figure script)

The figures sit directly on the site's grain ground (#141414), beside text in Absans. They are
saved with a transparent background, so the page shows through. They must look like they belong to that page, not like pasted matplotlib.

- Background: transparent (savefig transparent=True, WebP with alpha). Where a fill must hide what
  is behind it (hollow marks, the middle of a diverging map) use the ground, #141414 (BG).
- Ink #ECE8F1 for primary text and data that is "the thing"; dim #9A95A3 for tick labels,
  axis titles and secondary text; faint #6B6773 for de-emphasised data; hairline grid/axis
  rgba(236,232,241,0.35) at linewidth 0.8. No top/right spines; left/bottom spines hairline.
  No grid unless the original figure depends on it; then rgba(236,232,241,0.08).
- Type: JetBrains Mono for every label, tick and title. Panel titles uppercase, letter-tracked
  (spaced) at small size, e.g. "A / EIGENVALUES, 100 ADAPTERS PER ZOO". Axis titles uppercase
  small. Numbers in mono. Download the font once if needed:
  https://github.com/JetBrains/JetBrainsMono/raw/master/fonts/ttf/JetBrainsMono-Regular.ttf
  into persona/geology/figs/fonts/ and register it with matplotlib.font_manager.
- Factor hues (use exactly; Warmth/Agreeableness, Competence/Conscientiousness,
  Timidity/Emotional Stability, Arousal/Extraversion, Imagination/Intellect):
  coral #EF8463, pale blue #8FB0EE, lilac #B99AF2, amber #F2BE6A, teal #5CC9B1.
  Grey for "other": #6B6773. Primary series: ink #ECE8F1; secondary: coral #EF8463.
- Marks: filled circles with a thin black edge (0.6) so they separate on black; negatively
  keyed / hollow marks: black fill with coloured edge 1.2. Bars: colour at alpha 0.28 fill with
  a 1.1 edge of the same colour; hatched bars: hatch in ink at 0.5 alpha, edge hairline.
- Heatmaps: diverging map from coral (#EF8463) through black-ish #121216 to pale blue
  (#8FB0EE); annotations in ink; diagonal / highlighted cells outlined in ink 1.2.
- Lines 1.6; reference lines dashed in dim.
- Legends frameless, mono, small, dim text.
- Export: PNG at 2x then a WebP 1600px wide (quality 88) to
  /home/vibe12/projects/mindscapes-site/public/geology/figures/fig-NN.webp (overwrite), and keep
  the PNG at persona/geology/figs/out/fig-NN.png. Aspect ratio may follow the original figure.
- Fidelity: the figure must show the same data and the same panels as the original
  (the docx image), every number taken from the analysis files, never typed in. If a panel's
  data cannot be found, say so in your report; do not invent it.
