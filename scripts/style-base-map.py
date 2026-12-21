#!/usr/bin/env python3
"""
Style public/assets/map/base-map.webp with:
- Rounded road bends & intersections (R_INNER = 54 px, R_OUTER = 58 px)
- Organic flowing wave contour with a continuous fused jagged grass-blade fringe
  (soft warm dirt drop-shadow + muted olive-ink rim outline matching the game's art style)
- Subtle dirt road smudges
- Soft sunlit & shaded grass sprigs, 4-leaf clovers, and tiny storybook wildflowers
  across roadside & open meadow grass (avoiding trees, ponds, rocks & prop footprints).
"""
import json
import math
import random
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC_MAP = Path("/home/bay/Documents/Rini/Aset Game Porto/Bangunan/Map/Untitled 2.png")
DIRT_TEX = ROOT / "public/assets/map/dirt-texture.webp"
BLUEPRINT = ROOT / "src/config/mapBlueprint.json"
OUT_MAP = ROOT / "public/assets/map/base-map.webp"
SCRATCH = Path("/home/bay/.gemini/antigravity/brain/c5696c83-c2a4-40fd-80e8-ebe62fb7db80/scratch")

TILE = 120
GRID_W = 29
GRID_H = 29
X_OFF = 2
Y_OFF = -1

R_INNER = 54
R_OUTER = 58


def build_tiled_dirt(w, h, target_rgb=(210, 184, 148)):
    tex = Image.open(DIRT_TEX).convert("RGB").resize((512, 512), Image.LANCZOS)
    arr = np.asarray(tex, dtype=np.float32)
    mean_rgb = arr.mean(axis=(0, 1))
    matched = np.clip((arr - mean_rgb) * 0.55 + np.array(target_rgb, dtype=np.float32), 0, 255).astype(np.uint8)
    tile_img = Image.fromarray(matched, "RGB")

    out = Image.new("RGB", (w, h))
    for y in range(0, h, 512):
        for x in range(0, w, 512):
            out.paste(tile_img, (x, y))
    return np.asarray(out, dtype=np.uint8)


def build_grass_fill(w, h, rng_seed=42, base_rgb=(127, 145, 77)):
    rng = np.random.default_rng(rng_seed)
    coarse = rng.normal(0, 4.0, (h // 44 + 1, w // 44 + 1)).astype(np.float32)
    coarse_img = Image.fromarray(np.clip(coarse + 128, 0, 255).astype(np.uint8), "L")
    coarse_img = coarse_img.resize((w, h), Image.BILINEAR).filter(ImageFilter.GaussianBlur(14))
    delta = np.asarray(coarse_img, dtype=np.float32) - 128.0

    base = np.zeros((h, w, 3), dtype=np.float32)
    base[:, :, 0] = base_rgb[0] + delta * 0.72
    base[:, :, 1] = base_rgb[1] + delta * 0.88
    base[:, :, 2] = base_rgb[2] + delta * 0.48
    return np.clip(base, 0, 255).astype(np.uint8)


def build_rounded_road_mask(bp_ground, w, h):
    def is_road(tx, ty):
        if ty < 0 or ty >= GRID_H:
            return False
        if tx < 0 or tx >= GRID_W:
            return ty in (8, 16, 23)
        return bp_ground[ty][tx] == 1

    mask = np.zeros((h, w), dtype=bool)
    for ty in range(GRID_H):
        for tx in range(GRID_W):
            if bp_ground[ty][tx] == 1:
                x0 = max(0, tx * TILE + X_OFF)
                x1 = min(w, (tx + 1) * TILE + X_OFF)
                y0 = max(0, ty * TILE + Y_OFF)
                y1 = min(h, (ty + 1) * TILE + Y_OFF)
                mask[y0:y1, x0:x1] = True

    yy_in, xx_in = np.mgrid[0:R_INNER, 0:R_INNER]
    fillet_in_tl = ((xx_in - R_INNER) ** 2 + (yy_in - R_INNER) ** 2) > (R_INNER ** 2)

    yy_out, xx_out = np.mgrid[0:R_OUTER, 0:R_OUTER]
    fillet_out_tl = ((xx_out - R_OUTER) ** 2 + (yy_out - R_OUTER) ** 2) > (R_OUTER ** 2)

    def apply_corner(tx, ty, corner, r, fillet_tl, value):
        x0 = tx * TILE + X_OFF
        y0 = ty * TILE + Y_OFF
        x1 = (tx + 1) * TILE + X_OFF
        y1 = (ty + 1) * TILE + Y_OFF

        if corner == "TL":
            f = fillet_tl
            cx0, cy0 = x0, y0
        elif corner == "TR":
            f = np.fliplr(fillet_tl)
            cx0, cy0 = x1 - r, y0
        elif corner == "BL":
            f = np.flipud(fillet_tl)
            cx0, cy0 = x0, y1 - r
        else:
            f = np.flipud(np.fliplr(fillet_tl))
            cx0, cy0 = x1 - r, y1 - r

        cx1, cy1 = cx0 + r, cy0 + r
        sx0, sy0 = max(0, -cx0), max(0, -cy0)
        dx0, dy0 = max(0, cx0), max(0, cy0)
        dx1, dy1 = min(w, cx1), min(h, cy1)
        if dx1 <= dx0 or dy1 <= dy0:
            return
        sub_f = f[sy0 : sy0 + (dy1 - dy0), sx0 : sx0 + (dx1 - dx0)]
        mask[dy0:dy1, dx0:dx1] = np.where(sub_f, value, mask[dy0:dy1, dx0:dx1])

    for ty in range(GRID_H):
        for tx in range(GRID_W):
            if is_road(tx, ty):
                continue
            n = is_road(tx, ty - 1)
            s = is_road(tx, ty + 1)
            west = is_road(tx - 1, ty)
            east = is_road(tx + 1, ty)
            if n and west and is_road(tx - 1, ty - 1):
                apply_corner(tx, ty, "TL", R_INNER, fillet_in_tl, True)
            if n and east and is_road(tx + 1, ty - 1):
                apply_corner(tx, ty, "TR", R_INNER, fillet_in_tl, True)
            if s and west and is_road(tx - 1, ty + 1):
                apply_corner(tx, ty, "BL", R_INNER, fillet_in_tl, True)
            if s and east and is_road(tx + 1, ty + 1):
                apply_corner(tx, ty, "BR", R_INNER, fillet_in_tl, True)

    for ty in range(GRID_H):
        for tx in range(GRID_W):
            if not is_road(tx, ty):
                continue
            n = is_road(tx, ty - 1)
            s = is_road(tx, ty + 1)
            west = is_road(tx - 1, ty)
            east = is_road(tx + 1, ty)
            if not n and not west:
                apply_corner(tx, ty, "TL", R_OUTER, fillet_out_tl, False)
            if not n and not east:
                apply_corner(tx, ty, "TR", R_OUTER, fillet_out_tl, False)
            if not s and not west:
                apply_corner(tx, ty, "BL", R_OUTER, fillet_out_tl, False)
            if not s and not east:
                apply_corner(tx, ty, "BR", R_OUTER, fillet_out_tl, False)

    return mask


def compute_footprint_block_mask(bp, w, h):
    block = np.zeros((h, w), dtype=bool)
    items = list(bp.get("buildings", [])) + list(bp.get("props", []))
    if bp.get("exitTree"):
        items.append(bp["exitTree"])
    for item in items:
        r = item.get("renderRect")
        if r:
            x0 = max(0, int(r["x"]) - 4)
            y0 = max(0, int(r["y"]) - 4)
            x1 = min(w, int(r["x"] + r["w"]) + 4)
            y1 = min(h, int(r["y"] + r["h"]) + 4)
            block[y0:y1, x0:x1] = True
    return block


def make_soft_sprig(rng, style="light"):
    """2-3 delicate curved lawn blades WITHOUT harsh dark outline (matches reference)."""
    S = 2
    cw, ch = 26 * S, 18 * S
    img = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    color = (158, 181, 98, 225) if style == "light" else (92, 114, 52, 215)
    cx = cw / 2
    by = ch - 3 * S
    blades = rng.choice([2, 3, 3])
    for i in range(blades):
        t = i - (blades - 1) / 2.0
        bx = cx + t * 3.8 * S
        bh = rng.uniform(5.8, 9.8) * S * (1.0 - 0.1 * abs(t))
        lean = t * 4.5 * S + rng.uniform(-1.5, 1.5) * S
        bw = 1.65 * S
        pts = [
            (bx - bw, by),
            (bx + lean * 0.4 - bw * 0.45, by - bh * 0.55),
            (bx + lean, by - bh),
            (bx + lean * 0.4 + bw * 0.45, by - bh * 0.55),
            (bx + bw, by),
        ]
        draw.polygon(pts, fill=color)
    return img.resize((cw // S, ch // S), Image.LANCZOS)


def make_clover(rng):
    """Charming 4-leaf clover matching the reference image & Garden Story palette."""
    S = 2
    sz = 30 * S
    img = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    ink = (56, 72, 34, 235)
    fill_main = (138, 174, 86, 255)
    fill_hi = (164, 198, 108, 255)
    cx, cy = sz / 2, sz / 2 - 2 * S

    # Soft ground shadow under clover
    draw.ellipse((cx - 8 * S, cy + 7 * S, cx + 8 * S, cy + 12.5 * S), fill=(72, 88, 42, 95))
    # Stem
    draw.line([(cx, cy + 2 * S), (cx, cy + 10 * S)], fill=ink, width=int(2.6 * S))
    draw.line([(cx, cy + 2 * S), (cx, cy + 10 * S)], fill=(110, 140, 66, 255), width=int(1.2 * S))

    # 4 rounded heart-like clover leaves
    for ang_deg in (45, 135, 225, 315):
        ang = math.radians(ang_deg)
        lx = cx + math.cos(ang) * 5.6 * S
        ly = cy + math.sin(ang) * 5.2 * S
        lr = 4.6 * S
        draw.ellipse((lx - lr, ly - lr, lx + lr, ly + lr), fill=fill_main, outline=ink, width=int(1.5 * S))
        # Soft sunlit highlight dot
        hr = 1.9 * S
        draw.ellipse((lx - hr - 0.8 * S, ly - hr - 0.8 * S, lx + hr - 0.8 * S, ly + hr - 0.8 * S), fill=fill_hi)

    draw.ellipse((cx - 1.5 * S, cy - 1.5 * S, cx + 1.5 * S, cy + 1.5 * S), fill=ink)
    out = img.resize((sz // S, sz // S), Image.LANCZOS)
    return out


def make_wildflower(rng):
    """Tiny storybook wildflower with tiny leaf base and soft olive-ink outline."""
    S = 2
    sz = 22 * S
    img = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    cx, cy = sz / 2, sz / 2
    ink = (62, 74, 38, 220)
    petal = rng.choice([
        (255, 248, 231, 255),  # warm cream daisy
        (247, 222, 124, 255),  # soft buttercup
        (242, 174, 194, 255),  # sakura pink
        (190, 208, 242, 255),  # soft periwinkle
    ])
    center = (238, 184, 68, 255) if petal != (247, 222, 124, 255) else (255, 248, 231, 255)

    # Soft shadow & tiny side leaves
    draw.ellipse((cx - 5 * S, cy + 4 * S, cx + 5 * S, cy + 7.5 * S), fill=(76, 92, 44, 80))
    draw.ellipse((cx - 7 * S, cy + 1.5 * S, cx - 1 * S, cy + 5.5 * S), fill=(116, 146, 68, 255), outline=ink, width=S)
    draw.ellipse((cx + 1 * S, cy + 1.5 * S, cx + 7 * S, cy + 5.5 * S), fill=(116, 146, 68, 255), outline=ink, width=S)

    count = rng.choice([4, 5])
    for i in range(count):
        ang = math.radians(i * (360 / count) + rng.uniform(-8, 8))
        px = cx + math.cos(ang) * 3.8 * S
        py = cy - 1 * S + math.sin(ang) * 3.6 * S
        pr = 2.8 * S
        draw.ellipse((px - pr, py - pr, px + pr, py + pr), fill=petal, outline=ink, width=S)

    cr = 2.1 * S
    draw.ellipse((cx - cr, cy - 1 * S - cr, cx + cr, cy - 1 * S + cr), fill=center)
    return img.resize((sz // S, sz // S), Image.LANCZOS)


def main():
    rng = random.Random(108)
    bp = json.loads(BLUEPRINT.read_text(encoding="utf-8"))
    src = np.asarray(Image.open(SRC_MAP).convert("RGB"), dtype=np.uint8)
    h, w, _ = src.shape
    print(f"Loaded source map: {w}x{h}")

    # 1. Clean decor mask (erosion removes tiny 1-2px dirt pebbles so rounded outer bends stay clean)
    r = src[:, :, 0].astype(np.int16)
    g = src[:, :, 1].astype(np.int16)
    b = src[:, :, 2].astype(np.int16)

    is_flat_grass = (
        (np.abs(r - 127) <= 22)
        & (np.abs(g - 145) <= 24)
        & (np.abs(b - 77) <= 22)
        & (g > r + 6)
    )
    is_flat_dirt = (
        (r >= 180) & (r <= 232)
        & (g >= 156) & (g <= 208)
        & (b >= 116) & (b <= 172)
        & (r >= g) & (g >= b)
        & ((r - b) >= 22) & ((r - b) <= 80)
    )
    raw_decor = ~(is_flat_grass | is_flat_dirt)
    decor_clean = Image.fromarray((raw_decor * 255).astype(np.uint8), "L")
    decor_clean = decor_clean.filter(ImageFilter.MinFilter(3)).filter(ImageFilter.MaxFilter(5))
    decor_mask = np.asarray(decor_clean) > 0
    print(f"Protected decor coverage: {decor_mask.mean()*100:.2f}%")

    # 2. Rounded road mask + smooth macro flowing wave (like reference)
    road_mask = build_rounded_road_mask(bp["layers"]["ground"], w, h)
    dirt_fill = build_tiled_dirt(w, h, target_rgb=(210, 184, 148))
    grass_fill = build_grass_fill(w, h, rng_seed=42, base_rgb=(127, 145, 77))

    road_sdf = np.asarray(
        Image.fromarray((road_mask * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(9.0)),
        dtype=np.float32,
    ) / 255.0

    # Gentle organic flowing curves (~70-90px wave length) along roads
    nrng = np.random.default_rng(19)
    n_grid = nrng.uniform(-1.0, 1.0, (h // 32 + 2, w // 32 + 2)).astype(np.float32)
    n_img = Image.fromarray(np.clip((n_grid * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8), "L")
    n_img = n_img.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(5.0))
    wave = (np.asarray(n_img, dtype=np.float32) / 255.0 - 0.5) * 0.34

    wavy_grass = (road_sdf + wave) < 0.50

    # 3. Draw a continuous fused jagged grass-blade fringe right into the grass mask!
    #    Compute smooth normal vector pointing from grass INTO dirt using gradient of road_sdf.
    gx = np.zeros_like(road_sdf)
    gy = np.zeros_like(road_sdf)
    gx[:, 1:-1] = (road_sdf[:, 2:] - road_sdf[:, :-2]) * 0.5
    gy[1:-1, :] = (road_sdf[2:, :] - road_sdf[:-2, :]) * 0.5

    # Extract 1px edge contour where wavy_grass meets dirt
    exact_edge = (
        wavy_grass
        & (
            ~np.roll(wavy_grass, 1, axis=0)
            | ~np.roll(wavy_grass, -1, axis=0)
            | ~np.roll(wavy_grass, 1, axis=1)
            | ~np.roll(wavy_grass, -1, axis=1)
        )
    )
    eys, exs = np.nonzero(exact_edge)
    valid = (exs >= 6) & (exs < w - 6) & (eys >= 6) & (eys < h - 6)
    exs, eys = exs[valid], eys[valid]

    fringe_img = Image.fromarray((wavy_grass * 255).astype(np.uint8), "L")
    fdraw = ImageDraw.Draw(fringe_img)

    # Place tight overlapping pointed grass-blade teeth along the contour
    # In 3/4 top-down RPG perspective, grass ALWAYS grows UPWARD (dy < 0) — never upside-down!
    cell = 6
    seen = set()
    indices = list(range(len(exs)))
    rng.shuffle(indices)
    for idx in indices:
        x, y = int(exs[idx]), int(eys[idx])
        key = (x // cell, y // cell)
        if key in seen:
            continue
        seen.add(key)

        nx, ny = float(gx[y, x]), float(gy[y, x])
        mag = math.hypot(nx, ny)
        if mag < 1e-4:
            continue
        nx /= mag
        ny /= mag

        # Top edge of horizontal road (grass above dirt, normal pointing DOWN):
        # keep it a soft wavy turf overhang lip — ZERO upside-down downward spikes!
        if ny > 0.25:
            # Small soft rounded bump along the turf lip (no sharp downward tooth)
            if rng.random() < 0.75:
                rad = rng.uniform(2.6, 5.0)
                fdraw.ellipse((x - rad, y - rad * 0.8, x + rad, y + rad * 0.9), fill=255)
            continue

        # Bottom edge of horizontal road (ny < -0.25, grass below dirt):
        # grass grows UPWARD naturally over the road edge.
        if ny < -0.25:
            base_dx = nx * 0.32
            base_dy = -0.95
            tx, ty = 1.0, 0.0
            max_len = 13.0
        else:
            # Left & right edges of vertical roads: grass grows UPWARD and gently inward toward the road
            base_dx = nx * 0.56
            base_dy = -0.82
            tx, ty = 0.0, 1.0
            max_len = 11.5

        bmag = math.hypot(base_dx, base_dy)
        base_dx /= bmag
        base_dy /= bmag

        blades_here = 2 if rng.random() < 0.65 else 1
        for _ in range(blades_here):
            angle_jitter = rng.uniform(-0.34, 0.34)
            ca, sa = math.cos(angle_jitter), math.sin(angle_jitter)
            dx = base_dx * ca - base_dy * sa
            dy = base_dx * sa + base_dy * ca
            # Guarantee every blade points upward (dy < -0.2)
            if dy > -0.2:
                dy = -0.2
                dmag = math.hypot(dx, dy)
                dx /= dmag
                dy /= dmag

            length = rng.uniform(5.8, max_len)
            half_w = rng.uniform(2.6, 4.9)
            ox = tx * rng.uniform(-2.2, 2.2)
            oy = ty * rng.uniform(-2.2, 2.2)

            bx, by = x + ox - nx * 2.0, y + oy + 1.5
            tip_x = bx + dx * length
            tip_y = by + dy * length
            px_l = bx + (-dy) * half_w
            py_l = by + dx * half_w
            px_r = bx - (-dy) * half_w
            py_r = by - dx * half_w
            fdraw.polygon([(px_l, py_l), (tip_x, tip_y), (px_r, py_r)], fill=255)

    # Slight smooth anti-aliasing on fused fringe mask
    fused_grass_blur = np.asarray(fringe_img.filter(ImageFilter.GaussianBlur(0.85)), dtype=np.float32) / 255.0
    fused_grass = fused_grass_blur >= 0.48
    fused_u8 = (fused_grass * 255).astype(np.uint8)
    fused_pil = Image.fromarray(fused_u8, "L")

    # 4. Derive soft warm dirt drop-shadow & hand-drawn olive-ink contour outline
    #    Drop shadow shifted subtly down-right (light from top-left, consistent with game!)
    shadow_shifted = Image.new("L", (w, h), 0)
    shadow_shifted.paste(fused_pil, (3, 4))
    shadow_soft = np.asarray(shadow_shifted.filter(ImageFilter.GaussianBlur(2.8)), dtype=np.float32) / 255.0
    shadow_on_dirt = np.clip(shadow_soft * (1.0 - fused_grass_blur), 0.0, 1.0)

    # Inner dark-olive rim outline (approx 2 px crisp edge matching Garden Story ink style)
    eroded_2 = np.asarray(fused_pil.filter(ImageFilter.MinFilter(5)), dtype=np.float32) / 255.0
    eroded_5 = np.asarray(fused_pil.filter(ImageFilter.MinFilter(11)), dtype=np.float32) / 255.0
    outline_rim = np.clip((fused_grass_blur - eroded_2) * 1.15, 0.0, 1.0)
    edge_shade = np.clip((eroded_2 - eroded_5) * 0.65, 0.0, 1.0)

    # 5. Composite dirt + grass + warm shadow + olive-ink jagged edge
    out = np.where(is_flat_dirt[:, :, None], src, dirt_fill).astype(np.float32)

    # Subtle hand-painted dirt smudges inside the road (well away from grass edge)
    road_interior = (~fused_grass) & (~decor_mask) & (np.asarray(fused_pil.filter(ImageFilter.GaussianBlur(6.0))) < 5)
    smudge_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(smudge_layer, "RGBA")
    iys, ixs = np.nonzero(road_interior)
    if len(ixs) > 0:
        smudge_bucket = set()
        for _ in range(360):
            k = rng.randrange(len(ixs))
            sx, sy = int(ixs[k]), int(iys[k])
            bk = (sx // 90, sy // 90)
            if bk in smudge_bucket:
                continue
            smudge_bucket.add(bk)
            sw = rng.uniform(7, 17)
            sh = rng.uniform(3.2, 6.0)
            s_col = rng.choice([(184, 152, 114, 95), (176, 144, 106, 85), (194, 166, 128, 80)])
            sdraw.ellipse((sx - sw, sy - sh, sx + sw, sy + sh), fill=s_col)
    smudge_arr = np.asarray(smudge_layer, dtype=np.float32)
    sa = smudge_arr[:, :, 3:4] / 255.0
    out = out * (1.0 - sa) + smudge_arr[:, :, :3] * sa

    # Apply warm dirt drop-shadow directly underneath jagged grass fringe
    shadow_col = np.array([156.0, 128.0, 92.0], dtype=np.float32)
    out = out * (1.0 - shadow_on_dirt[:, :, None] * 0.56) + shadow_col * (shadow_on_dirt[:, :, None] * 0.56)

    # Blend grass lawn cleanly using anti-aliased fused_grass_blur
    g_src = np.where(is_flat_dirt[:, :, None], grass_fill, src).astype(np.float32)
    # Soft sunlit inner grass band right next to the rim (gives cozy lifted turf feel)
    sunlit_edge = np.clip((eroded_2 - eroded_5) * 0.55, 0.0, 1.0)
    g_shaded = g_src * (1.0 - edge_shade[:, :, None] * 0.25) + np.array([148.0, 168.0, 88.0], dtype=np.float32) * (sunlit_edge[:, :, None] * 0.32)
    # Muted olive-ink rim outline matching our game's warm dark outlines
    rim_ink = np.array([76.0, 92.0, 44.0], dtype=np.float32)
    g_rimmed = g_shaded * (1.0 - outline_rim[:, :, None] * 0.88) + rim_ink * (outline_rim[:, :, None] * 0.88)

    fg_a = fused_grass_blur[:, :, None]
    out = out * (1.0 - fg_a) + g_rimmed * fg_a

    out_img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # 6. Scatter cohesive lawn details (soft light/dark grass sprigs, 4-leaf clovers, tiny flowers)
    fp_block = compute_footprint_block_mask(bp, w, h)
    # Keep details cleanly inside grass (not touching jagged rim) and padded away from trees/ponds/buildings
    decor_padded = np.asarray(decor_clean.filter(ImageFilter.GaussianBlur(8.0))) > 6
    safe_grass = (eroded_5 > 0.9) & (~decor_padded) & (~fp_block)
    road_band_near = np.asarray(
        Image.fromarray(((~fused_grass) * 255).astype(np.uint8), "L").filter(ImageFilter.GaussianBlur(24.0))
    ) > 3
    near_lawn = safe_grass & road_band_near

    detail_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    occupied = {}
    CELL = 52

    def try_place(x, y, sprite, min_dist=46):
        bx, by = x // CELL, y // CELL
        md2 = min_dist ** 2
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for px, py in occupied.get((bx + dx, by + dy), ()):
                    if (x - px) ** 2 + (y - py) ** 2 < md2:
                        return False
        occupied.setdefault((bx, by), []).append((x, y))
        detail_layer.alpha_composite(sprite, (x - sprite.width // 2, y - sprite.height // 2))
        return True

    # 6a. Rich roadside details (sprigs + occasional 4-leaf clovers & tiny flowers)
    nys, nxs = np.nonzero(near_lawn)
    placed_near = 0
    if len(nxs) > 0:
        for _ in range(1800):
            k = rng.randrange(len(nxs))
            x, y = int(nxs[k]), int(nys[k])
            roll = rng.random()
            if roll < 0.14:
                sp = make_clover(rng)
                if try_place(x, y, sp, 58):
                    placed_near += 1
            elif roll < 0.30:
                sp = make_wildflower(rng)
                if try_place(x, y, sp, 52):
                    placed_near += 1
            elif roll < 0.65:
                sp = make_soft_sprig(rng, style="dark")
                if try_place(x, y, sp, 44):
                    placed_near += 1
            else:
                sp = make_soft_sprig(rng, style="light")
                if try_place(x, y, sp, 44):
                    placed_near += 1

    # 6b. Gentle open-meadow grass sprigs, clovers & wildflowers across the rest of the map (incl. bottom forest!)
    ays, axs = np.nonzero(safe_grass & (~near_lawn))
    placed_meadow = 0
    if len(axs) > 0:
        for _ in range(950):
            k = rng.randrange(len(axs))
            x, y = int(axs[k]), int(ays[k])
            roll = rng.random()
            if roll < 0.14:
                sp = make_clover(rng)
                if try_place(x, y, sp, 78):
                    placed_meadow += 1
            elif roll < 0.32:
                sp = make_wildflower(rng)
                if try_place(x, y, sp, 72):
                    placed_meadow += 1
            elif roll < 0.66:
                sp = make_soft_sprig(rng, style="light")
                if try_place(x, y, sp, 66):
                    placed_meadow += 1
            else:
                sp = make_soft_sprig(rng, style="dark")
                if try_place(x, y, sp, 66):
                    placed_meadow += 1

    out_img = Image.alpha_composite(out_img, detail_layer)

    # 7. Restore protected trees, rocks, and ponds 100% cleanly on top
    final_arr = np.asarray(out_img.convert("RGB"), dtype=np.uint8).copy()
    final_arr[decor_mask] = src[decor_mask]
    final_img = Image.fromarray(final_arr, "RGB")

    OUT_MAP.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(OUT_MAP, format="WEBP", quality=92, method=4)
    print(f"Saved {OUT_MAP} ({final_img.size[0]}x{final_img.size[1]}, {OUT_MAP.stat().st_size:,} bytes)")
    print(f"Placed details: roadside={placed_near}, meadow={placed_meadow}")

    # 8. Save 3 zoomed-in inspection crops
    SCRATCH.mkdir(parents=True, exist_ok=True)
    crops = {
        "preview-turn-nw.png": (360, 480, 960, 1080),
        "preview-crossroads.png": (1650, 1650, 2250, 2250),
        "preview-l-bend-se.png": (2760, 2100, 3360, 2700),
    }
    for name, box in crops.items():
        final_img.crop(box).save(SCRATCH / name)
        print(f"Saved crop {SCRATCH / name}")


if __name__ == "__main__":
    main()
