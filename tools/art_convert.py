#!/usr/bin/env python3
"""Asset pipeline: convert a generated image into an optimized WebP asset.

Usage:
  python3 tools/art_convert.py SRC DEST.webp [--size 420x630] [--circle] [--quality 82]

- Center-crops SRC to the target aspect ratio, resizes with LANCZOS, saves WebP.
- --circle: applies a soft circular alpha mask (for boss medallions / tags).
"""
import argparse
import os
import sys

from PIL import Image, ImageDraw, ImageFilter


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("dest")
    ap.add_argument("--size", default="420x630")
    ap.add_argument("--circle", action="store_true")
    ap.add_argument("--quality", type=int, default=82)
    a = ap.parse_args()

    w, h = (int(v) for v in a.size.lower().split("x"))
    img = Image.open(a.src).convert("RGBA")
    sw, sh = img.size
    target = w / h
    if sw / sh > target:  # too wide -> crop width
        nw = int(sh * target)
        x0 = (sw - nw) // 2
        img = img.crop((x0, 0, x0 + nw, sh))
    else:  # too tall -> crop height
        nh = int(sw / target)
        y0 = (sh - nh) // 2
        img = img.crop((0, y0, sw, y0 + nh))
    img = img.resize((w, h), Image.LANCZOS)

    if a.circle:
        ss = 4
        mask = Image.new("L", (w * ss, h * ss), 0)
        d = ImageDraw.Draw(mask)
        pad = int(min(w, h) * ss * 0.02)
        d.ellipse((pad, pad, w * ss - pad, h * ss - pad), fill=255)
        mask = mask.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(0.6))
        img.putalpha(mask)

    os.makedirs(os.path.dirname(os.path.abspath(a.dest)), exist_ok=True)
    img.save(a.dest, "WEBP", quality=a.quality, method=6)
    print(f"{a.dest} {os.path.getsize(a.dest)//1024}KB")
    return 0


if __name__ == "__main__":
    sys.exit(main())
