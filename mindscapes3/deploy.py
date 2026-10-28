# Copies the built page, the world images and their letter layers to mains.in.net/mindscapes, wrapped as a standalone page
# (the artifact host adds the doctype and head itself; a normal web server doesn't).
import pathlib, shutil
here = pathlib.Path(__file__).parent
dest = pathlib.Path("/var/www/arg/mains.in.net/mindscapes3")
for d in ("art", "worlds"):
    (dest / d).mkdir(parents=True, exist_ok=True)
    for old in (dest / d).glob("*.webp"):
        old.unlink()
head = ('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n')
(dest / "index.html").write_text(head + (here / "index.html").read_text() + "\n</html>\n")
for d in ("art", "worlds"):
    for f in sorted((here / d).glob("*.webp")):
        shutil.copy2(f, dest / d / f.name)
print("deployed to", dest)
