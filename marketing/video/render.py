"""Render the homepage world slideshow as looping videos (landscape + portrait).

The site plays these instead of animating a canvas, so the browser only has to decode video (hardware-accelerated)
rather than redraw the scene every frame. Each world is graded with the site's look (radial tint + bloom) by
grade.html in headless Chrome, then this script adds the slow drift and the glitch transitions and encodes with
ffmpeg. Scanlines and grain stay as static page overlays: baked in, they'd make every frame different and bloat the file.

Outputs:
  public/video/worlds-{landscape,portrait}.mp4
  public/video/poster-{landscape,portrait}-{segment}.webp   first frame of each segment (start-of-visit poster)
  src/data/video-timeline.json                              segment timings for syncing names and glitch effects

Usage: python3 marketing/video/render.py   (needs Google Chrome, ffmpeg, Pillow, numpy)
"""

import json
import math
import random
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
CACHE = HERE / 'build'
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'

# Same worlds as src/pages/index.astro: d = landscape source, m = portrait source.
WORLDS = [
    dict(d='a01', m='b01', name='The Salt Pilgrimage', tint='e39a4c', shade='2a1236', k=0.55),
    dict(d='a02', m='b02', name='Library Archipelago', tint='2a35e0', shade='080c5a', k=0.9),
    dict(d='b03', m='a03', name='The Lantern Observatory', tint='35d6b4', shade='04211f', k=0.7),
    dict(d='b04', m='a04', name='Orchard Ring', tint='e9c35c', shade='2b1a05', k=0.6),
    dict(d='a06', m='b06', name='Vitrine', tint='ff7a9c', shade='2a0a22', k=0.6),
    dict(d='a07', m='b07', name='The Drowned Choir', tint='a4e86e', shade='0b1d0c', k=0.85),
    dict(d='a08', m='b08', name='Stiltwater', tint='ff6a32', shade='1e0806', k=0.6),
]

FPS = 24
GLITCH = 1.1            # seconds per transition
GLITCH_STEP = 0.055     # glitch randomness changes this often
DRIFT = 20.0            # seconds for a world's full drift/zoom
SEED = 7

ORIENTATIONS = {
    # name: (output size, graded render size — larger, so zooming in never upsamples)
    'landscape': ((1280, 720), (1600, 900), 'd'),
    'portrait': ((720, 1280), (900, 1600), 'm'),
}


def timeline():
    rng = random.Random(SEED)
    order = list(range(len(WORLDS)))
    rng.shuffle(order)
    segments, t = [], 0.0
    for i in order:
        hold = round(rng.uniform(9.5, 13.0), 2)
        segments.append(dict(world=i, start=round(t, 3), glitchAt=round(t + hold, 3), end=round(t + hold + GLITCH, 3)))
        t += hold + GLITCH
    return segments, round(t, 3)


def grade(world, orient):
    (_, _), (rw, rh), key = ORIENTATIONS[orient]
    w = WORLDS[world]
    out = CACHE / f'{orient}-{w[key]}.png'
    if not out.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        url = (HERE / 'grade.html').as_uri() + f'?img={w[key]}&tint={w["tint"]}&shade={w["shade"]}&k={w["k"]}'
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files',
                        '--force-device-scale-factor=1', f'--window-size={rw},{rh}', '--virtual-time-budget=5000',
                        f'--screenshot={out}', url], check=True, capture_output=True)
    return Image.open(out).convert('RGB')


def drifted(graded, world, age, out_size):
    """The graded world with its slow drift-and-zoom at `age` (0..1), as on the site."""
    rw, rh = graded.size
    s = 1.03 + 0.07 * age
    dx = (1 if world % 2 else -1) * age * rw * 0.012
    dy = -age * rh * 0.01
    cx, cy = rw / 2, rh / 2
    left, top = cx + (0 - cx - dx) / s, cy + (0 - cy - dy) / s
    box = (left, top, left + rw / s, top + rh / s)
    return graded.resize(out_size, Image.BICUBIC, box=box)


def hex_rgb(h):
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], dtype=np.float32) / 255


def glitch_frame(A, B, Ai, Bi, t, seg_index, out_size):
    """One frame of the transition from A to B at progress t (0..1); mirrors glitchFrame in the old canvas renderer."""
    W, H = out_size
    k = math.sin(math.pi * t) ** 0.6
    bucket = int(t * GLITCH / GLITCH_STEP)
    r = random.Random(seg_index * 100003 + bucket).random

    base = A if (t < 0.5) != (r() < 0.12 * k) else B
    bs = max(1, round(k * k * 42 * (0.6 + r() * 0.8)))
    if bs > 2:
        small = base.resize((max(1, math.ceil(W / bs)), max(1, math.ceil(H / bs))), Image.BILINEAR)
        frame = np.asarray(small.resize((W, H), Image.NEAREST), dtype=np.float32) / 255
    else:
        frame = np.asarray(base, dtype=np.float32) / 255
    a, b = np.asarray(A, dtype=np.float32) / 255, np.asarray(B, dtype=np.float32) / 255

    # Horizontal slice displacement.
    for _ in range(int(3 + k * 22)):
        y = int(r() * H)
        h = int(2 + r() * H * 0.07 * k)
        src = a if r() < 0.5 else b
        dx = int((r() - 0.5) * W * 0.18 * k)
        y1 = min(H, y + h)
        if dx >= 0:
            frame[y:y1, dx:] = src[y:y1, :W - dx]
        else:
            frame[y:y1, :W + dx] = src[y:y1, -dx:]

    # Tinted scan bands (screen blend at 30%) and the odd white line.
    for _ in range(int(k * 6)):
        col = hex_rgb(WORLDS[Ai if r() < 0.5 else Bi]['tint'])
        y = int(r() * H)
        y1 = min(H, y + int(1 + r() * 24 * k))
        band = frame[y:y1]
        frame[y:y1] = band * 0.7 + (1 - (1 - band) * (1 - col)) * 0.3
    if r() < 0.25 * k:
        y = int(r() * H)
        frame[y:y + 1] = frame[y:y + 1] * 0.3 + 0.7
    return frame


def to_bytes(frame):
    return (np.clip(frame, 0, 1) * 255).astype(np.uint8)


def render(orient, segments, duration):
    out_size, _, _ = ORIENTATIONS[orient]
    W, H = out_size
    graded = {i: grade(i, orient) for i in {s['world'] for s in segments}}
    out_dir = ROOT / 'public' / 'video'
    out_dir.mkdir(parents=True, exist_ok=True)
    mp4 = out_dir / f'worlds-{orient}.mp4'
    ff = subprocess.Popen(
        ['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS),
         '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-pix_fmt', 'yuv420p', '-g', str(FPS * 2),
         '-movflags', '+faststart', '-an', str(mp4)],
        stdin=subprocess.PIPE)

    total = round(duration * FPS)
    for f in range(total):
        t = f / FPS
        si = next(i for i, s in enumerate(segments) if f < round(s['end'] * FPS) or i == len(segments) - 1)
        seg = segments[si]
        world = seg['world']
        if f < round(seg['glitchAt'] * FPS):
            frame = np.asarray(drifted(graded[world], world, (t - seg['start']) / DRIFT, out_size), dtype=np.float32) / 255
            if f == round(seg['start'] * FPS):
                poster = Image.fromarray(to_bytes(frame))
                poster.save(out_dir / f'poster-{orient}-{si}.webp', quality=80)
        else:
            nxt = segments[(si + 1) % len(segments)]['world']
            A = drifted(graded[world], world, (seg['glitchAt'] - seg['start']) / DRIFT, out_size)
            B = drifted(graded[nxt], nxt, 0, out_size)
            frame = glitch_frame(A, B, world, nxt, max(0.0, min(0.999, (t - seg['glitchAt']) / GLITCH)), si, out_size)
        ff.stdin.write(to_bytes(frame).tobytes())
    ff.stdin.close()
    ff.wait()
    print(f'{mp4.relative_to(ROOT)}: {mp4.stat().st_size / 1e6:.1f} MB, {total} frames')


def main():
    segments, duration = timeline()
    # Snap segment boundaries to whole frames so the page's timings match the video exactly.
    for s in segments:
        for key in ('start', 'glitchAt', 'end'):
            s[key] = round(round(s[key] * FPS) / FPS, 4)
    duration = segments[-1]['end']
    for orient in ORIENTATIONS:
        render(orient, segments, duration)
    data = dict(duration=duration, glitch=GLITCH, segments=[
        dict(name=WORLDS[s['world']]['name'], tint='#' + WORLDS[s['world']]['tint'], **s) for s in segments])
    (ROOT / 'src' / 'data').mkdir(exist_ok=True)
    (ROOT / 'src' / 'data' / 'video-timeline.json').write_text(json.dumps(data, indent=2) + '\n')
    print('src/data/video-timeline.json written')


if __name__ == '__main__':
    main()
