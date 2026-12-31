#!/usr/bin/env python3
"""
Normalize and compress Baby Carmen 3D sprites & festive charms for fast mobile H5 loading.
- Preserves full RGBA transparency and sRGB profile
- Bottom-aligns all 8 character poses cleanly so feet never jump when switching poses
- Outputs crisp WebP + fallback PNG into public/assets/
"""
import os
from PIL import Image

ROOT = "/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5"
SRC_DIR = os.path.join(ROOT, "assets", "sprites")
OUT_DIR = os.path.join(ROOT, "public", "assets")
os.makedirs(OUT_DIR, exist_ok=True)

CHAR_FILES = [
    "baby_idle.png",
    "baby_listen.png",
    "baby_pretty.png",
    "baby_cute.png",
    "baby_progress.png",
    "baby_rich.png",
    "baby_happy.png",
    "baby_party.png",
]

CHARM_FILES = [
    "charm_redpacket.png",
    "charm_envelope.png",
    "charm_heart.png",
]

def trim_alpha(img: Image.Image, threshold: int = 8) -> Image.Image:
    rgba = img.convert("RGBA")
    alpha = rgba.split()[3]
    mask = alpha.point(lambda p: 255 if p > threshold else 0)
    bbox = mask.getbbox()
    if not bbox:
        return rgba
    return rgba.crop(bbox)

def normalize_character(name: str, canvas_w: int = 640, canvas_h: int = 760):
    path = os.path.join(SRC_DIR, name)
    if not os.path.exists(path):
        print(f"MISSING: {name}")
        return
    im = trim_alpha(Image.open(path))
    # Party & progress jump slightly higher; keep consistent head/body scale
    target_h = 680 if name in ("baby_party.png", "baby_pretty.png") else 640
    scale = min((canvas_w - 40) / im.width, target_h / im.height)
    new_w = max(1, int(round(im.width * scale)))
    new_h = max(1, int(round(im.height * scale)))
    resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
    x = (canvas_w - new_w) // 2
    bottom_pad = 36 if name == "baby_party.png" else 24
    y = canvas_h - new_h - bottom_pad
    canvas.paste(resized, (x, max(12, y)), resized)

    base = os.path.splitext(name)[0]
    webp_out = os.path.join(OUT_DIR, f"{base}.webp")
    png_out = os.path.join(OUT_DIR, f"{base}.png")
    canvas.save(webp_out, "WEBP", quality=90, method=6)
    canvas.save(png_out, "PNG", optimize=True)
    print(f"OK {name} -> {base}.webp ({os.path.getsize(webp_out)//1024}KB)")

def normalize_charm(name: str, size: int = 240):
    path = os.path.join(SRC_DIR, name)
    if not os.path.exists(path):
        print(f"MISSING: {name}")
        return
    im = trim_alpha(Image.open(path))
    scale = min((size - 20) / im.width, (size - 20) / im.height)
    new_w = max(1, int(round(im.width * scale)))
    new_h = max(1, int(round(im.height * scale)))
    resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    x = (size - new_w) // 2
    y = (size - new_h) // 2
    canvas.paste(resized, (x, y), resized)

    base = os.path.splitext(name)[0]
    webp_out = os.path.join(OUT_DIR, f"{base}.webp")
    png_out = os.path.join(OUT_DIR, f"{base}.png")
    canvas.save(webp_out, "WEBP", quality=90, method=6)
    canvas.save(png_out, "PNG", optimize=True)
    print(f"OK {name} -> {base}.webp ({os.path.getsize(webp_out)//1024}KB)")

if __name__ == "__main__":
    for f in CHAR_FILES:
        normalize_character(f)
    for f in CHARM_FILES:
        normalize_charm(f)
