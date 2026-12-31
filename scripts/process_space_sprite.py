#!/usr/bin/env python3
"""
Helper for custom user spaces in Baby Carmen 2027 Blessing H5:
- prepare-source <in_path> <out_png>: validates & normalizes uploaded user photo to clean RGB PNG (max 1024px)
- normalize-sprite <in_png> <out_webp> <out_png> [--pose party]: trims alpha & bottom-aligns to 640x760
- make-share-icon <in_sprite_png> <out_icon_png>: generates warm festive 512x512 share-icon.png for OG/WeChat
"""
import os
import sys
from PIL import Image, ImageDraw, ImageOps


def trim_alpha(img: Image.Image, threshold: int = 8) -> Image.Image:
    rgba = img.convert("RGBA")
    alpha = rgba.split()[3]
    mask = alpha.point(lambda p: 255 if p > threshold else 0)
    bbox = mask.getbbox()
    if not bbox:
        return rgba
    return rgba.crop(bbox)


def cmd_prepare_source(in_path: str, out_png: str) -> None:
    with Image.open(in_path) as raw:
        im = ImageOps.exif_transpose(raw)
        if im.mode not in ("RGB", "RGBA"):
            im = im.convert("RGB")
        max_dim = 1024
        if max(im.width, im.height) > max_dim:
            im.thumbnail((max_dim, max_dim), Image.Resampling.LANCZOS)
        os.makedirs(os.path.dirname(out_png), exist_ok=True)
        im.save(out_png, "PNG", optimize=True)


def cmd_normalize_sprite(in_png: str, out_webp: str, out_png: str, pose: str = "idle") -> None:
    canvas_w, canvas_h = 640, 760
    with Image.open(in_png) as raw:
        im = trim_alpha(raw)
        target_h = 680 if pose in ("party", "pretty") else 640
        scale = min((canvas_w - 40) / max(1, im.width), target_h / max(1, im.height))
        new_w = max(1, int(round(im.width * scale)))
        new_h = max(1, int(round(im.height * scale)))
        resized = im.resize((new_w, new_h), Image.Resampling.LANCZOS)

        canvas = Image.new("RGBA", (canvas_w, canvas_h), (0, 0, 0, 0))
        x = (canvas_w - new_w) // 2
        bottom_pad = 36 if pose == "party" else 24
        y = canvas_h - new_h - bottom_pad
        canvas.paste(resized, (x, max(12, y)), resized)

        os.makedirs(os.path.dirname(out_webp), exist_ok=True)
        os.makedirs(os.path.dirname(out_png), exist_ok=True)
        canvas.save(out_webp, "WEBP", quality=90, method=6)
        canvas.save(out_png, "PNG", optimize=True)


def cmd_make_share_icon(in_sprite_png: str, out_icon_png: str) -> None:
    size = 512
    # Warm festive cream gradient background matching H5 aesthetic
    bg = Image.new("RGBA", (size, size), (255, 248, 240, 255))
    draw = ImageDraw.Draw(bg)
    top_rgb = (255, 252, 247)
    bot_rgb = (255, 232, 218)
    for y in range(size):
        t = y / (size - 1)
        r = int(top_rgb[0] + (bot_rgb[0] - top_rgb[0]) * t)
        g = int(top_rgb[1] + (bot_rgb[1] - top_rgb[1]) * t)
        b = int(top_rgb[2] + (bot_rgb[2] - top_rgb[2]) * t)
        draw.line([(0, y), (size, y)], fill=(r, g, b, 255))

    # Soft central warm halo
    halo = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    hdraw = ImageDraw.Draw(halo)
    for rad in range(210, 20, -10):
        alpha = int(12 * (1 - rad / 210))
        hdraw.ellipse(
            [size // 2 - rad, size // 2 - rad, size // 2 + rad, size // 2 + rad],
            fill=(255, 168, 152, alpha),
        )
    bg = Image.alpha_composite(bg, halo)

    with Image.open(in_sprite_png) as raw:
        sprite = trim_alpha(raw)
        max_h = 446
        max_w = 430
        scale = min(max_w / max(1, sprite.width), max_h / max(1, sprite.height))
        nw = max(1, int(round(sprite.width * scale)))
        nh = max(1, int(round(sprite.height * scale)))
        resized = sprite.resize((nw, nh), Image.Resampling.LANCZOS)
        x = (size - nw) // 2
        y = (size - nh) // 2 + 6
        bg.paste(resized, (x, max(12, y)), resized)

    os.makedirs(os.path.dirname(out_icon_png), exist_ok=True)
    bg.convert("RGB").save(out_icon_png, "PNG", optimize=True)


def main() -> None:
    if len(sys.argv) < 2:
        sys.exit(2)
    cmd = sys.argv[1]
    if cmd == "prepare-source" and len(sys.argv) >= 4:
        cmd_prepare_source(sys.argv[2], sys.argv[3])
    elif cmd == "normalize-sprite" and len(sys.argv) >= 5:
        pose = sys.argv[5] if len(sys.argv) >= 6 else "idle"
        cmd_normalize_sprite(sys.argv[2], sys.argv[3], sys.argv[4], pose)
    elif cmd == "make-share-icon" and len(sys.argv) >= 4:
        cmd_make_share_icon(sys.argv[2], sys.argv[3])
    else:
        sys.exit(2)


if __name__ == "__main__":
    main()
