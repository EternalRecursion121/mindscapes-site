# Inlines the Heritage Display, Chapbook and Chapbook Dingbats fonts into index.html (artifact CSP needs fonts as data URIs).
import base64, pathlib
here = pathlib.Path(__file__).parent
fonts = here.parent / "fonts"
b64 = lambda p: base64.b64encode((fonts / p).read_bytes()).decode()
src = (here / "index.src.html").read_text()
src = src.replace("__TITLE_SVG__", (fonts / "heritage-display/mindscapes-title.svg").read_text().strip())   # the drawn title
src = src.replace("__CHAPBOOK_WOFF2__", b64("chapbook/Chapbook-Regular.woff2"))
src = src.replace("__CHAPBOOK_DINGBATS_WOFF2__", b64("chapbook/Chapbook-Dingbats.woff2"))
src = src.replace("__BEAMS__", (here / "tools/beams.json").read_text())   # see tools/beams.cjs
(here / "index.html").write_text(src)

# half-size letter layers for phones (the page picks *.m.webp below 720px wide)
from PIL import Image
for f in sorted([*(here / "art").glob("*.text.webp"), *(here / "art").glob("*.edge.webp")]):
    im = Image.open(f)
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(f.with_name(f.stem + ".m.webp"), "WEBP", quality=82)
