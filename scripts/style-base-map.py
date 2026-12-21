#!/usr/bin/env python3
"""
Round road corners/intersections and add smooth, seamless Garden Story-style
organic grass edging & hand-drawn grass tufts along every road edge of
public/assets/map/base-map.webp.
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

# Generous rounded radii for unmistakable soft storybook bends
R_INNER = 54  # inner grass corners at T-junctions, crossroads & L-bends
R_OUTER = 58  # outer dirt corners on L-bends & dead-ends


def build_tiled_dirt(w, h, target_rgb=(210, 184, 148)):
    tex = Image.open(DIRT_TEX).convert("RGB").resize((512, 512), Image.LANCZOS)
    arr = np.asarray(tex, dtype=np.float32)
    mean_rgb = arr.mean(axis=(0, 1))
    matched = np.clip((arr - mean_rgb) * 0.62 + np.array(target_rgb, dtype=np.float32), 0, 255).astype(np.uint8)
    tile_img = Image.fromarray(matched, "RGB")

    out = Image.new("RGB", (w, h))
    for y in range(0, h, 512):
        for x in range(0, w, 512):
            out.paste(tile_img, (x, y))
    return np.asarray(out, dtype=np.uint8)


def build_grass_fill(w, h, rng_seed=42, base_rgb=(127, 145, 77)):
    rng = np.random.default_rng(rng_seed)
    coarse = rng.normal(0, 4.2, (h // 44 + 1, w // 44 + 1)).astype(np.float32)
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

    # Round inner grass corners -> widen junctions & turns smoothly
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

    # Round outer road bends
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
            x0 = max(0, int(r["x"]) - 6)
            y0 = max(0, int(r["y"]) - 6)
            x1 = min(w, int(r["x"] + r["w"]) + 6)
            y1 = min(h, int(r["y"] + r["h"]) + 6)
            block[y0:y1, x0:x1] = True
    return block


def make_tuft_sprite(scale, rng, variant="road"):
    """Render an anti-aliased (2x supersampled) cozy curved grass tuft sprite."""
    S = 2
    cw, ch = int(42 * scale) * S, int(36 * scale) * S
    img = Image.new("RGBA", (cw, ch), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")

    ink = (56, 70, 36, 225)
    palette = [
        (106, 128, 60, 255),
        (127, 149, 75, 255),
        (146, 172, 88, 255),
        (164, 190, 100, 255),
    ]
    cx = cw / 2.0
    base_y = ch - 5 * S

    blades = rng.choice([2, 3, 3, 4])
    for i in range(blades):
        t = i - (blades - 1) / 2.0
        bx = cx + t * 4.2 * scale * S
        bh = rng.uniform(9.5, 15.5) * scale * S * (1.0 - 0.12 * abs(t))
        lean = t * 5.2 * scale * S + rng.uniform(-1.5, 1.5) * scale * S
        bw = 2.6 * scale * S

        # Quadratic bezier curved grass blade
        pts = []
        steps = 6
        for k in range(steps + 1):
            u = k / steps
            # left curve
            px = (1 - u) ** 2 * (bx - bw) + 2 * (1 - u) * u * (bx + lean * 0.25 - bw * 0.5) + u ** 2 * (bx + lean)
            py = (1 - u) ** 2 * base_y + 2 * (1 - u) * u * (base_y - bh * 0.55) + u ** 2 * (base_y - bh)
            pts.append((px, py))
        for k in range(steps - 1, -1, -1):
            u = k / steps
            px = (1 - u) ** 2 * (bx + bw) + 2 * (1 - u) * u * (bx + lean * 0.35 + bw * 0.5) + u ** 2 * (bx + lean)
            py = (1 - u) ** 2 * base_y + 2 * (1 - u) * u * (base_y - bh * 0.55) + u ** 2 * (base_y - bh)
            pts.append((px, py))

        fill = rng.choice(palette if variant == "road" else palette[1:3])
        draw.polygon(pts, fill=fill)
        draw.line(pts + [pts[0]], fill=ink, width=max(1, int(1.3 * S)), joint="curve")

    # Small soft turf shadow right at the base so tuft sits organically in grass
    out = img.resize((max(1, cw // S), max(1, ch // S)), Image.LANCZOS)
    return out


def make_flower_sprite(rng):
    S = 2
    sz = 18 * S
    img = Image.new("RGBA", (sz, sz), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img, "RGBA")
    cx = cy = sz / 2
    ink = (56, 70, 36, 210)
    petal = rng.choice([
        (255, 248, 231, 255),
        (246, 224, 134, 255),
        (242, 178, 196, 255),
    ])
    for ang_deg in (0, 72, 144, 216, 288):
        ang = math.radians(ang_deg)
        px = cx + math.cos(ang) * 4.0 * S
        py = cy + math.sin(ang) * 4.0 * S
        r = 2.9 * S
        draw.ellipse((px - r, py - r, px + r, py + r), fill=petal, outline=ink, width=S)
    cr = 2.2 * S
    draw.ellipse((cx - cr, cy - cr, cx + cr, cy + cr), fill=(242, 195, 78, 255))
    return img.resize((sz // S, sz // S), Image.LANCZOS)


def main():
    rng = random.Random(42)
    bp = json.loads(BLUEPRINT.read_text(encoding="utf-8"))
    src = np.asarray(Image.open(SRC_MAP).convert("RGB"), dtype=np.uint8)
    h, w, _ = src.shape
    print(f"Loaded source map: {w}x{h}")

    # 1. Detect flat grass & flat dirt pixels so trees/rocks/ponds stay protected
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
        (r >= 182) & (r <= 232)
        & (g >= 158) & (g <= 208)
        & (b >= 118) & (b <= 170)
        & (r >= g) & (g >= b)
        & ((r - b) >= 24) & ((r - b) <= 78)
    )
    raw_decor = ~(is_flat_grass | is_flat_dirt)
    decor_mask = np.asarray(
        Image.fromarray((raw_decor * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(5))
    ) > 0

    # 2. Build generously rounded road mask
    road_mask = build_rounded_road_mask(bp["layers"]["ground"], w, h)
    dirt_fill = build_tiled_dirt(w, h, target_rgb=(210, 184, 148))
    grass_fill = build_grass_fill(w, h, rng_seed=42, base_rgb=(127, 145, 77))

    # Build wavy organic road edge mask using low-frequency noise thresholded on a blurred road mask!
    road_pil = Image.fromarray((road_mask * 255).astype(np.uint8), "L")
    # Smooth Gaussian blur creates a continuous anti-aliased distance field along the rounded bends
    road_sdf = np.asarray(road_pil.filter(ImageFilter.GaussianBlur(7.5)), dtype=np.float32) / 255.0

    # Add smooth organic wave noise (coherent low-frequency lumps) along the road border so edges feel natural
    nrng = np.random.default_rng(7)
    noise_small = nrng.uniform(-1.0, 1.0, (h // 18 + 1, w // 18 + 1)).astype(np.float32)
    noise_img = Image.fromarray(np.clip((noise_small * 0.5 + 0.5) * 255, 0, 255).astype(np.uint8), "L")
    noise_img = noise_img.resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(3.2))
    wave = (np.asarray(noise_img, dtype=np.float32) / 255.0 - 0.5) * 0.24

    # Soft wavy grass-vs-dirt boundary (zero gaps, zero squares!)
    soft_field = np.clip((road_sdf + wave - 0.52) * 14.0 + 0.5, 0.0, 1.0)
    wavy_road = soft_field >= 0.5

    # 3. Composite ground: original where unchanged, dirt_fill on rounded inner fillets, grass_fill on outer bends
    out = src.astype(np.float32)

    # First ensure base grass/dirt transitions seamlessly
    to_dirt = wavy_road & (~is_flat_dirt) & (~decor_mask)
    to_grass = (~wavy_road) & is_flat_dirt & (~decor_mask)
    out[to_dirt] = dirt_fill[to_dirt]
    out[to_grass] = grass_fill[to_grass]

    # Soft anti-aliased grass lip + subtle warm dirt shadow bevel along the exact organic contour
    # Grass lip slightly darker olive-green at the immediate seam
    seam_band = np.clip(1.0 - np.abs(soft_field - 0.42) / 0.30, 0.0, 1.0) * (~wavy_road) * (~decor_mask)
    rim_color = np.array([109.0, 129.0, 64.0], dtype=np.float32)
    out = out * (1.0 - seam_band[:, :, None] * 0.55) + rim_color * (seam_band[:, :, None] * 0.55)

    # Warm soil bevel just inside the dirt edge
    dirt_bevel = np.clip(1.0 - np.abs(soft_field - 0.68) / 0.28, 0.0, 1.0) * wavy_road * (~decor_mask)
    bevel_color = np.array([170.0, 144.0, 108.0], dtype=np.float32)
    out = out * (1.0 - dirt_bevel[:, :, None] * 0.52) + bevel_color * (dirt_bevel[:, :, None] * 0.52)

    # Tiny crisp blend directly across the 2px transition line (anti-alias)
    aa_band = (soft_field > 0.15) & (soft_field < 0.85) & (~decor_mask)
    if np.any(aa_band):
        a = soft_field[aa_band][:, None]
        g_col = np.where(is_flat_dirt[aa_band][:, None], grass_fill[aa_band], src[aa_band]).astype(np.float32)
        d_col = np.where(is_flat_dirt[aa_band][:, None], src[aa_band], dirt_fill[aa_band]).astype(np.float32)
        # Apply subtle bevel/rim tint in blend
        g_col = g_col * 0.72 + rim_color * 0.28
        d_col = d_col * 0.76 + bevel_color * 0.24
        out[aa_band] = g_col * (1.0 - a) + d_col * a

    out_img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), "RGB").convert("RGBA")

    # 4. Place anti-aliased curved grass tufts hugging the organic wavy contour
    exact_edge = (
        wavy_road
        & (
            ~np.roll(wavy_road, 1, axis=0)
            | ~np.roll(wavy_road, -1, axis=0)
            | ~np.roll(wavy_road, 1, axis=1)
            | ~np.roll(wavy_road, -1, axis=1)
        )
        & (~decor_mask)
    )
    eys, exs = np.nonzero(exact_edge)
    valid = (exs >= 4) & (exs < w - 4) & (eys >= 4) & (eys < h - 4)
    exs, eys = exs[valid], eys[valid]

    tuft_points = []
    min_dist_sq = 34 ** 2
    bucket = {}
    CELL = 34
    order = list(range(len(exs)))
    rng.shuffle(order)
    for idx in order:
        x, y = int(exs[idx]), int(eys[idx])
        bx, by = x // CELL, y // CELL
        too_close = False
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                for px, py in bucket.get((bx + dx, by + dy), ()):
                    if (x - px) ** 2 + (y - py) ** 2 < min_dist_sq:
                        too_close = True
                        break
                if too_close:
                    break
            if too_close:
                break
        if too_close:
            continue

        # Nudge slightly onto grass side
        best_x, best_y = x, y
        for step in (5, 9, 13):
            found = False
            for ox, oy in ((0, -step), (0, step), (-step, 0), (step, 0)):
                nx, ny = x + ox, y + oy
                if 0 <= nx < w and 0 <= ny < h and not wavy_road[ny, nx]:
                    best_x, best_y = nx, ny
                    found = True
                    break
            if found:
                break

        if decor_mask[best_y, best_x]:
            continue
        bucket.setdefault((bx, by), []).append((x, y))
        tuft_points.append((best_x, best_y))

    tuft_points.sort(key=lambda pt: pt[1])
    tuft_layer = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    for tx, ty in tuft_points:
        sprite = make_tuft_sprite(rng.uniform(0.82, 1.15), rng, variant="road")
        tuft_layer.alpha_composite(sprite, (tx - sprite.width // 2, ty - sprite.height + 5))

    # Sparse roadside grass sprigs & tiny pastel wildflowers in open grass near roads
    fp_block = compute_footprint_block_mask(bp, w, h)
    outer_34 = np.asarray(Image.fromarray((wavy_road * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(75))) > 0
    outer_6 = np.asarray(Image.fromarray((wavy_road * 255).astype(np.uint8), "L").filter(ImageFilter.MaxFilter(15))) > 0
    outer_grass_band = outer_34 & (~outer_6) & (~decor_mask) & (~fp_block)
    oys, oxs = np.nonzero(outer_grass_band)
    if len(oxs) > 0:
        s_bucket = {}
        SCELL = 78
        for _ in range(420):
            k = rng.randrange(len(oxs))
            x, y = int(oxs[k]), int(oys[k])
            sbx, sby = x // SCELL, y // SCELL
            if (sbx, sby) in s_bucket:
                continue
            s_bucket[(sbx, sby)] = True
            if rng.random() < 0.2:
                fl = make_flower_sprite(rng)
                tuft_layer.alpha_composite(fl, (x - fl.width // 2, y - fl.height // 2))
            else:
                sp = make_tuft_sprite(rng.uniform(0.68, 0.90), rng, variant="grass")
                tuft_layer.alpha_composite(sp, (x - sp.width // 2, y - sp.height + 5))

    out_img = Image.alpha_composite(out_img, tuft_layer)

    # 5. Restore protected trees, rocks, and ponds 100% cleanly on top
    final_arr = np.asarray(out_img.convert("RGB"), dtype=np.uint8).copy()
    final_arr[decor_mask] = src[decor_mask]
    final_img = Image.fromarray(final_arr, "RGB")

    OUT_MAP.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(OUT_MAP, format="WEBP", quality=92, method=6)
    print(f"Saved {OUT_MAP} ({final_img.size[0]}x{final_img.size[1]}, {OUT_MAP.stat().st_size:,} bytes)")
    print(f"Tufts drawn: {len(tuft_points)}")

    # 6. Save zoomed-in inspection crops including outer L-bend!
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
