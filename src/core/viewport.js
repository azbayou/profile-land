import { tileDistance } from './BlueprintLoader.js';

/**
 * True only for full desktop viewports (guards short mobile landscape screens like 844x390).
 */
export function isDesktopViewport(viewportWidth, viewportHeight = 800) {
  return (Number(viewportWidth) || 0) >= 1024 && (Number(viewportHeight) || 0) >= 600;
}

/**
 * Adaptive zoom curve:
 * - Desktop (>= 1024x600): ~0.90–1.00
 * - Mobile Landscape (width >= height): ~0.88–0.92 (exact 0.90 at 844x390)
 * - Mobile Portrait (height > width): ~0.80–0.86 (clear faces + Townhall framing)
 */
export function computeResponsiveZoom(viewportWidth, viewportHeight = 800) {
  const w = Math.max(320, Number(viewportWidth) || 320);
  const h = Math.max(320, Number(viewportHeight) || 320);

  if (isDesktopViewport(w, h)) {
    const limiting = Math.min(w, h * 1.35);
    const t = Math.min(1, Math.max(0, (limiting - 720) / 720));
    return Number((0.9 + t * 0.1).toFixed(2));
  }

  if (h > w) {
    const t = Math.max(0, Math.min(1, (w - 340) / 220));
    return Number((0.81 + t * 0.04).toFixed(2));
  }

  const t = Math.max(0, Math.min(1, (w - 640) / 380));
  return Number((0.88 + t * 0.04).toFixed(2));
}

/**
 * Computes responsive card bounds for Title and Character Select scenes across
 * desktop, mobile landscape, and mobile portrait viewports.
 */
export function computeMenuCardLayout(
  viewportWidth,
  viewportHeight,
  artWidth,
  artHeight,
  kind = 'title',
) {
  const w = Math.max(320, Number(viewportWidth) || 320);
  const h = Math.max(320, Number(viewportHeight) || 320);
  const aw = Math.max(1, Number(artWidth) || 1);
  const ah = Math.max(1, Number(artHeight) || 1);
  const isDesktop = isDesktopViewport(w, h);
  const isPortrait = h > w;

  let maxW;
  let maxH;
  let cy;
  if (isDesktop) {
    maxW = Math.max(320, Math.min(w * 0.34, 480));
    maxH = h * (kind === 'select' ? 0.54 : 0.36);
    cy = h * 0.5;
  } else if (isPortrait) {
    maxW = w * (kind === 'select' ? 0.93 : 0.92);
    maxH = h * (kind === 'select' ? 0.68 : 0.56);
    cy = h * (kind === 'select' ? 0.43 : 0.47);
  } else {
    maxW = w * (kind === 'select' ? 0.78 : 0.72);
    maxH = h * (kind === 'select' ? 0.88 : 0.74);
    cy = h * (kind === 'select' ? 0.5 : 0.455);
  }

  const scale = Math.min(maxW / aw, maxH / ah);
  const width = aw * scale;
  const height = ah * scale;
  const cx = w / 2;
  return {
    width,
    height,
    x: cx - width / 2,
    y: cy - height / 2,
    cx,
    cy,
    scale,
    isDesktop,
    isPortrait,
  };
}

/**
 * Minimap defaults open on full desktops and collapsed on phones (portrait & landscape).
 */
export function shouldDefaultMinimapOpen(viewportWidth, viewportHeight = 800) {
  return isDesktopViewport(viewportWidth, viewportHeight);
}

/**
 * Active bottom-left touch region where first thumb press spawns the floating analog joystick.
 */
export function isPointInJoystickZone(x, y, viewportWidth, viewportHeight) {
  const vw = Math.max(1, Number(viewportWidth) || 1);
  const vh = Math.max(1, Number(viewportHeight) || 1);
  const isPortrait = vh > vw;
  const maxX = vw * (isPortrait ? 0.64 : 0.46);
  const minY = vh * (isPortrait ? 0.54 : 0.42);
  return x >= 0 && x <= maxX && y >= minY && y <= vh;
}

/**
 * Keeps the spawned floating analog ring fully inside the visible viewport edges.
 */
export function clampFloatingJoystickOrigin(x, y, viewportWidth, viewportHeight, margin = 56) {
  const vw = Math.max(margin * 2, Number(viewportWidth) || margin * 2);
  const vh = Math.max(margin * 2, Number(viewportHeight) || margin * 2);
  return {
    x: Math.round(Math.max(margin, Math.min(vw - margin, x))),
    y: Math.round(Math.max(margin, Math.min(vh - margin, y))),
  };
}

/**
 * Checks whether a clicked building is within the allowed Euclidean tile distance.
 */
export function evaluateBuildingClick(playerTile, building, maxTiles = 20) {
  if (!playerTile || !building?.entranceTile) {
    return { allowed: false, distanceTiles: Infinity, message: 'Cannot reach that building.' };
  }

  const dist = tileDistance(playerTile, building.entranceTile);
  if (dist > maxTiles) {
    return {
      allowed: false,
      distanceTiles: dist,
      message: `Too far away! Walk closer to visit ${building.label}.`,
    };
  }

  return {
    allowed: true,
    distanceTiles: dist,
    message: null,
  };
}

/**
 * Sanitizes player-entered character name for safe display across HUD, nameplate, and dialogues.
 */
export function sanitizePlayerName(raw, fallback = 'Adventurer', maxLength = 20) {
  const cleaned = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

/**
 * Replaces `{playerName}` tokens inside NPC dialogue lines with the sanitized player name.
 */
export function formatDialogueLines(lines, playerName) {
  const safeName = sanitizePlayerName(playerName);
  if (!Array.isArray(lines)) return [];
  return lines.map((line) => String(line ?? '').replaceAll('{playerName}', safeName));
}

/**
 * Computes screen position for floating action buttons (Talk/Enter/Exit) right beside
 * the player character, flipping to the left near the right viewport edge and clamping safely.
 */
export function computeNearCharacterAnchor(
  screenX,
  screenY,
  boxW = 190,
  boxH = 92,
  viewportW = 1280,
  viewportH = 720,
) {
  const marginX = 12;
  const marginTop = 64;
  const marginBottom = 20;
  const offsetX = 54;

  let left = screenX + offsetX;
  if (left + boxW > viewportW - marginX) {
    left = screenX - boxW - offsetX;
  }
  left = Math.max(marginX, Math.min(viewportW - boxW - marginX, left));

  let top = screenY - boxH * 0.65;
  top = Math.max(marginTop, Math.min(viewportH - boxH - marginBottom, top));

  return { left: Math.round(left), top: Math.round(top) };
}

/**
 * Computes the 12-frond layered "pushing through foliage" opening curtain layout.
 * Wave 1 (center & lower fronds) opens first to reveal the village center;
 * Wave 2 (sides & top canopy) sweeps outward/upward past screen corners with a slight forward zoom.
 */
export function computeFrondCurtainLayout(width = 1280, height = 720) {
  const w = Math.max(320, Number(width) || 1280);
  const h = Math.max(320, Number(height) || 720);
  const cx = w / 2;
  const cy = h / 2;
  const maxDim = Math.max(w, h);
  const baseUnit = maxDim * 0.62;

  const specs = [
    // Wave 2 — Back canopy layer (darker tint, lingers slightly longer at top/corners)
    {
      textureKey: 'curtain_frond_2',
      flipX: false,
      startX: cx - w * 0.34,
      startY: cy - h * 0.28,
      endX: cx - w * 1.12,
      endY: cy - h * 0.98,
      startAngle: 142,
      endAngle: 112,
      scaleMul: 1.18,
      zoomMul: 1.22,
      tint: 0xbfd4b0,
      depth: 92,
      delayMs: 210,
      durationMs: 910,
    },
    {
      textureKey: 'curtain_frond_2',
      flipX: true,
      startX: cx + w * 0.34,
      startY: cy - h * 0.28,
      endX: cx + w * 1.12,
      endY: cy - h * 0.98,
      startAngle: -142,
      endAngle: -112,
      scaleMul: 1.18,
      zoomMul: 1.22,
      tint: 0xbfd4b0,
      depth: 93,
      delayMs: 225,
      durationMs: 930,
    },
    {
      textureKey: 'curtain_frond_3',
      flipX: false,
      startX: cx,
      startY: cy - h * 0.26,
      endX: cx - w * 0.08,
      endY: cy - h * 1.16,
      startAngle: 176,
      endAngle: 158,
      scaleMul: 1.22,
      zoomMul: 1.24,
      tint: 0xbfd4b0,
      depth: 94,
      delayMs: 245,
      durationMs: 940,
    },
    {
      textureKey: 'curtain_frond_2',
      flipX: false,
      startX: cx - w * 0.36,
      startY: cy + h * 0.28,
      endX: cx - w * 1.16,
      endY: cy + h * 0.94,
      startAngle: 18,
      endAngle: -12,
      scaleMul: 1.16,
      zoomMul: 1.2,
      tint: 0xbfd4b0,
      depth: 95,
      delayMs: 175,
      durationMs: 850,
    },
    {
      textureKey: 'curtain_frond_2',
      flipX: true,
      startX: cx + w * 0.36,
      startY: cy + h * 0.28,
      endX: cx + w * 1.16,
      endY: cy + h * 0.94,
      startAngle: -18,
      endAngle: 12,
      scaleMul: 1.16,
      zoomMul: 1.2,
      tint: 0xbfd4b0,
      depth: 95,
      delayMs: 185,
      durationMs: 860,
    },

    // Wave 2 — Mid layer (sweeping sides & upper overhang fronds)
    {
      textureKey: 'curtain_frond_1',
      flipX: false,
      startX: cx - w * 0.24,
      startY: cy + h * 0.04,
      endX: cx - w * 1.14,
      endY: cy + h * 0.14,
      startAngle: 52,
      endAngle: 22,
      scaleMul: 1.14,
      zoomMul: 1.22,
      tint: 0xddeacc,
      depth: 96,
      delayMs: 155,
      durationMs: 820,
    },
    {
      textureKey: 'curtain_frond_1',
      flipX: true,
      startX: cx + w * 0.24,
      startY: cy + h * 0.04,
      endX: cx + w * 1.14,
      endY: cy + h * 0.14,
      startAngle: -52,
      endAngle: -22,
      scaleMul: 1.14,
      zoomMul: 1.22,
      tint: 0xddeacc,
      depth: 97,
      delayMs: 165,
      durationMs: 830,
    },
    {
      textureKey: 'curtain_frond_1',
      flipX: false,
      startX: cx - w * 0.14,
      startY: cy - h * 0.16,
      endX: cx - w * 0.96,
      endY: cy - h * 1.05,
      startAngle: 132,
      endAngle: 98,
      scaleMul: 1.16,
      zoomMul: 1.24,
      tint: 0xddeacc,
      depth: 98,
      delayMs: 195,
      durationMs: 880,
    },
    {
      textureKey: 'curtain_frond_1',
      flipX: true,
      startX: cx + w * 0.14,
      startY: cy - h * 0.16,
      endX: cx + w * 0.96,
      endY: cy - h * 1.05,
      startAngle: -132,
      endAngle: -98,
      scaleMul: 1.16,
      zoomMul: 1.24,
      tint: 0xddeacc,
      depth: 99,
      delayMs: 205,
      durationMs: 890,
    },

    // Wave 1 — Front center-crossing layer (parts FIRST to reveal village center)
    {
      textureKey: 'curtain_frond_3',
      flipX: false,
      startX: cx - w * 0.11,
      startY: cy + h * 0.14,
      endX: cx - w * 1.05,
      endY: cy + h * 0.86,
      startAngle: 26,
      endAngle: -6,
      scaleMul: 1.12,
      zoomMul: 1.2,
      tint: 0xffffff,
      depth: 100,
      delayMs: 45,
      durationMs: 710,
    },
    {
      textureKey: 'curtain_frond_3',
      flipX: true,
      startX: cx + w * 0.11,
      startY: cy + h * 0.14,
      endX: cx + w * 1.05,
      endY: cy + h * 0.86,
      startAngle: -26,
      endAngle: 6,
      scaleMul: 1.12,
      zoomMul: 1.2,
      tint: 0xffffff,
      depth: 101,
      delayMs: 80,
      durationMs: 740,
    },
    {
      textureKey: 'curtain_frond_1',
      flipX: false,
      startX: cx + w * 0.02,
      startY: cy + h * 0.24,
      endX: cx - w * 0.06,
      endY: cy + h * 1.18,
      startAngle: -4,
      endAngle: -28,
      scaleMul: 1.15,
      zoomMul: 1.22,
      tint: 0xffffff,
      depth: 102,
      delayMs: 110,
      durationMs: 780,
    },
  ];

  return specs.map((s) => {
    const targetPx = baseUnit * s.scaleMul;
    return {
      ...s,
      originX: 0.5,
      originY: 0.5,
      targetPx,
      startScale: 1,
      endScale: s.zoomMul,
    };
  });
}

/**
 * Maps world coordinates (px) onto a square minimap canvas of `mapSize` px, clamped safely.
 */
export function worldToMinimap(x, y, worldW = 3480, worldH = 3480, mapSize = 176) {
  const safeW = Math.max(1, Number(worldW) || 3480);
  const safeH = Math.max(1, Number(worldH) || 3480);
  const size = Math.max(1, Number(mapSize) || 176);
  const cx = Math.max(0, Math.min(safeW, Number(x) || 0));
  const cy = Math.max(0, Math.min(safeH, Number(y) || 0));
  return {
    x: (cx / safeW) * size,
    y: (cy / safeH) * size,
  };
}

/**
 * Computes an aspect-preserving minimap icon draw rectangle centered near `(cx, cy)`
 * and clamped safely within `[margin, mapSize - margin]` so edge landmarks never clip.
 */
export function computeMinimapIconRect(
  cx,
  cy,
  imgW,
  imgH,
  maxExtent,
  mapSize = 352,
  margin = 4,
) {
  const size = Math.max(1, Number(mapSize) || 352);
  const pad = Math.max(0, Number(margin) || 0);
  const ext = Math.max(1, Number(maxExtent) || 1);
  const nw = Number(imgW);
  const nh = Number(imgH);

  let w = ext;
  let h = ext;
  if (Number.isFinite(nw) && Number.isFinite(nh) && nw > 0 && nh > 0) {
    const scale = ext / Math.max(nw, nh);
    w = nw * scale;
    h = nh * scale;
  }

  const maxX = Math.max(pad, size - pad - w);
  const maxY = Math.max(pad, size - pad - h);
  const x = Math.max(pad, Math.min(maxX, (Number(cx) || 0) - w / 2));
  const y = Math.max(pad, Math.min(maxY, (Number(cy) || 0) - h / 2));

  return {
    x,
    y,
    w,
    h,
    cx: x + w / 2,
    cy: y + h / 2,
  };
}

/**
 * Finds the closest minimap landmark matching `(px, py)`: either inside its icon `rect`
 * (with 4px padding) when present, or within `hitRadius` px of its center `(item.x, item.y)`.
 */
export function findMinimapLandmarkAt(px, py, landmarks = [], hitRadius = 18) {
  if (!Array.isArray(landmarks) || landmarks.length === 0) return null;
  let best = null;
  let bestDist = Infinity;
  const rectPad = 4;

  for (const item of landmarks) {
    if (!item || !Number.isFinite(item.x) || !Number.isFinite(item.y)) continue;
    const d = Math.hypot(px - item.x, py - item.y);
    const r = item.rect;
    const inRect = Boolean(
      r &&
        Number.isFinite(r.x) &&
        Number.isFinite(r.y) &&
        Number.isFinite(r.w) &&
        Number.isFinite(r.h) &&
        px >= r.x - rectPad &&
        px <= r.x + r.w + rectPad &&
        py >= r.y - rectPad &&
        py <= r.y + r.h + rectPad,
    );
    if ((inRect || d <= hitRadius) && d < bestDist) {
      bestDist = d;
      best = item;
    }
  }
  return best;
}

/**
 * Returns true for keyboard codes bound to village interaction (Talk / Enter / Exit / advance dialogue).
 */
export function isInteractKeyCode(code) {
  return code === 'KeyE' || code === 'Enter' || code === 'NumpadEnter' || code === 'Space';
}

/**
 * Returns true for sprite keys representing individual tree props that should gently sway in the breeze.
 */
export function isSwayingTreePropKey(spriteKey) {
  return typeof spriteKey === 'string' && (spriteKey.startsWith('prop_tree_') || spriteKey === 'prop_pine_well_overlay');
}

/**
 * Computes deterministic, subtle breeze-sway tween parameters for a trunk-anchored tree sprite.
 */
export function computeTreeSwayConfig(x, y, isGiant = false) {
  if (isGiant) {
    return { angleDeg: 0.45, durationMs: 3600, delayMs: 0 };
  }
  const phase = (Math.abs(Math.round((Number(x) || 0) * 0.7 + (Number(y) || 0) * 0.3)) % 1000) / 1000;
  return {
    angleDeg: Number((1.05 + (phase % 0.4)).toFixed(2)),
    durationMs: Math.round(2500 + ((phase * 7) % 1) * 800),
    delayMs: Math.round(phase * 1500),
  };
}

const BUILDING_BUTTON_LABELS = {
  education: 'Academy Education',
  experience: 'Townhall Experience',
  projects: 'Workshop Projects',
  contact: 'Watchtower Contact',
};

const BUILDING_SIGNPOST_LABELS = {
  education: 'Academy · Education',
  experience: 'Townhall · Experience',
  projects: 'Workshop · Projects',
  contact: 'Watchtower · Contact',
};

/**
 * Formats the medieval overhead signpost label for a main portfolio building.
 */
export function formatBuildingSignpostLabel(building) {
  if (!building) return '';
  return BUILDING_SIGNPOST_LABELS[building.id] || building.label || '';
}

/**
 * Formats the contextual proximity button label for a main portfolio building.
 */
export function formatBuildingButtonLabel(building) {
  if (!building) return 'Enter';
  return BUILDING_BUTTON_LABELS[building.id] || building.label || 'Enter';
}

/**
 * Finds the closest main building within proximity of the player, checking both
 * distance to the building's renderRect and distance to its entranceTile center.
 */
export function findNearbyBuilding(
  playerX,
  playerY,
  buildings = [],
  tileSize = 120,
  rectRadiusPx = 165,
  entranceRadiusPx = 220,
) {
  if (!Array.isArray(buildings) || buildings.length === 0) return null;
  let best = null;
  let bestDist = Infinity;

  for (const b of buildings) {
    if (!b) continue;
    let dist = Infinity;

    if (b.renderRect) {
      const { x, y, w, h } = b.renderRect;
      const cx = Math.max(x, Math.min(playerX, x + w));
      const cy = Math.max(y, Math.min(playerY, y + h));
      const rectDist = Math.hypot(playerX - cx, playerY - cy);
      if (rectDist <= rectRadiusPx) {
        dist = Math.min(dist, rectDist);
      }
    }

    if (b.entranceTile) {
      const ex = (b.entranceTile.tileX + 0.5) * tileSize;
      const ey = (b.entranceTile.tileY + 0.5) * tileSize;
      const entDist = Math.hypot(playerX - ex, playerY - ey);
      if (entDist <= entranceRadiusPx) {
        dist = Math.min(dist, entDist);
      }
    }

    if (dist < bestDist) {
      bestDist = dist;
      best = b;
    }
  }

  return best;
}

/**
 * Returns true when the player is within `radiusPx` of any Exit Tree trigger tile center.
 */
export function isNearExitTree(playerX, playerY, exitTree, tileSize = 120, radiusPx = 175) {
  const tiles = exitTree?.triggerTiles;
  if (!Array.isArray(tiles) || tiles.length === 0) return false;
  return tiles.some((t) => {
    const tx = (t.tileX + 0.5) * tileSize;
    const ty = (t.tileY + 0.5) * tileSize;
    return Math.hypot(playerX - tx, playerY - ty) <= radiusPx;
  });
}

/**
 * Computes safe camera zoom bounds so zooming out never exposes empty space beyond the world map.
 */
export function computeZoomBounds(viewportWidth, viewportHeight = 800, worldW = 3480, worldH = 3480) {
  const vw = Math.max(320, Number(viewportWidth) || 320);
  const vh = Math.max(320, Number(viewportHeight) || 320);
  const fitZoom = Math.max(vw / Math.max(1, worldW), vh / Math.max(1, worldH));
  const minZoom = Number(Math.max(0.55, fitZoom).toFixed(2));
  const maxZoom = 1.65;
  return { minZoom, maxZoom };
}

/**
 * Clamps camera zoom strictly within safe viewport/world bounds.
 */
export function clampCameraZoom(zoom, viewportWidth, viewportHeight = 800, worldW = 3480, worldH = 3480) {
  const { minZoom, maxZoom } = computeZoomBounds(viewportWidth, viewportHeight, worldW, worldH);
  const numeric = Number.isFinite(Number(zoom)) ? Number(zoom) : computeResponsiveZoom(viewportWidth, viewportHeight);
  return Number(Math.max(minZoom, Math.min(maxZoom, numeric)).toFixed(3));
}

/**
 * Isolates world clicks when the user interacts with HTML overlay controls.
 */
export function isPointerOverUI(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('#ui-overlay button, #ui-overlay a, #ui-overlay .rpg-interactive, #ui-overlay .rpg-modal-backdrop'));
}
