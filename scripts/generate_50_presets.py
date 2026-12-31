#!/usr/bin/env python3
"""
Batch-generate 50 multi-dimensional 3D chibi blind-box figurines (28 female + 22 male)
using the configured local kawen-imagegen helper (gpt-image-2.5-flare),
normalize to 640x760 transparent WebP/PNG + 512x512 share icons,
and generate accurate hair-region alpha masks (for real-time photo hair-color tinting).
"""
import concurrent.futures
import json
import os
import subprocess
import sys
import time
from PIL import Image, ImageFilter

ROOT = "/Users/kakabei/Documents/个人生活/Baby卡文2027祝福H5"
RAW_DIR = os.path.join(ROOT, "assets", "presets")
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

# 50 carefully balanced multi-dimensional profiles (28 female + 22 male)
# Hair base uses light warm taupe-brown / milk-tea brown so dynamic recoloring preserves realistic 3D shine!
CATALOG = [
    # ===== FEMALE (28) =====
    # Long Straight (6)
    {"id": "girl_long",     "label": "长卷发红围巾", "gender": "female", "hair": "long_wavy",     "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream knit sweater with a small festive coral-red New Year scarf, pleated cream skirt, chunky cream shoes"},
    {"id": "f_ls_b_01",     "label": "长直发红围巾", "gender": "female", "hair": "long_straight", "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream cable-knit sweater with a festive red scarf, warm beige mini skirt, cream shoes"},
    {"id": "f_ls_b_02",     "label": "长直发齐刘海", "gender": "female", "hair": "long_straight", "bangs": True,  "glasses": False, "scarf": False, "outfit": "soft cream-apricot knit cardigan over white blouse, pleated beige skirt, cream loafers"},
    {"id": "f_ls_b_g1",     "label": "长直发圆眼镜", "gender": "female", "hair": "long_straight", "bangs": True,  "glasses": True,  "scarf": False, "outfit": "warm oatmeal turtleneck sweater, caramel mini skirt, cream mini boots"},
    {"id": "f_ls_nb_01",    "label": "中分长直发",   "gender": "female", "hair": "long_straight", "bangs": False, "glasses": False, "scarf": True,  "outfit": "soft camel wool coat with a cozy warm-red scarf, cream skirt, white chunky shoes"},
    {"id": "f_ls_nb_02",    "label": "偏分长直发",   "gender": "female", "hair": "long_straight", "bangs": False, "glasses": False, "scarf": False, "outfit": "festive soft coral-red knit cardigan over cream top, white pleated skirt, cream shoes"},
    {"id": "f_ls_nb_g1",    "label": "中分长直眼镜", "gender": "female", "hair": "long_straight", "bangs": False, "glasses": True,  "scarf": True,  "outfit": "cream knit top with a plaid caramel-red scarf, beige mini skirt, cream loafers"},

    # Long Wavy (5 more -> 6 total with girl_long)
    {"id": "f_lw_b_02",     "label": "长卷发甜美衫", "gender": "female", "hair": "long_wavy",     "bangs": True,  "glasses": False, "scarf": False, "outfit": "pastel peach-cream fluffy sweater with delicate lace collar, cream mini skirt, cream shoes"},
    {"id": "f_lw_b_g1",     "label": "长卷发细眼镜", "gender": "female", "hair": "long_wavy",     "bangs": True,  "glasses": True,  "scarf": True,  "outfit": "cozy cream sweatshirt with a soft pink knit scarf, beige skirt, chunky sneakers"},
    {"id": "f_lw_nb_01",    "label": "大波浪无刘海", "gender": "female", "hair": "long_wavy",     "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist warm-white fleece jacket over blush top, cream skirt, mini boots"},
    {"id": "f_lw_nb_02",    "label": "侧分长卷围巾", "gender": "female", "hair": "long_wavy",     "bangs": False, "glasses": False, "scarf": True,  "outfit": "soft cream puffer vest over ivory sweater with a coral-red scarf, beige shorts, cream boots"},
    {"id": "f_lw_nb_g1",    "label": "大波浪眼镜",   "gender": "female", "hair": "long_wavy",     "bangs": False, "glasses": True,  "scarf": False, "outfit": "warm caramel knit sweater, cream pleated skirt, cream loafers"},

    # Shoulder Length (4)
    {"id": "girl_glasses",  "label": "齐肩发圆眼镜", "gender": "female", "hair": "shoulder",      "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy caramel-cream knit cardigan over white shirt, warm beige mini skirt, cream loafers"},
    {"id": "f_sh_b_01",     "label": "锁骨发红围巾", "gender": "female", "hair": "shoulder",      "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy ivory knit sweater with a festive red knit scarf, warm brown mini skirt, cream shoes"},
    {"id": "f_sh_nb_01",    "label": "偏分锁骨发",   "gender": "female", "hair": "shoulder",      "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist warm beige hoodie, cream pleated skirt, chunky white sneakers"},
    {"id": "f_sh_nb_g1",    "label": "中分锁骨眼镜", "gender": "female", "hair": "shoulder",      "bangs": False, "glasses": True,  "scarf": True,  "outfit": "soft oatmeal coat with a warm-red scarf, cream knit dress, cream boots"},

    # Short Bob (5)
    {"id": "girl_bob",      "label": "波波短发元气", "gender": "female", "hair": "bob",           "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy cream-white sweatshirt and red pleated mini skirt, white chunky mini shoes"},
    {"id": "f_bob_b_01",    "label": "波波短发围巾", "gender": "female", "hair": "bob",           "bangs": True,  "glasses": False, "scarf": True,  "outfit": "warm cream knit sweater with a cozy coral-red scarf, beige mini skirt, cream shoes"},
    {"id": "f_bob_b_g1",    "label": "波波短发眼镜", "gender": "female", "hair": "bob",           "bangs": True,  "glasses": True,  "scarf": False, "outfit": "soft blush-pink knit cardigan over white tee, cream mini skirt, cream loafers"},
    {"id": "f_bob_nb_01",   "label": "无刘海波波头", "gender": "female", "hair": "bob",           "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist festive red knit sweater, warm beige shorts, chunky white sneakers"},
    {"id": "f_bob_nb_02",   "label": "侧分短发围巾", "gender": "female", "hair": "bob",           "bangs": False, "glasses": False, "scarf": True,  "outfit": "warm oatmeal fleece pullover with a plaid red-beige scarf, cream skirt, cream boots"},

    # Pixie / Ultra-Short Female (2)
    {"id": "f_pixie_01",    "label": "酷萌超短发",   "gender": "female", "hair": "pixie",         "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy oversized cream hoodie, warm khaki mini shorts, chunky cream sneakers"},
    {"id": "f_pixie_02",    "label": "短发红围巾",   "gender": "female", "hair": "pixie",         "bangs": False, "glasses": True,  "scarf": True,  "outfit": "minimalist caramel knit sweater with a cozy red scarf, cream trousers, cream sneakers"},

    # Buns & Ponytail / Braid (5)
    {"id": "girl_bun",      "label": "双丸子软萌",   "gender": "female", "hair": "bun_double",    "bangs": True,  "glasses": False, "scarf": False, "outfit": "cozy pastel peach-cream fluffy sweater, cream shorts, cute mini boots"},
    {"id": "f_bun_01",      "label": "高丸子红围巾", "gender": "female", "hair": "bun_single",    "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream-white knit sweater with a festive red scarf, beige pleated skirt, cream shoes"},
    {"id": "f_bun_nb_g1",   "label": "丸子头圆眼镜", "gender": "female", "hair": "bun_single",    "bangs": False, "glasses": True,  "scarf": False, "outfit": "soft butter-yellow knit cardigan over white top, cream skirt, cream loafers"},
    {"id": "f_pony_01",     "label": "高马尾活力",   "gender": "female", "hair": "ponytail",      "bangs": True,  "glasses": False, "scarf": True,  "outfit": "festive red-and-cream varsity knit sweater with a warm scarf, beige mini skirt, sneakers"},
    {"id": "f_braid_01",    "label": "双麻花甜妹",   "gender": "female", "hair": "braid",         "bangs": True,  "glasses": False, "scarf": False, "outfit": "warm cream-apricot knit dress with subtle red bow trim, cream socks and mini shoes"},

    # ===== MALE (22) =====
    # Bald (2)
    {"id": "m_bald_01",     "label": "酷萌光头",     "gender": "male",   "hair": "bald",          "bangs": False, "glasses": False, "scarf": True,  "outfit": "cozy cream oversized hoodie with a festive red knit scarf, warm khaki mini pants, cream sneakers", "bald": True},
    {"id": "m_bald_g1",     "label": "光头圆眼镜",   "gender": "male",   "hair": "bald",          "bangs": False, "glasses": True,  "scarf": False, "outfit": "warm oatmeal knit sweater over white tee, brown mini trousers, white chunky sneakers", "bald": True},

    # Buzz Cut / Ultra-short Crew Cut (4)
    {"id": "m_buzz_01",     "label": "精神寸头围巾", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": False, "scarf": True,  "outfit": "cozy ivory sweatshirt with a festive coral-red knit scarf, khaki pants, cream sneakers"},
    {"id": "m_buzz_02",     "label": "阳光寸头夹克", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": False, "scarf": False, "outfit": "minimalist caramel utility jacket over white tee, beige mini pants, white sneakers"},
    {"id": "m_buzz_g1",     "label": "寸头黑框眼镜", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": True,  "scarf": False, "outfit": "warm navy-blue knit pullover over white shirt collar, khaki pants, cream sneakers"},
    {"id": "m_buzz_g2",     "label": "寸头眼镜围巾", "gender": "male",   "hair": "buzz",          "bangs": False, "glasses": True,  "scarf": True,  "outfit": "warm gray coat over cream turtleneck with a festive red scarf, dark beige pants, sneakers"},

    # Textured Bangs Short Hair (4)
    {"id": "boy_sunny",     "label": "阳光碎盖围巾", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream-white oversized hoodie with a tiny festive red New Year knit scarf, khaki pants, cream sneakers"},
    {"id": "boy_glasses",   "label": "斯文碎盖眼镜", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy warm oatmeal knit sweater with a tiny festive red collar accent, warm brown mini trousers, cream sneakers"},
    {"id": "m_sb_01",       "label": "清爽碎盖毛衣", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": False, "scarf": False, "outfit": "festive soft brick-red knit crewneck sweater over white tee, warm beige pants, white sneakers"},
    {"id": "m_sb_g1",       "label": "碎盖眼镜围巾", "gender": "male",   "hair": "short_bangs",   "bangs": True,  "glasses": True,  "scarf": True,  "outfit": "cream fleece pullover with a plaid red-camel scarf, khaki mini trousers, cream sneakers"},

    # Comma / Parted Bangs (3)
    {"id": "m_comma_01",    "label": "微分刘海围巾", "gender": "male",   "hair": "comma_bangs",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "warm camel wool coat over white sweater with a coral-red scarf, beige pants, cream sneakers"},
    {"id": "m_comma_02",    "label": "逗号刘海卫衣", "gender": "male",   "hair": "comma_bangs",   "bangs": True,  "glasses": False, "scarf": False, "outfit": "minimalist cream sherpa fleece jacket over beige tee, khaki mini trousers, chunky sneakers"},
    {"id": "m_comma_g1",    "label": "微分刘海眼镜", "gender": "male",   "hair": "comma_bangs",   "bangs": True,  "glasses": True,  "scarf": False, "outfit": "soft oatmeal knit cardigan over white shirt, warm brown pants, cream loafers"},

    # Slicked-back / Side-part No Bangs (4)
    {"id": "m_nb_01",       "label": "露额侧分围巾", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": False, "scarf": True,  "outfit": "cozy dark-navy knit sweater with a festive red scarf, warm beige pants, white sneakers"},
    {"id": "m_nb_02",       "label": "清爽背头夹克", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": False, "scarf": False, "outfit": "warm caramel corduroy overshirt over cream tee, khaki trousers, cream sneakers"},
    {"id": "m_nb_g1",       "label": "背头金丝眼镜", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": True,  "scarf": False, "outfit": "minimalist warm-gray turtleneck sweater and oatmeal coat, beige mini pants, cream loafers"},
    {"id": "m_nb_g2",       "label": "侧分眼镜围巾", "gender": "male",   "hair": "short_nobangs", "bangs": False, "glasses": True,  "scarf": True,  "outfit": "cozy cream cable-knit sweater with a plaid scarf, warm brown trousers, cream sneakers"},

    # Curly / Fluffy Wavy Short Male (3)
    {"id": "m_curly_01",    "label": "蓬松卷毛围巾", "gender": "male",   "hair": "short_curly",   "bangs": True,  "glasses": False, "scarf": True,  "outfit": "cozy cream-apricot hoodie with a festive red knit scarf, khaki pants, cream sneakers"},
    {"id": "m_curly_02",    "label": "羊毛卷毛衣",   "gender": "male",   "hair": "short_curly",   "bangs": True,  "glasses": False, "scarf": False, "outfit": "soft warm-red knit sweater over white tee, light beige trousers, white sneakers"},
    {"id": "m_curly_g1",    "label": "卷毛圆框眼镜", "gender": "male",   "hair": "short_curly",   "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy oatmeal knit vest over white shirt, caramel pants, cream sneakers"},

    # Medium-Long / Artistic Male (2)
    {"id": "m_med_01",      "label": "文艺中长发",   "gender": "male",   "hair": "medium_art",    "bangs": False, "glasses": False, "scarf": True,  "outfit": "minimalist warm beige turtleneck and camel coat with a soft red scarf, dark beige pants, sneakers"},
    {"id": "m_med_g1",      "label": "文艺中长眼镜", "gender": "male",   "hair": "medium_art",    "bangs": True,  "glasses": True,  "scarf": False, "outfit": "cozy dark-green and cream knit cardigan over white tee, khaki trousers, cream sneakers"},
]

assert len(CATALOG) == 50, f"Expected 50 items, got {len(CATALOG)}"

HAIR_DESC = {
    "long_straight": "long sleek straight hair flowing past shoulders",
    "long_wavy": "long soft wavy curled hair flowing past shoulders",
    "shoulder": "shoulder-length soft layered hair",
    "bob": "cute chin-length inward-curled bob haircut",
    "pixie": "chic neat ultra-short pixie haircut",
    "bun_single": "cute high single top hair bun with neat gathered hair",
    "bun_double": "cute double hair buns on top of head",
    "ponytail": "lively high ponytail hair",
    "braid": "cute twin braided pigtails resting on shoulders",
    "bald": "adorable smooth cute bald head with zero hair and a soft glossy clay shine",
    "buzz": "ultra-short neat military buzz crew cut hair hugging the scalp",
    "short_bangs": "fluffy textured short boyish haircut with soft bangs",
    "comma_bangs": "trendy parted comma-bangs short haircut",
    "short_nobangs": "neat styled side-parted slicked-back short hair showing forehead clearly with no bangs",
    "short_curly": "fluffy curly fluffy wool-curl short hair",
    "medium_art": "artistic fluffy ear-length medium-long wavy hair",
}

def build_prompt(item):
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
    """
    Build a smooth hair alpha mask for 640x760 normalized figurine.
    Detects hair pixels by focusing on the head crown/sides region and separating hair tones
    from warm peachy skin, white clothes, bright red scarves, and dark eyes.
    """
    w, h = rgba_img.size
    mask = Image.new("L", (w, h), 0)
    if is_bald:
        return mask

    px = rgba_img.load()
    mpx = mask.load()

    # In normalized 640x760 figurines, head occupies roughly y in [95..475], hair can flow down to y=560 for long hair
    for y in range(60, 560):
        for x in range(85, 555):
            r, g, b, a = px[x, y]
            if a < 80:
                continue
            # Convert roughly to brightness & saturation
            mx = max(r, g, b)
            mn = min(r, g, b)
            sat = (mx - mn) / max(1, mx)
            lum = 0.299 * r + 0.587 * g + 0.114 * b

            # Exclude very bright cream/white clothes & highlights on skin
            if lum > 205:
                continue
            # Exclude saturated red scarves/clips/cheeks (high R vs G)
            if r > 155 and (r - g) > 58:
                continue
            # Exclude peach skin region in face center (y in [245..410], x in [215..425])
            in_face_box = (210 <= x <= 430) and (250 <= y <= 405)
            if in_face_box:
                # Only allow top bangs area (y < 292) or clearly brown hair tones, exclude eyes & rosy cheeks
                if y > 292:
                    continue
                if lum < 48:  # very dark eye pupils
                    continue
            # Exclude skin-like warm light peach tones anywhere on face/neck/hands
            if (r > 185 and g > 138 and b > 105 and (r - b) > 35):
                continue
            # Exclude eye region specifically (y in [280..365], x in [225..415])
            if (225 <= x <= 415) and (280 <= y <= 368):
                continue
            # Exclude neck/clothes central lower body below chin (y > 410, x in [205..435])
            if y > 405 and (200 <= x <= 440):
                continue
            # Exclude hands & side sleeves below y=455 unless clearly dark brown long hair on far flanks
            if y > 465 and (170 <= x <= 470):
                continue

            # Hair pixels in our figurines are rich brown/taupe/chestnut tones (lum 30..185, r >= g >= b)
            if 22 <= lum <= 188 and r >= g - 10 and g >= b - 14 and sat < 0.62:
                mpx[x, y] = 255

    # Clean noise and feather softly so recoloring blends seamlessly
    mask = mask.filter(ImageFilter.MedianFilter(size=5))
    mask = mask.filter(ImageFilter.GaussianBlur(radius=2.2))
    return mask

def normalize_one(item):
    fid = item["id"]
    raw_path = os.path.join(RAW_DIR, f"{fid}.png")
    webp_out = os.path.join(OUT_DIR, f"{fid}.webp")
    png_out = os.path.join(OUT_DIR, f"{fid}.png")
    icon_out = os.path.join(OUT_DIR, f"{fid}_icon.png")
    mask_out = os.path.join(OUT_DIR, f"{fid}_hairmask.png")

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

    bg = Image.new("RGBA", (512, 512), (255, 245, 236, 255))
    icon = resized.copy()
    icon.thumbnail((460, 460), Image.Resampling.LANCZOS)
    bg.paste(icon, ((512 - icon.width) // 2, (512 - icon.height) // 2 + 12), icon)
    bg.convert("RGB").save(icon_out, "PNG", optimize=True)

    mask = make_hair_mask(canvas, bool(item.get("bald")))
    mask.save(mask_out, "PNG", optimize=True)

def process_item(item):
    fid = item["id"]
    raw_path = os.path.join(RAW_DIR, f"{fid}.png")
    if not (os.path.exists(raw_path) and os.path.getsize(raw_path) > 50000):
        prompt = build_prompt(item)
        last_err = None
        for attempt in range(1, 4):
            try:
                cmd = [
                    HELPER, "generate",
                    "--model", "gpt-image-2.5-flare",
                    "--size", "1024x1024",
                    "--quality", "medium",
                    "--background", "transparent",
                    "--output-format", "png",
                    "--force",
                    "--out", raw_path,
                    "--prompt", prompt,
                ]
                proc = subprocess.run(cmd, capture_output=True, text=True, timeout=140)
                if proc.returncode == 0 and os.path.exists(raw_path) and os.path.getsize(raw_path) > 50000:
                    last_err = None
                    break
                last_err = proc.stderr or proc.stdout or f"exit {proc.returncode}"
            except Exception as exc:
                last_err = str(exc)
            time.sleep(2 * attempt)
        if last_err:
            return (fid, False, last_err[:160])

    try:
        normalize_one(item)
        return (fid, True, "ok")
    except Exception as exc:
        return (fid, False, str(exc))

def write_catalog():
    entries = []
    for item in CATALOG:
        fid = item["id"]
        if not os.path.exists(os.path.join(OUT_DIR, f"{fid}.webp")):
            continue
        entries.append({
            "id": fid,
            "label": item["label"],
            "gender": item["gender"],
            "hair": item["hair"],
            "bangs": bool(item["bangs"]),
            "glasses": bool(item["glasses"]),
            "scarf": bool(item["scarf"]),
            "bald": bool(item.get("bald")),
            "webp": f"/assets/presets/{fid}.webp",
            "png": f"/assets/presets/{fid}.png",
            "icon": f"/assets/presets/{fid}_icon.png",
            "hairMask": f"/assets/presets/{fid}_hairmask.png",
        })
    cat_path = os.path.join(OUT_DIR, "catalog.json")
    with open(cat_path, "w", encoding="utf-8") as f:
        json.dump(entries, f, ensure_ascii=False, indent=2)
    print(f"Catalog written: {len(entries)}/50 ready -> {cat_path}", flush=True)

def main():
    t0 = time.time()
    ok_count = 0
    fail_list = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(process_item, item) for item in CATALOG]
        for fut in concurrent.futures.as_completed(futs):
            fid, ok, msg = fut.result()
            if ok:
                ok_count += 1
                print(f"[{ok_count:02d}/50] OK {fid}", flush=True)
                if ok_count % 5 == 0:
                    write_catalog()
            else:
                fail_list.append((fid, msg))
                print(f"[FAIL] {fid}: {msg}", flush=True)
    write_catalog()
    print(f"Done in {time.time() - t0:.1f}s: {ok_count}/50 succeeded, {len(fail_list)} failed", flush=True)
    if fail_list:
        sys.exit(1)

if __name__ == "__main__":
    main()
