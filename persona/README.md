# persona/

Builds `public/persona/`: **Persona Geology**, the companion site to the post, and its
wiki at `public/persona/wiki/`. Served at `/persona/` and `/persona/wiki/`. Nothing on
the landing page links to it.

```sh
persona/build.sh      # rebuilds both, then finish.py checks the output
```

The builders live in `~/projects/persona-curvature` and read its analysis files,
so this only runs on the machine that has that tree. The output is committed.

- Companion: `qwen35/companion/build_companion.py --theme mindscapes`. The page
  content and every number come from the same builder as the original site. The theme
  in `qwen35/companion/mindscapes.py` re-dresses each page: each section keeps a
  one-line caption and its figures and tables on a white plate, and the
  rest of the generated text moves into a closed `[ + notes ]`. Captions are
  hand-written and carry no measured results (only design counts such as 134 and the
  conventional 0.85 bar); every measured number is generated from its file.
- Wiki: `wiki/tools/build_mindscapes.py`. It leaves out the conversation transcripts,
  the spend pages, the process lessons, the post draft and the agent log, and links
  to those pages render as plain text. Wiki pages carry `noindex`.
- `finish.py` turns any remaining link to an unbuilt page into text, and fails the
  build if a server hostname, a home-directory path or the old review page is still
  in the output.

Type: Chapbook (body), JetBrains Mono (labels) and Inter (inside figures), as on the
landing page; see the font licences in the main README.
