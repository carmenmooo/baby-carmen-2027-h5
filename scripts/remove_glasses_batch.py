#!/usr/bin/env python3
"""
Remove eyeglasses cleanly from all 11 glasses-wearing presets across all 4 poses (44 images)
using 6 concurrent workers via kawen-imagegen edit (--model gpt-image-2.5-flare),
preserving exact face/hair/outfit/pose, re-normalizing to 640x760 RGBA/WEBP + hair mask + icon.
"""
import concurrent.futures
import json
import os
import subprocess
import time
from PIL import Image, ImageFilter

ROOT = "/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5"
PUBLIC_DIR = os.path.join(ROOT, "public")
PRESETS_DIR = os.path.join(PUBLIC_DIR, "assets", "presets")
CATALOG_PATH = os.path.join(PRESETS_DIR, "catalog.json")
WORK_DIR = os.path.join(ROOT, "assets", "noglasses_work")
BACKUP_DIR = os.path.join(WORK_DIR, "orig_backup")
IMAGEGEN_SH = "/Users/kakabei/.codex/skills/imagegen/scripts/run_active_provider_imagegen.sh"

os.makedirs(WORK_DIR, exist_ok=True)
os.makedirs(BACKUP_DIR, exist_ok=True)

GLASSES_IDS = [
    "f_ls_b_g1", "f_lw_nb_g1", "girl_glasses", "f_bob_nb_g1", "f_pixie_02", "f_bun_01",
    "m_bald_g1", "m_buzz_g1", "boy_glasses", "m_nb_g1", "m_curly_g1",
]

PROMPT = (
    "Edit this 3D chibi blind-box anime figurine: completely remove the eyeglasses from the character's face "
    "so both big sparkling brown eyes, eyebrows, nose, rosy cheeks, and eyelashes are completely clear and natural "
    "with NO glasses and NO frames at all. Keep EVERYTHING ELSE 100% identical: exact same hairstyle, hair color, "
    "facial expression, pose, hands, outfit, scarf, shoes, lighting, proportions, and pure transparent background."
)


def make_hair_mask(canvas: Image.Image, is_bald: bool) -> Image.Image:
    w, h = canvas.size
    mask = Image.new("L", (w, h), 0)
    if is_bald:
        return mask
    px = canvas.load()
    mpx = mask.load()
    for y in range(20, int(h * 0.72)):
        for x in range(40, w - 40):
            r, g, b, a = px[x, y]
            if a < 140:
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            mx, mn = max(r, g, b), min(r, g, b)
            sat = (mx - mn) / max(1, mx)
            if (210 <= x <= 430) and (250 <= y <= 405):
                if y > 292 or lum < 48:
                    continue
            if (r > 185 and g > 138 and b > 105 and (r - b) > 35):
                continue
            if (225 <= x <= 415) and (280 <= y <= 368):
                continue
            if y > 405 and (200 <= x <= 440):
                continue
            if y > 465 and (170 <= x <= 470):
                continue
            if 22 <= lum <= 188 and r >= g - 10 and g >= b - 14 and sat < 0.62:
                mpx[x, y] = 255
    mask = mask.filter(ImageFilter.MedianFilter(size=5))
    mask = mask.filter(ImageFilter.GaussianBlur(radius=2.2))
    return mask


def normalize_pose(raw_path: str, fid: str, pose: str, is_bald: bool):
    suffix = "" if pose == "idle" else f"_{pose}"
    webp_out = os.path.join(PRESETS_DIR, f"{fid}{suffix}.webp")
    png_out = os.path.join(PRESETS_DIR, f"{fid}{suffix}.png")
    mask_out = os.path.join(PRESETS_DIR, f"{fid}{suffix}_hairmask.png")

    im = Image.open(raw_path).convert("RGBA")
    alpha = im.split()[3]
    bbox = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    if bbox:
        im = im.crop(bbox)
    cw, ch = 640, 760
    scale = min((cw - 40) / im.width, 640 / im.height)
    nw, nh = max(1, int(round(im.width * scale))), max(1, int(round(im.height * scale)))
    resized = im.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    canvas.paste(resized, ((cw - nw) // 2, max(12, ch - nh - 24)), resized)

    canvas.save(webp_out, "WEBP", quality=88, method=6)
    canvas.save(png_out, "PNG", optimize=True)
    make_hair_mask(canvas, is_bald).save(mask_out, "PNG", optimize=True)

    if pose == "idle":
        icon_out = os.path.join(PRESETS_DIR, f"{fid}_icon.png")
        bg = Image.new("RGBA", (512, 512), (255, 245, 236, 255))
        icon = resized.copy()
        icon.thumbnail((460, 460), Image.Resampling.LANCZOS)
        bg.paste(icon, ((512 - icon.width) // 2, (512 - icon.height) // 2 + 12), icon)
        bg.convert("RGB").save(icon_out, "PNG", optimize=True)


def edit_one(task):
    pid, pose, is_bald, src_png = task
    raw_out = os.path.join(WORK_DIR, f"{pid}_{pose}_noglasses.png")
    if os.path.exists(raw_out) and os.path.getsize(raw_out) > 40000:
        normalize_pose(raw_out, pid, pose, is_bald)
        return (pid, pose, True, "cached")

    cmd = [
        IMAGEGEN_SH, "edit",
        "--model", "gpt-image-2.5-flare",
        "--image", src_png,
        "--size", "1024x1024",
        "--quality", "medium",
        "--background", "transparent",
        "--output-format", "png",
        "--force",
        "--out", raw_out,
        "--prompt", PROMPT,
    ]
    last_err = ""
    for attempt in range(1, 4):
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=140)
            if r.returncode == 0 and os.path.exists(raw_out) and os.path.getsize(raw_out) > 40000:
                normalize_pose(raw_out, pid, pose, is_bald)
                return (pid, pose, True, "ok")
            last_err = (r.stderr or r.stdout or f"exit {r.returncode}")[:180]
        except Exception as e:
            last_err = str(e)[:180]
        time.sleep(2 * attempt)
    return (pid, pose, False, last_err)


def main():
    t0 = time.time()
    catalog = json.load(open(CATALOG_PATH, "r", encoding="utf-8"))
    by_id = {p["id"]: p for p in catalog}

    stage1 = []
    stage2 = []
    for pid in GLASSES_IDS:
        p = by_id.get(pid)
        if not p:
            continue
        is_bald = bool(p.get("bald"))
        poses = p.get("poses", {"idle": p["webp"]})
        for pose in ("idle", "cute", "progress", "rich"):
            rel_webp = poses.get(pose)
            if not rel_webp:
                continue
            out_png = os.path.join(PUBLIC_DIR, rel_webp.lstrip("/").replace(".webp", ".png"))
            bak = os.path.join(BACKUP_DIR, os.path.basename(out_png))
            src = bak if os.path.exists(bak) else out_png
            if not os.path.exists(src):
                continue
            if not os.path.exists(bak):
                Image.open(out_png).save(bak)
            item = (pid, pose, is_bald, src)
            if pose == "idle":
                stage1.append(item)
            else:
                stage2.append(item)

    print(f"=== Stage 1: De-glassing {len(stage1)} idle poses ===", flush=True)
    ok1, fail = 0, 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for pid, pose, ok, msg in ex.map(edit_one, stage1):
            if ok:
                ok1 += 1
                print(f"[IDLE OK {ok1}/{len(stage1)}] {pid} ({msg})", flush=True)
            else:
                fail += 1
                print(f"[IDLE FAIL] {pid}: {msg}", flush=True)

    print(f"=== Stage 2: De-glassing {len(stage2)} reaction poses ===", flush=True)
    ok2 = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        for pid, pose, ok, msg in ex.map(edit_one, stage2):
            if ok:
                ok2 += 1
                print(f"[POSE OK {ok2}/{len(stage2)}] {pid}_{pose} ({msg})", flush=True)
            else:
                fail += 1
                print(f"[POSE FAIL] {pid}_{pose}: {msg}", flush=True)

    print(f"ALL DE-GLASS DONE in {time.time() - t0:.1f}s | idle={ok1}/{len(stage1)}, poses={ok2}/{len(stage2)}, fails={fail}", flush=True)


if __name__ == "__main__":
    main()
