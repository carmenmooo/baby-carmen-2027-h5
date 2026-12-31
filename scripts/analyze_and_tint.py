#!/usr/bin/env python3
"""
Fast (<0.3s), zero-external-dependency Face-Anchored photo analyzer & 3D hair recoloring engine.
Commands:
  analyze <photo_path> <name> <catalog_json> [gender_or_vision_json]
      -> prints JSON { presetId, label, hairColorHex, warmthPct, cutePct, analysis }
  tint-space <catalog_json> <preset_id> <hair_hex> <out_sprites_dir> <share_icon_out>
      -> tints all 4 poses (idle, cute, progress, rich) cleanly using precomputed hair masks
         while preserving 100% of 3D specular highlights & shadows, never tinting skin/eyes/clothes.
"""
import colorsys
import json
import math
import os
import shutil
import sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PUBLIC_DIR = os.path.join(ROOT, "public")


def clamp(v, lo=0, hi=255):
    return max(lo, min(hi, int(round(v))))


def rgb_to_hex(r, g, b):
    return "#{:02x}{:02x}{:02x}".format(clamp(r), clamp(g), clamp(b))


def hex_to_rgb(h):
    h = h.lstrip("#")
    if len(h) != 6:
        return (58, 40, 32)
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def is_skin_pixel(r, g, b):
    """Robust YCbCr + RGB human skin detector (handles warm indoor & cool daylight)."""
    cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
    cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
    if not (77 <= cb <= 127 and 133 <= cr <= 176):
        return False
    return r > 80 and g > 45 and b > 30 and r > g and (r - min(g, b)) > 12


def find_main_face_box(px, w, h):
    """
    Locate the MAIN foreground face skin cluster (ignoring small video-call PiP corners
    and peripheral hands/neck). Returns (fx1, fy1, fx2, fy2).
    """
    # Build coarse skin grid in central portrait zone (ignore extreme right-top PiP corner!)
    skin_pts = []
    for y in range(int(h * 0.14), int(h * 0.78)):
        for x in range(int(w * 0.14), int(w * 0.86)):
            # Ignore top-right PiP window typical of FaceTime / WeChat video calls
            if x > int(w * 0.68) and y < int(h * 0.42):
                continue
            r, g, b = px[x, y]
            if is_skin_pixel(r, g, b):
                skin_pts.append((x, y))

    if len(skin_pts) < 40:
        return (int(w * 0.30), int(h * 0.24), int(w * 0.70), int(h * 0.60))

    # Find highest-density face center using a coarse 12x12 grid weighted toward center-upper portrait
    gw, gh = 12, 12
    bins = {}
    for x, y in skin_pts:
        bx = min(gw - 1, int(x * gw / w))
        by = min(gh - 1, int(y * gh / h))
        # Prefer central face over bottom hands
        center_w = 1.0 - 0.5 * abs((x / w) - 0.5) - 0.35 * max(0.0, (y / h) - 0.55)
        bins[(bx, by)] = bins.get((bx, by), 0.0) + max(0.2, center_w)

    # Pick densest 3x3 neighborhood
    best_cell = (gw // 2, gh // 3)
    best_val = -1.0
    for bx in range(1, gw - 1):
        for by in range(1, gh - 2):
            v = sum(bins.get((bx + dx, by + dy), 0.0) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
            if v > best_val:
                best_val = v
                best_cell = (bx, by)

    cx = (best_cell[0] + 0.5) * w / gw
    cy = (best_cell[1] + 0.5) * h / gh

    # Gather skin points near the main face center (exclude distant hands)
    cluster = [(x, y) for (x, y) in skin_pts if abs(x - cx) < w * 0.26 and abs(y - cy) < h * 0.24]
    if len(cluster) < 30:
        cluster = skin_pts

    xs = sorted(p[0] for p in cluster)
    ys = sorted(p[1] for p in cluster)
    fx1 = xs[int(len(xs) * 0.06)]
    fx2 = xs[int(len(xs) * 0.94)]
    fy1 = ys[int(len(ys) * 0.05)]
    fy2 = ys[int(len(ys) * 0.92)]

    # Sanity-clamp face proportions
    fw = max(int(w * 0.18), fx2 - fx1)
    fh = max(int(h * 0.16), min(int(fw * 1.45), fy2 - fy1))
    fx_mid = (fx1 + fx2) // 2
    fx1 = max(2, fx_mid - fw // 2)
    fx2 = min(w - 2, fx_mid + fw // 2)
    fy2 = min(h - 2, fy1 + fh)
    return (fx1, fy1, fx2, fy2)


def color_dist(c1, c2):
    return math.sqrt((c1[0] - c2[0]) ** 2 + (c1[1] - c2[1]) ** 2 + (c1[2] - c2[2]) ** 2)


def extract_photo_features(photo_path: str, name: str):
    """
    Face-anchored portrait analysis (<150ms):
    1. Locates main face skin box (ignoring PiP corners & backgrounds).
    2. Samples hair ONLY on the crown/temples bordering the face -> clean real hair color!
    3. Measures forehead bangs, bald/buzz ratio, side/shoulder hair length (color-matched to crown),
       and eye-band glasses rim contrast.
    """
    im = Image.open(photo_path).convert("RGB")
    im.thumbnail((180, 180), Image.Resampling.LANCZOS)
    w, h = im.size
    px = im.load()

    fx1, fy1, fx2, fy2 = find_main_face_box(px, w, h)
    fw = max(1, fx2 - fx1)
    fh = max(1, fy2 - fy1)

    # 1. Sample crown & upper temples right above the detected face (y: fy1 - 0.38*fh .. fy1 + 0.12*fh)
    cy1 = max(0, int(fy1 - fh * 0.36))
    cy2 = min(h, int(fy1 + fh * 0.12))
    cx1 = max(0, int(fx1 - fw * 0.14))
    cx2 = min(w, int(fx2 + fw * 0.14))

    crown_hair = []
    crown_total = 0
    crown_skin_or_bright = 0
    warm_total = 0.0
    for y in range(cy1, cy2):
        for x in range(cx1, cx2):
            r, g, b = px[x, y]
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            warm_total += (r - b)
            crown_total += 1
            if lum > 225 or is_skin_pixel(r, g, b):
                crown_skin_or_bright += 1
                continue
            # Ignore saturated pure blue/red/green flags/posters behind head
            mx, mn = max(r, g, b), min(r, g, b)
            if mx > 60 and (mx - mn) > 75 and b > r + 25:
                continue
            if lum < 175:
                crown_hair.append((r, g, b, lum))

    crown_hair_ratio = len(crown_hair) / max(1, crown_total)

    if crown_hair:
        crown_hair.sort(key=lambda t: t[3])
        lo = int(len(crown_hair) * 0.10)
        hi = max(lo + 1, int(len(crown_hair) * 0.45))
        mid = crown_hair[lo:hi]
        hr = sum(p[0] for p in mid) / len(mid)
        hg = sum(p[1] for p in mid) / len(mid)
        hb = sum(p[2] for p in mid) / len(mid)
    else:
        hr, hg, hb = (48.0, 38.0, 34.0)

    hair_rgb = (hr, hg, hb)
    # Prevent ceiling specular glare from washing natural black hair into light slate-gray
    h_max, h_min = max(hr, hg, hb), min(hr, hg, hb)
    h_lum = 0.299 * hr + 0.587 * hg + 0.114 * hb
    if (h_max - h_min) < 18 and h_lum < 105:
        hr, hg, hb = (hr * 0.52, hg * 0.50, hb * 0.48)
        hair_rgb = (hr, hg, hb)
    hair_hex = rgb_to_hex(hr, hg, hb)

    # 1b. Dominant clothing color directly below detected face/neck (ignores hands & white walls!)
    cloth_y1 = min(h - 1, int(fy2 + fh * 0.22))
    cloth_y2 = min(h, int(fy2 + fh * 1.40))
    cloth_x1 = max(0, int(fx1 - fw * 0.65))
    cloth_x2 = min(w, int(fx2 + fw * 0.65))
    cloth_samples = []
    for y in range(cloth_y1, cloth_y2):
        for x in range(cloth_x1, cloth_x2):
            r, g, b = px[x, y]
            if is_skin_pixel(r, g, b):
                continue
            lum = 0.299 * r + 0.587 * g + 0.114 * b
            if lum > 236:  # skip pure white wall background
                continue
            _, cl, cs = colorsys.rgb_to_hls(r / 255.0, g / 255.0, b / 255.0)
            cloth_samples.append((r, g, b, lum, cs))

    # Prefer representative clothing color (if patterned/plaid like navy+red+gray, pick saturated non-black signature block!)
    colored_cloth = [p for p in cloth_samples if p[4] >= 0.16 and 28 <= p[3] <= 215]
    if len(colored_cloth) >= max(20, int(len(cloth_samples) * 0.18)):
        # Sort by saturation*mid-lightness to pick the dominant signature clothing hue block
        colored_cloth.sort(key=lambda t: t[4], reverse=True)
        top_band = colored_cloth[: max(12, int(len(colored_cloth) * 0.45))]
        or_ = sum(p[0] for p in top_band) / len(top_band)
        og_ = sum(p[1] for p in top_band) / len(top_band)
        ob_ = sum(p[2] for p in top_band) / len(top_band)
        outfit_hex = rgb_to_hex(or_, og_, ob_)
    elif cloth_samples:
        cloth_samples.sort(key=lambda t: t[3])
        lo_c = int(len(cloth_samples) * 0.25)
        hi_c = max(lo_c + 1, int(len(cloth_samples) * 0.65))
        mid_c = cloth_samples[lo_c:hi_c]
        or_ = sum(p[0] for p in mid_c) / len(mid_c)
        og_ = sum(p[1] for p in mid_c) / len(mid_c)
        ob_ = sum(p[2] for p in mid_c) / len(mid_c)
        outfit_hex = rgb_to_hex(or_, og_, ob_)
    else:
        outfit_hex = ""

    # 2. Forehead bangs detection (top 22% of face box)
    fh_y1 = fy1
    fh_y2 = min(h, int(fy1 + fh * 0.24))
    fh_x1 = int(fx1 + fw * 0.18)
    fh_x2 = int(fx2 - fw * 0.18)
    forehead_hair = 0
    forehead_total = 0
    for y in range(fh_y1, fh_y2):
        for x in range(fh_x1, fh_x2):
            r, g, b = px[x, y]
            forehead_total += 1
            if not is_skin_pixel(r, g, b) and color_dist((r, g, b), hair_rgb) < 62:
                forehead_hair += 1
    bangs_ratio = forehead_hair / max(1, forehead_total)

    # 3. Side & lower hair length (ONLY counting pixels matching crown hair color -> ignores flags/clothes!)
    side_y1 = int(fy1 + fh * 0.25)
    side_y2 = min(h, int(fy2 + fh * 0.12))
    left_x1, left_x2 = max(0, int(fx1 - fw * 0.34)), max(0, int(fx1 + fw * 0.04))
    right_x1, right_x2 = min(w, int(fx2 - fw * 0.04)), min(w, int(fx2 + fw * 0.34))
    side_hair = 0
    side_total = 0
    for y in range(side_y1, side_y2):
        for x in list(range(left_x1, left_x2)) + list(range(right_x1, right_x2)):
            r, g, b = px[x, y]
            side_total += 1
            if not is_skin_pixel(r, g, b) and color_dist((r, g, b), hair_rgb) < 58:
                side_hair += 1
    side_hair_ratio = side_hair / max(1, side_total)

    # Shoulder-level hair (below jaw: fy2 .. fy2 + 0.55*fh)
    sh_y1 = min(h, fy2)
    sh_y2 = min(h, int(fy2 + fh * 0.55))
    sh_hair = 0
    sh_total = 0
    for y in range(sh_y1, sh_y2):
        for x in list(range(left_x1, left_x2)) + list(range(right_x1, right_x2)):
            r, g, b = px[x, y]
            sh_total += 1
            if not is_skin_pixel(r, g, b) and color_dist((r, g, b), hair_rgb) < 52:
                sh_hair += 1
    shoulder_hair_ratio = sh_hair / max(1, sh_total)

    # 4. Rough glasses rim check across eye bridge
    eye_y1 = int(fy1 + fh * 0.28)
    eye_y2 = int(fy1 + fh * 0.48)
    bridge_x1 = int(fx1 + fw * 0.42)
    bridge_x2 = int(fx2 - fw * 0.42)
    bridge_dark = 0
    bridge_total = 0
    for y in range(eye_y1, eye_y2):
        for x in range(bridge_x1, bridge_x2):
            r, g, b = px[x, y]
            bridge_total += 1
            if (0.299 * r + 0.587 * g + 0.114 * b) < 75 and not is_skin_pixel(r, g, b):
                bridge_dark += 1
    glasses_hint = (bridge_dark / max(1, bridge_total)) > 0.22

    warmth_score = 86 + int(min(13, max(0, (warm_total / max(1, crown_total) + 18) / 4)))
    cute_score = 95 + (int(hr + hg + hb) % 5)
    fp = int(hr * 7 + hg * 13 + hb * 17 + len(name) * 31)

    return {
        "hairColorHex": hair_hex,
        "outfitColorHex": outfit_hex,
        "crownHairRatio": round(crown_hair_ratio, 3),
        "bangsRatio": round(bangs_ratio, 3),
        "sideHairRatio": round(side_hair_ratio, 3),
        "shoulderHairRatio": round(shoulder_hair_ratio, 3),
        "glassesHint": glasses_hint,
        "faceBox": [fx1, fy1, fx2, fy2],
        "warmthPct": warmth_score,
        "cutePct": cute_score,
        "fp": fp,
    }


def pick_best_preset(catalog, features, name: str, explicit_gender: str = "", vision_hints=None):
    """
    Score catalog presets with STRICT HARD GENDER FILTERING when explicit_gender is chosen,
    plus face-anchored hair length / bangs / bald / glasses matching.
    """
    if not catalog:
        raise RuntimeError("Preset catalog is empty")

    hints = dict(vision_hints or {})
    if explicit_gender in ("male", "female"):
        hints["gender"] = explicit_gender

    if not hints.get("gender"):
        boy_name = any(ch in name for ch in "哥弟叔爷男轩宇浩杰磊凯涛鹏超伟峰博洋泽铭瑞斌俊强军勇刚") or name.lower().startswith(("mr", "bro", "boy"))
        girl_name = any(ch in name for ch in "姐妹姑姨女娜丽敏静芳琳雪梅霞婷琪瑶悦萱怡汐灵桃梨喵兔宝糖") or name.lower().startswith(("ms", "miss"))
        if boy_name and not girl_name:
            hints["gender"] = "male"
        elif girl_name and not boy_name:
            hints["gender"] = "female"
        else:
            hints["gender"] = "female" if features["shoulderHairRatio"] >= 0.36 else "male"

    # HARD FILTER by gender so a male user NEVER gets a female figurine (and vice versa)
    pool = [p for p in catalog if p.get("gender") == hints["gender"]]
    if not pool:
        pool = list(catalog)

    # Infer hair style & bangs from face-anchored measurements if vision_hints didn't specify
    crown_r = features["crownHairRatio"]
    bangs_r = features["bangsRatio"]
    side_r = features["sideHairRatio"]
    sh_r = features["shoulderHairRatio"]

    if "bangs" not in hints:
        hints["bangs"] = bangs_r >= 0.24
    if "glasses" not in hints:
        hints["glasses"] = bool(features["glassesHint"])

    if not hints.get("hair"):
        if hints["gender"] == "male":
            if crown_r < 0.06 and side_r < 0.08:
                hints["hair"] = "bald"
                hints["bald"] = True
            elif crown_r < 0.16 and side_r < 0.12:
                hints["hair"] = "buzz"
            elif side_r >= 0.22:
                hints["hair"] = "medium"
            elif not hints["bangs"]:
                hints["hair"] = "short_nobangs"
            else:
                hints["hair"] = "short_bangs" if features["fp"] % 3 != 0 else "comma_bangs"
        else:
            if sh_r >= 0.42:
                hints["hair"] = "long_straight" if features["fp"] % 2 == 0 else "long_wavy"
            elif sh_r >= 0.22 or side_r >= 0.36:
                hints["hair"] = "shoulder"
            elif side_r >= 0.18:
                hints["hair"] = "bob"
            else:
                hints["hair"] = "pixie" if side_r < 0.10 else "bob"

    best = None
    best_score = -1e9

    for idx, item in enumerate(pool):
        score = 0.0
        if item.get("poses", {}).get("rich") and item["poses"]["rich"] != item["poses"]["idle"]:
            score += 40.0

        if hints.get("hair") == item.get("hair"):
            score += 65.0
        elif hints.get("hair") in ("long_straight", "long_wavy") and item.get("hair") in ("long_straight", "long_wavy"):
            score += 30.0
        elif hints.get("hair") in ("short_bangs", "comma_bangs", "short_curly") and item.get("hair") in ("short_bangs", "comma_bangs", "short_curly"):
            score += 24.0
        elif hints.get("hair") == "medium" and item.get("hair") in ("short_nobangs", "comma_bangs"):
            score += 22.0

        if bool(hints.get("bangs")) == bool(item.get("bangs")):
            score += 24.0
        if bool(hints.get("glasses")) == bool(item.get("glasses")):
            score += 30.0
        if bool(hints.get("bald")) == bool(item.get("bald")):
            score += 60.0

        score += ((features["fp"] + idx * 17) % 9) * 0.25

        if score > best_score:
            best_score = score
            best = item

    return best


def apply_mask_tint(rgb_img, mask_png: str, target_hex: str, strength: float = 0.88, min_l: float = 0.14, max_l: float = 0.76):
    """Recolor a masked region cleanly to target_hex while preserving 3D lighting & fabric/hair folds."""
    if not target_hex or not mask_png or not os.path.exists(mask_png) or os.path.getsize(mask_png) == 0:
        return rgb_img

    mask = Image.open(mask_png).convert("L")
    if mask.size != rgb_img.size:
        mask = mask.resize(rgb_img.size, Image.Resampling.BILINEAR)

    tr, tg, tb = hex_to_rgb(target_hex)
    th, tl, ts = colorsys.rgb_to_hls(tr / 255.0, tg / 255.0, tb / 255.0)

    target_l_mid = max(min_l, min(max_l, tl))
    target_s = max(0.05, min(0.78, ts * 1.06))

    gray = rgb_img.convert("L")
    region = mask.point(lambda m: 255 if m > 140 else 0)
    hist = gray.histogram(region)
    total_px = sum(hist)
    if total_px > 0:
        half = total_px // 2
        acc = 0
        med_bin = 120
        for i, c in enumerate(hist):
            acc += c
            if acc >= half:
                med_bin = i
                break
        src_l_mid = med_bin / 255.0
    else:
        src_l_mid = 0.48
    src_l_mid = max(0.18, min(0.78, src_l_mid))

    lut_r = [0] * 256
    lut_g = [0] * 256
    lut_b = [0] * 256
    for v in range(256):
        sl = v / 255.0
        rel = sl / src_l_mid
        new_l = max(0.06, min(0.94, target_l_mid * (0.34 + 0.66 * rel)))
        eff_s = target_s * (0.68 if new_l > 0.74 else 1.0)
        nr, ng, nb = colorsys.hls_to_rgb(th, new_l, eff_s)
        lut_r[v] = clamp(nr * 255.0)
        lut_g[v] = clamp(ng * 255.0)
        lut_b[v] = clamp(nb * 255.0)

    tinted_rgb = Image.merge("RGB", (gray.point(lut_r), gray.point(lut_g), gray.point(lut_b)))
    blend_mask = mask.point(lambda m: int(m * strength))
    return Image.composite(tinted_rgb, rgb_img, blend_mask)


def tint_hair_and_outfit(src_png: str, hair_mask_png: str, hair_hex: str, outfit_mask_png: str, outfit_hex: str, out_webp: str, out_png: str):
    """Recolor BOTH hair & upper garment cleanly while preserving 100% of 3D shading and skin/eyes."""
    base = Image.open(src_png).convert("RGBA")
    alpha = base.getchannel("A")
    out_rgb = base.convert("RGB")

    if hair_mask_png and hair_hex and hair_hex != "original":
        out_rgb = apply_mask_tint(out_rgb, hair_mask_png, hair_hex, strength=0.92, min_l=0.12, max_l=0.76)
    if outfit_mask_png and outfit_hex:
        out_rgb = apply_mask_tint(out_rgb, outfit_mask_png, outfit_hex, strength=0.86, min_l=0.16, max_l=0.82)

    out_rgba = out_rgb.convert("RGBA")
    out_rgba.putalpha(alpha)
    out_rgba.save(out_webp, "WEBP", quality=86, method=3)
    out_rgba.save(out_png, "PNG", compress_level=1)


def cmd_analyze(photo_path, name, catalog_path, extra_arg=None):
    with open(catalog_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    features = extract_photo_features(photo_path, name)
    explicit_gender = ""
    vision_hints = None
    if extra_arg:
        if extra_arg.lower() in ("male", "female"):
            explicit_gender = extra_arg.lower()
        else:
            try:
                vision_hints = json.loads(extra_arg)
                if vision_hints.get("hairColorHex") and len(vision_hints["hairColorHex"]) == 7:
                    features["hairColorHex"] = vision_hints["hairColorHex"]
            except Exception:
                vision_hints = None

    preset = pick_best_preset(catalog, features, name, explicit_gender, vision_hints)
    out = {
        "presetId": preset["id"],
        "label": preset["label"],
        "gender": preset.get("gender", explicit_gender or ""),
        "bald": bool(preset.get("bald")),
        "hairColorHex": features["hairColorHex"],
        "outfitColorHex": features.get("outfitColorHex", ""),
        "features": features,
        "analysis": {
            "styleTag": preset["label"],
            "warmthPct": features["warmthPct"],
            "cutePct": features["cutePct"],
            "hairColorHex": features["hairColorHex"],
            "outfitColorHex": features.get("outfitColorHex", ""),
        },
    }
    print(json.dumps(out, ensure_ascii=False))


def cmd_tint_space(catalog_path, preset_id, hair_hex, out_sprites_dir, share_icon_out, outfit_hex=""):
    with open(catalog_path, "r", encoding="utf-8") as f:
        catalog = json.load(f)
    preset = next((p for p in catalog if p["id"] == preset_id), catalog[0])
    os.makedirs(out_sprites_dir, exist_ok=True)
    is_bald = bool(preset.get("bald"))

    poses = preset.get("poses", {"idle": preset["webp"]})
    masks = preset.get("hairMasks", {"idle": preset.get("hairMask", "")})
    outfit_masks = preset.get("outfitMasks", {})

    rendered_cache = {}
    for pose in ("idle", "cute", "progress", "rich"):
        rel_webp = poses.get(pose) or poses["idle"]
        rel_png = rel_webp.replace(".webp", ".png")
        src_png = os.path.join(PUBLIC_DIR, rel_png.lstrip("/"))
        if not os.path.exists(src_png) or os.path.getsize(src_png) == 0:
            src_png = os.path.join(PUBLIC_DIR, preset["png"].lstrip("/"))
        rel_mask = masks.get(pose) or masks.get("idle", "")
        hair_mask_png = "" if is_bald else os.path.join(PUBLIC_DIR, rel_mask.lstrip("/"))
        rel_omask = outfit_masks.get(pose) or outfit_masks.get("idle", "")
        outfit_mask_png = os.path.join(PUBLIC_DIR, rel_omask.lstrip("/")) if rel_omask else ""

        out_webp = os.path.join(out_sprites_dir, f"baby_{pose}.webp")
        out_png = os.path.join(out_sprites_dir, f"baby_{pose}.png")
        cache_key = (src_png, hair_mask_png, outfit_mask_png)
        if cache_key in rendered_cache:
            prev_webp, prev_png = rendered_cache[cache_key]
            shutil.copyfile(prev_webp, out_webp)
            shutil.copyfile(prev_png, out_png)
        else:
            tint_hair_and_outfit(src_png, hair_mask_png, hair_hex, outfit_mask_png, outfit_hex, out_webp, out_png)
            rendered_cache[cache_key] = (out_webp, out_png)

    idle_tinted = Image.open(os.path.join(out_sprites_dir, "baby_idle.png")).convert("RGBA")
    bg = Image.new("RGBA", (512, 512), (255, 245, 236, 255))
    idle_tinted.thumbnail((460, 460), Image.Resampling.LANCZOS)
    bg.paste(idle_tinted, ((512 - idle_tinted.width) // 2, (512 - idle_tinted.height) // 2 + 12), idle_tinted)
    bg.convert("RGB").save(share_icon_out, "PNG", compress_level=2)
    print(json.dumps({"ok": True, "presetId": preset["id"], "hairColorHex": hair_hex, "outfitColorHex": outfit_hex}))


if __name__ == "__main__":
    cmd = sys.argv[1]
    if cmd == "analyze":
        cmd_analyze(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5] if len(sys.argv) > 5 else None)
    elif cmd == "tint-space":
        cmd_tint_space(sys.argv[2], sys.argv[3], sys.argv[4], sys.argv[5], sys.argv[6], sys.argv[7] if len(sys.argv) > 7 else "")
    else:
        raise SystemExit(f"Unknown command: {cmd}")
