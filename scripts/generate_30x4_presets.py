#!/usr/bin/env python3
"""
Generate 30 high-coverage multi-dimensional 3D blind-box figurines (17 female + 13 male),
each with 4 consistent poses:
  - idle     (waving hello)
  - cute     (hugging glossy 3D pink heart + sparkly blush, for cute/pretty wishes)
  - progress (energetic raised fist hop, for progress/health wishes)
  - rich     (cool mini sunglasses + gold ingot & red packet, for rich/2027 party wishes)
Plus smooth hair alpha masks for real-time photo hair-color tinting (bald models skip hair recoloring).
"""
import concurrent.futures
import json
import os
import subprocess
import sys
import threading
import time
from PIL import Image, ImageFilter

ROOT = "/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5"
RAW_DIR = os.path.join(ROOT, "assets", "presets30")
LEGACY_DIR = os.path.join(ROOT, "assets", "presets")
OUT_DIR = os.path.join(ROOT, "public", "assets", "presets")
HELPER = "/Users/kakabei/.codex/skills/imagegen/scripts/run_active_provider_imagegen.sh"

os.makedirs(RAW_DIR, exist_ok=True)
os.makedirs(OUT_DIR, exist_ok=True)

STYLE_PREFIX = (
    "An ultra-cute 3D chibi anime mini figurine character (POP MART blind-box toy aesthetic, "
    "2-head-tall, big round head, tiny chubby body, soft matte vinyl-clay texture, gentle warm studio rim lighting). "
)
STYLE_SUFFIX = (
    " Big bright glossy anime eyes, subtle peachy rosy cheeks, warm happy friendly smile. "
    "Full-body front standing pose waving one tiny hand hello. "
    "Generous transparent margin on all sides, pure transparent background, no floor shadow, no pedestal, no text."
)

# 30 high-coverage multi-dimensional figurines (17 Female + 13 Male)
CATALOG = [
    # ===== FEMALE (17) =====
    # Long Straight (3)
    {"id": "f_ls_b_01",    "label": "长直发红围巾", "gender": "female", "hair": "long_straight", "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream cable-knit sweater with a festive red scarf, warm beige mini skirt, cream shoes"},
    {"id": "f_ls_nb_01",   "label": "中分长直发",   "gender": "female", "hair": "long_straight", "bangs": False, "glasses": False, "scarf": False, "outfit": "soft coral-red knit cardigan over cream top, white pleated skirt, cream loafers"},
    {"id": "f_ls_b_g1",    "label": "长直发圆眼镜", "gender": "female", "hair": "long_straight", "bangs": True,  "glasses": True,  "scarf": False, "outfit": "warm oatmeal turtleneck sweater, caramel mini skirt, cream mini boots"},

    # Long Wavy (3)
    {"id": "girl_long",    "label": "长卷发红围巾", "gender": "female", "hair": "long_wavy",     "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream knit sweater with a small festive coral-red New Year scarf, pleated cream skirt, chunky cream shoes"},
    {"id": "f_lw_nb_01",   "label": "大波浪无刘海", "gender": "female", "hair": "long_wavy",     "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist warm-white fleece jacket over blush top, cream skirt, mini boots"},
    {"id": "f_lw_nb_g1",   "label": "大波浪细眼镜", "gender": "female", "hair": "long_wavy",     "bangs": False, "glasses": True,  "scarf": True,  "outfit": "cozy cream sweatshirt with a soft pink knit scarf, beige skirt, chunky sneakers"},

    # Shoulder Length (3)
    {"id": "girl_glasses", "label": "齐肩发圆眼镜", "gender": "female", "hair": "shoulder",      "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy caramel-cream knit cardigan over white shirt, warm beige mini skirt, cream loafers"},
    {"id": "f_sh_b_01",    "label": "锁骨发红围巾", "gender": "female", "hair": "shoulder",      "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy ivory knit sweater with a festive red knit scarf, warm brown mini skirt, cream shoes"},
    {"id": "f_sh_nb_01",   "label": "偏分锁骨发",   "gender": "female", "hair": "shoulder",      "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist warm beige hoodie, cream pleated skirt, chunky white sneakers"},

    # Short Bob (3)
    {"id": "girl_bob",     "label": "波波短发元气", "gender": "female", "hair": "bob",           "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy cream-white sweatshirt and red pleated mini skirt, white chunky mini shoes"},
    {"id": "f_bob_b_01",   "label": "波波短发围巾", "gender": "female", "hair": "bob",           "bangs": True,  "glasses": False, "scarf": True,  "outfit": "warm cream knit sweater with a cozy coral-red scarf, beige mini skirt, cream shoes"},
    {"id": "f_bob_nb_g1",  "label": "无刘海短发镜", "gender": "female", "hair": "bob",           "bangs": False, "glasses": True,  "scarf": False, "outfit": "soft blush-pink knit cardigan over white tee, cream mini skirt, cream loafers"},

    # Ultra-Short Pixie (2)
    {"id": "f_pixie_01",   "label": "酷萌超短发",   "gender": "female", "hair": "pixie",         "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy oversized cream hoodie, warm khaki mini shorts, chunky cream sneakers"},
    {"id": "f_pixie_02",   "label": "短发红围巾",   "gender": "female", "hair": "pixie",         "bangs": False, "glasses": True,  "scarf": True,  "outfit": "minimalist caramel knit sweater with a cozy red scarf, cream trousers, cream sneakers"},

    # Buns & Ponytail (3)
    {"id": "girl_bun",     "label": "双丸子软萌",   "gender": "female", "hair": "bun_double",    "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy pastel peach-cream fluffy sweater, cream shorts, cute mini boots"},
    {"id": "f_bun_01",     "label": "高丸子红围巾", "gender": "female", "hair": "bun_single",    "bangs": False, "glasses": True,  "scarf": True,  "outfit": "cozy cream-white knit sweater with a festive red scarf, beige pleated skirt, cream shoes"},
    {"id": "f_pony_01",    "label": "高马尾活力",   "gender": "female", "hair": "ponytail",      "bangs": True,  "glasses": False, "scarf": True,  "outfit": "festive red-and-cream varsity knit sweater with a warm scarf, beige mini skirt, sneakers"},

    # ===== MALE (13) =====
    # Bald (2)
    {"id": "m_bald_01",    "label": "酷萌光头",     "gender": "male",   "hair": "bald",          "bangs": False, "glasses": False, "scarf": True,  "outfit": "cozy cream oversized hoodie with a festive red knit scarf, warm khaki mini pants, cream sneakers", "bald": True},
    {"id": "m_bald_g1",    "label": "光头圆眼镜",   "gender": "male",   "hair": "bald",          "bangs": False, "glasses": True,  "scarf": False, "outfit": "warm oatmeal knit sweater over white tee, brown mini trousers, white chunky sneakers", "bald": True},

    # Buzz Cut (2)
    {"id": "m_buzz_01",    "label": "精神寸头围巾", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": False, "scarf": True,  "outfit": "cozy ivory sweatshirt with a festive coral-red knit scarf, khaki pants, cream sneakers"},
    {"id": "m_buzz_g1",    "label": "寸头黑框眼镜", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": True,  "scarf": False, "outfit": "warm navy-blue knit pullover over white shirt collar, khaki pants, cream sneakers"},

    # Textured Bangs Short (3)
    {"id": "boy_sunny",    "label": "阳光碎盖围巾", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream-white oversized hoodie with a tiny festive red New Year knit scarf, khaki pants, cream sneakers"},
    {"id": "boy_glasses",  "label": "斯文碎盖眼镜", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy warm oatmeal knit sweater with a tiny festive red collar accent, warm brown mini trousers, cream sneakers"},
    {"id": "m_sb_01",      "label": "清爽碎盖毛衣", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": False, "scarf": False, "outfit": "festive soft brick-red knit crewneck sweater over white tee, warm beige pants, white sneakers"},

    # Comma / Side-part No-Bangs (3)
    {"id": "m_comma_01",   "label": "微分刘海围巾", "gender": "male",   "hair": "comma_bangs",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "warm camel wool coat over white sweater with a coral-red scarf, beige pants, cream sneakers"},
    {"id": "m_nb_01",      "label": "露额侧分夹克", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": False, "scarf": False, "outfit": "warm caramel corduroy overshirt over cream tee, khaki trousers, cream sneakers"},
    {"id": "m_nb_g1",      "label": "背头细框眼镜", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": True,  "scarf": True,  "outfit": "cozy cream cable-knit sweater with a plaid scarf, warm brown trousers, cream sneakers"},

    # Curly & Medium-Long Male (3)
    {"id": "m_curly_01",   "label": "蓬松卷毛围巾", "gender": "male",   "hair": "short_curly",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream-apricot hoodie with a festive red knit scarf, khaki pants, cream sneakers"},
    {"id": "m_curly_g1",   "label": "卷毛圆框眼镜", "gender": "male",   "hair": "short_curly",   "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy oatmeal knit vest over white shirt, caramel pants, cream sneakers"},
    {"id": "m_med_01",     "label": "文艺中长发",   "gender": "male",   "hair": "medium_art",    "bangs": False, "glasses": False, "scarf": True,  "outfit": "minimalist warm beige turtleneck and camel coat with a soft red scarf, dark beige pants, sneakers"},
]

assert len(CATALOG) == 30, f"Expected 30 items, got {len(CATALOG)}"

HAIR_DESC = {
    "long_straight": "long sleek straight hair flowing past shoulders",
    "long_wavy": "long soft wavy curled hair flowing past shoulders",
    "shoulder": "shoulder-length soft layered hair",
    "bob": "cute chin-length inward-curled bob haircut",
    "pixie": "chic neat ultra-short pixie haircut",
    "bun_single": "cute high single top hair bun with neat gathered hair",
    "bun_double": "cute double hair buns on top of head",
    "ponytail": "lively high ponytail hair",
    "bald": "adorable smooth cute bald head with zero hair and soft glossy vinyl shine",
    "buzz": "ultra-short neat military buzz crew cut hair hugging the scalp",
    "short_bangs": "fluffy textured short boyish haircut with soft bangs",
    "comma_bangs": "trendy parted comma-bangs short haircut",
    "short_nobangs": "neat styled side-parted slicked-back short hair showing forehead clearly with no bangs",
    "short_curly": "fluffy wool-curl short wavy hair",
    "medium_art": "artistic fluffy ear-length medium-long wavy hair",
}

POSE_EDIT_PROMPTS = {
    "cute": (
        "Keep the EXACT same 3D chibi anime mini figurine character from the reference image: "
        "exact same face, hairstyle, hair color, glasses (if any), outfit, scarf (if any), shoes, 2-head-tall proportions, and centered full-body scale. "
        "Change ONLY the pose and expression to an irresistibly cute blushing reaction: "
        "eyes curved into sweet happy crescent smiles, glowing rosy cheeks with tiny sparkles, "
        "hugging a plump glossy 3D pastel-pink plush heart tightly against the chest with both tiny hands, tilting head adorably. "
        "Transparent background, no floor shadow, no text, full body centered cleanly."
    ),
    "progress": (
        "Keep the EXACT same 3D chibi anime mini figurine character from the reference image: "
        "exact same face, hairstyle, hair color, glasses (if any), outfit, scarf (if any), shoes, 2-head-tall proportions, and centered full-body scale. "
        "Change ONLY the pose and expression to an energetic cheering reaction: "
        "raising one tiny clenched fist high up enthusiastically in a fighting/cheering gesture, other hand on hip, "
        "one tiny foot playfully lifted in a joyful hop, bright sparkling confident eyes, big happy beaming smile. "
        "Transparent background, no floor shadow, no text, full body centered cleanly."
    ),
    "rich": (
        "Keep the EXACT same 3D chibi anime mini figurine character from the reference image: "
        "exact same face, hairstyle, hair color, outfit, scarf (if any), shoes, 2-head-tall proportions, and centered full-body scale. "
        "Change ONLY the pose, expression, and props to a playful lucky fortune celebration: "
        "wearing cool miniature glossy gold-rimmed sunglasses resting playfully on the nose, "
        "hugging a plump glossy 3D golden yuanbao ingot and a tiny festive red luck envelope against the tummy with both little hands, cheeky proud happy grin. "
        "Transparent background, no floor shadow, no text, full body centered cleanly."
    ),
}

catalog_lock = threading.Lock()

def build_idle_prompt(item):
    who = "Sweet cute young girl" if item["gender"] == "female" else "Cute friendly young boy"
    hair_phrase = HAIR_DESC[item["hair"]]
    if item.get("bald"):
        hair_full = hair_phrase
    else:
        bang_phrase = "with soft wispy bangs" if item["bangs"] else "with no bangs showing forehead clearly"
        hair_full = f"light neutral warm milk-tea taupe-brown {hair_phrase} {bang_phrase}"
    glasses_phrase = (
        ", wearing stylish dainty thin round glasses"
        if item["glasses"]
        else ", not wearing glasses"
    )
    return (
        f"{STYLE_PREFIX}{who} with {hair_full}{glasses_phrase}, "
        f"wearing a {item['outfit']}.{STYLE_SUFFIX}"
    )

def make_hair_mask(rgba_img: Image.Image, is_bald: bool) -> Image.Image:
    w, h = rgba_img.size
    mask = Image.new("L", (w, h), 0)
    if is_bald:
        return mask

    px = rgba_img.load()
    mpx = mask.load()

    for y in range(55, 555):
        for x in range(85, 555):
            r, g, b, a = px[x, y]
            if a < 80:
                continue
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / max(1, mx)
            lum = 0.299 * r + 0.587 * g + 0.114 * b

            if lum > 205:
                continue
            if r > 155 and (r - g) > 58:
                continue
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
    webp_out = os.path.join(OUT_DIR, f"{fid}{suffix}.webp")
    png_out = os.path.join(OUT_DIR, f"{fid}{suffix}.png")
    mask_out = os.path.join(OUT_DIR, f"{fid}{suffix}_hairmask.png")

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

    mask = make_hair_mask(canvas, is_bald)
    mask.save(mask_out, "PNG", optimize=True)

    if pose == "idle":
        icon_out = os.path.join(OUT_DIR, f"{fid}_icon.png")
        bg = Image.new("RGBA", (512, 512), (255, 245, 236, 255))
        icon = resized.copy()
        icon.thumbnail((460, 460), Image.Resampling.LANCZOS)
        bg.paste(icon, ((512 - icon.width) // 2, (512 - icon.height) // 2 + 12), icon)
        bg.convert("RGB").save(icon_out, "PNG", optimize=True)

def run_cmd_with_retry(cmd, out_path):
    last_err = None
    for attempt in range(1, 4):
        try:
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=140)
            if proc.returncode == 0 and os.path.exists(out_path) and os.path.getsize(out_path) > 40000:
                return True, None
            last_err = proc.stderr or proc.stdout or f"exit {proc.returncode}"
        except Exception as exc:
            last_err = str(exc)
        time.sleep(2 * attempt)
    return False, (last_err or "unknown error")[:160]

def ensure_idle(item):
    fid = item["id"]
    raw_idle = os.path.join(RAW_DIR, f"{fid}_idle.png")
    legacy_idle = os.path.join(LEGACY_DIR, f"{fid}.png")
    if not (os.path.exists(raw_idle) and os.path.getsize(raw_idle) > 40000):
        if os.path.exists(legacy_idle) and os.path.getsize(legacy_idle) > 40000:
            with open(legacy_idle, "rb") as src, open(raw_idle, "wb") as dst:
                dst.write(src.read())
        else:
            cmd = [
                HELPER, "generate",
                "--model", "gpt-image-2.5-flare",
                "--size", "1024x1024",
                "--quality", "medium",
                "--background", "transparent",
                "--output-format", "png",
                "--force",
                "--out", raw_idle,
                "--prompt", build_idle_prompt(item),
            ]
            ok, err = run_cmd_with_retry(cmd, raw_idle)
            if not ok:
                return False, err

    normalize_pose(raw_idle, fid, "idle", bool(item.get("bald")))
    return True, raw_idle

def ensure_reaction_pose(item, idle_raw_path, pose):
    fid = item["id"]
    raw_pose = os.path.join(RAW_DIR, f"{fid}_{pose}.png")
    if not (os.path.exists(raw_pose) and os.path.getsize(raw_pose) > 40000):
        cmd = [
            HELPER, "edit",
            "--model", "gpt-image-2.5-flare",
            "--image", idle_raw_path,
            "--size", "1024x1024",
            "--quality", "medium",
            "--background", "transparent",
            "--output-format", "png",
            "--force",
            "--out", raw_pose,
            "--prompt", POSE_EDIT_PROMPTS[pose],
        ]
        ok, err = run_cmd_with_retry(cmd, raw_pose)
        if not ok:
            return False, err

    normalize_pose(raw_pose, fid, pose, bool(item.get("bald")))
    return True, "ok"

def write_catalog():
    with catalog_lock:
        entries = []
        for item in CATALOG:
            fid = item["id"]
            if not os.path.exists(os.path.join(OUT_DIR, f"{fid}.webp")):
                continue
            poses = {"idle": f"/assets/presets/{fid}.webp"}
            masks = {"idle": f"/assets/presets/{fid}_hairmask.png"}
            for p in ("cute", "progress", "rich"):
                p_webp = os.path.join(OUT_DIR, f"{fid}_{p}.webp")
                p_mask = os.path.join(OUT_DIR, f"{fid}_{p}_hairmask.png")
                poses[p] = f"/assets/presets/{fid}_{p}.webp" if os.path.exists(p_webp) else poses["idle"]
                masks[p] = f"/assets/presets/{fid}_{p}_hairmask.png" if os.path.exists(p_mask) else masks["idle"]

            entries.append({
                "id": fid,
                "label": item["label"],
                "gender": item["gender"],
                "hair": item["hair"],
                "bangs": bool(item["bangs"]),
                "glasses": bool(item["glasses"]),
                "scarf": bool(item["scarf"]),
                "bald": bool(item.get("bald")),
                "webp": poses["idle"],
                "png": f"/assets/presets/{fid}.png",
                "icon": f"/assets/presets/{fid}_icon.png",
                "hairMask": masks["idle"],
                "poses": poses,
                "hairMasks": masks,
            })
        cat_path = os.path.join(OUT_DIR, "catalog.json")
        tmp_path = cat_path + ".tmp"
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(entries, f, ensure_ascii=False, indent=2)
        os.replace(tmp_path, cat_path)
        full_4 = sum(1 for e in entries if e["poses"]["rich"] != e["poses"]["idle"])
        print(f"[CATALOG] {len(entries)}/30 idle ready | {full_4}/30 full 4-pose ready", flush=True)

def main():
    t0 = time.time()
    print("=== Stage 1: Ensuring 30 base idle figurines ===", flush=True)
    idle_paths = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        fut_map = {ex.submit(ensure_idle, item): item for item in CATALOG}
        for fut in concurrent.futures.as_completed(fut_map):
            item = fut_map[fut]
            ok, res = fut.result()
            if ok:
                idle_paths[item["id"]] = res
                print(f"[IDLE OK {len(idle_paths):02d}/30] {item['id']}", flush=True)
                if len(idle_paths) % 5 == 0:
                    write_catalog()
            else:
                print(f"[IDLE FAIL] {item['id']}: {res}", flush=True)
    write_catalog()

    print("=== Stage 2: Generating 3 consistent reaction poses per figurine (90 images) ===", flush=True)
    tasks = []
    for item in CATALOG:
        if item["id"] in idle_paths:
            for pose in ("cute", "progress", "rich"):
                tasks.append((item, idle_paths[item["id"]], pose))

    done = 0
    fails = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as ex:
        fut_map = {ex.submit(ensure_reaction_pose, it, ip, ps): (it["id"], ps) for (it, ip, ps) in tasks}
        for fut in concurrent.futures.as_completed(fut_map):
            fid, ps = fut_map[fut]
            ok, msg = fut.result()
            if ok:
                done += 1
                print(f"[POSE OK {done:02d}/{len(tasks)}] {fid}_{ps}", flush=True)
                if done % 6 == 0:
                    write_catalog()
            else:
                fails += 1
                print(f"[POSE FAIL] {fid}_{ps}: {msg}", flush=True)

    write_catalog()
    print(f"ALL DONE in {time.time() - t0:.1f}s | poses ok={done}/{len(tasks)}, fails={fails}", flush=True)
    if fails > 0:
        sys.exit(1)

if __name__ == "__main__":
    main()
