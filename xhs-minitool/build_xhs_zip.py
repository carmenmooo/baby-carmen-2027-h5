#!/usr/bin/env python3
"""
Build a self-contained offline ZIP package (<= 10MB) for Xiaohongshu MiniTool (Builder Hub).
- Zero external network calls (100% sandbox-compliant)
- Uses local 3D mini figurine + offline hair-color tinting in Canvas + hold-to-wish 2027 interaction + 1:1 poster save
"""
import os
import shutil
import zipfile

ROOT = "/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5"
XHS_DIR = os.path.join(ROOT, "xhs-minitool")
DIST_DIR = os.path.join(XHS_DIR, "dist")
ZIP_PATH = os.path.join(ROOT, "output", "xhs-2027-blessing-minitool.zip")
PUBLIC_ASSETS = os.path.join(ROOT, "public", "assets")

os.makedirs(DIST_DIR, exist_ok=True)
os.makedirs(os.path.join(DIST_DIR, "assets"), exist_ok=True)

# Copy core festive charms + Baby Carmen 4 core poses (stays tiny: < 600KB total!)
CORE_FILES = [
    "baby_idle.webp",
    "baby_cute.webp",
    "baby_progress.webp",
    "baby_rich.webp",
    "baby_pretty.webp",
    "baby_party.webp",
    "charm_heart.webp",
    "charm_redpacket.webp",
    "charm_envelope.webp",
    "share-icon.png",
]
for f in CORE_FILES:
    src = os.path.join(PUBLIC_ASSETS, f)
    if os.path.exists(src):
        shutil.copy2(src, os.path.join(DIST_DIR, "assets", f))

# Also bundle a compact curated set of 12 diverse 3D presets (idle only, ~550KB total) so ZIP stays << 10MB
PRESET_SRC = os.path.join(PUBLIC_ASSETS, "presets")
PRESET_DST = os.path.join(DIST_DIR, "assets", "presets")
os.makedirs(PRESET_DST, exist_ok=True)
CURATED_12 = [
    "girl_long", "girl_bob", "girl_bun", "girl_glasses", "f_ls_b_01", "f_pixie_01",
    "boy_sunny", "boy_glasses", "m_bald_01", "m_buzz_01", "m_nb_01", "m_curly_01",
]
for pid in CURATED_12:
    for ext in (".webp", "_hairmask.png"):
        s = os.path.join(PRESET_SRC, pid + ext)
        if os.path.exists(s):
            shutil.copy2(s, os.path.join(PRESET_DST, pid + ext))

# Copy offline HTML + external CSS + classic JS (zero inline scripts/styles for Xiaohongshu validator)
for fn in ("index.html", "styles.css", "app.js"):
    shutil.copy2(os.path.join(XHS_DIR, fn), os.path.join(DIST_DIR, fn))

if os.path.exists(ZIP_PATH):
    os.remove(ZIP_PATH)

with zipfile.ZipFile(ZIP_PATH, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
    for folder, _, files in os.walk(DIST_DIR):
        for fn in files:
            if fn == ".DS_Store":
                continue
            full = os.path.join(folder, fn)
            rel = os.path.relpath(full, DIST_DIR)
            zf.write(full, rel)

size_mb = os.path.getsize(ZIP_PATH) / (1024 * 1024)
print(f"Built Xiaohongshu MiniTool ZIP: {ZIP_PATH} ({size_mb:.2f} MB / 10 MB limit)")
