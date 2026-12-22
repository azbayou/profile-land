export const REQUIRED_BUILDING_IDS = ['contact', 'experience', 'education', 'projects'];

export function tileToWorldCenter(tileX, tileY, tileSize = 120) {
  return {
    x: tileX * tileSize + tileSize / 2,
    y: tileY * tileSize + tileSize / 2,
  };
}

export function worldToTile(x, y, tileSize = 120) {
  return {
    tileX: Math.floor(x / tileSize),
    tileY: Math.floor(y / tileSize),
  };
}

export function tileDistance(a, b) {
  const dx = a.tileX - b.tileX;
  const dy = a.tileY - b.tileY;
  return Math.hypot(dx, dy);
}

function isInBounds(x, y, width, height) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < width && y < height;
}

export function validateBlueprint(blueprint) {
  const errors = [];
  if (!blueprint || typeof blueprint !== 'object') {
    return { valid: false, errors: ['Blueprint must be an object.'] };
  }

  const meta = blueprint.meta;
  if (!meta) {
    errors.push('Missing meta object.');
    return { valid: false, errors };
  }

  const { widthTiles, heightTiles, tileSize, worldWidth, worldHeight } = meta;
  if (widthTiles !== 29 || heightTiles !== 29) {
    errors.push(`Expected 29x29 tiles, received ${widthTiles}x${heightTiles}.`);
  }
  if (tileSize !== 120) {
    errors.push(`Expected tileSize 120, received ${tileSize}.`);
  }
  if (worldWidth !== widthTiles * tileSize || worldHeight !== heightTiles * tileSize) {
    errors.push(`World dimensions mismatch: ${worldWidth}x${worldHeight}.`);
  }

  if (!blueprint.layers || typeof blueprint.layers !== 'object') {
    errors.push('Missing layers object.');
  } else {
    for (const layerName of ['ground', 'decor']) {
      const layer = blueprint.layers[layerName];
      if (!Array.isArray(layer) || layer.length !== heightTiles) {
        errors.push(`Layer "${layerName}" must have ${heightTiles} rows.`);
      } else if (layer.some((row) => !Array.isArray(row) || row.length !== widthTiles)) {
        errors.push(`Layer "${layerName}" rows must each have ${widthTiles} columns.`);
      }
    }
  }

  if (!Array.isArray(blueprint.collisionGrid) || blueprint.collisionGrid.length !== heightTiles) {
    errors.push(`collisionGrid must have ${heightTiles} rows.`);
  } else if (blueprint.collisionGrid.some((row) => !Array.isArray(row) || row.length !== widthTiles)) {
    errors.push(`collisionGrid rows must each have ${widthTiles} columns.`);
  }

  if (!blueprint.playerSpawn || !isInBounds(blueprint.playerSpawn.tileX, blueprint.playerSpawn.tileY, widthTiles, heightTiles)) {
    errors.push('Invalid or out-of-bounds playerSpawn.');
  }

  if (!Array.isArray(blueprint.buildings)) {
    errors.push('buildings must be an array.');
  } else {
    const ids = new Set(blueprint.buildings.map((b) => b.id));
    for (const reqId of REQUIRED_BUILDING_IDS) {
      if (!ids.has(reqId)) {
        errors.push(`Missing required building "${reqId}".`);
      }
    }
    for (const b of blueprint.buildings) {
      if (!b.entranceTile || !isInBounds(b.entranceTile.tileX, b.entranceTile.tileY, widthTiles, heightTiles)) {
        errors.push(`Building "${b.id}" has invalid entranceTile.`);
      }
      if (!b.footprint || b.footprint.w <= 0 || b.footprint.h <= 0) {
        errors.push(`Building "${b.id}" has invalid footprint.`);
      }
    }
  }

  if (!blueprint.exitTree) {
    errors.push('Missing exitTree configuration.');
  } else if (!Array.isArray(blueprint.exitTree.triggerTiles) || blueprint.exitTree.triggerTiles.length === 0) {
    errors.push('exitTree must define at least one triggerTile.');
  } else {
    for (const t of blueprint.exitTree.triggerTiles) {
      if (!isInBounds(t.tileX, t.tileY, widthTiles, heightTiles)) {
        errors.push(`exitTree triggerTile out of bounds: (${t.tileX}, ${t.tileY}).`);
      }
    }
  }

  if (!Array.isArray(blueprint.npcs)) {
    errors.push('npcs must be an array.');
  } else {
    const villagers = blueprint.npcs.filter((n) => n.role === 'villager');
    const guards = blueprint.npcs.filter((n) => n.role === 'guard');
    if (villagers.length !== 6) {
      errors.push(`Expected 6 villagers, found ${villagers.length}.`);
    }
    if (guards.length !== 6) {
      errors.push(`Expected 6 guards, found ${guards.length}.`);
    }
  }

  if (!Array.isArray(blueprint.ambientCreatures)) {
    errors.push('ambientCreatures must be an array.');
  } else {
    for (const creature of blueprint.ambientCreatures) {
      if (!isInBounds(creature.tileX, creature.tileY, widthTiles, heightTiles)) {
        errors.push(`ambientCreature "${creature.id}" is out of bounds.`);
      }
      if (creature.type === 'monster' && creature.tileY < 22) {
        errors.push(`Monster "${creature.id}" must be placed in bottom forest (tileY >= 22).`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

function stampRect(grid, startX, startY, width, height, value = 1) {
  const maxY = grid.length;
  const maxX = grid[0]?.length ?? 0;
  for (let y = startY; y < startY + height; y += 1) {
    for (let x = startX; x < startX + width; x += 1) {
      if (isInBounds(x, y, maxX, maxY)) {
        grid[y][x] = value;
      }
    }
  }
}

export function buildWalkableGrid(blueprint) {
  const grid = blueprint.collisionGrid.map((row) => row.slice());
  const maxY = grid.length;
  const maxX = grid[0]?.length ?? 0;

  if (blueprint.autoStampFootprints !== false) {
    for (const building of blueprint.buildings ?? []) {
      const fp = building.footprint ?? { w: 1, h: 1 };
      stampRect(grid, building.tileX, building.tileY, fp.w, fp.h, 1);
    }

    if (blueprint.exitTree) {
      const fp = blueprint.exitTree.footprint ?? { w: 1, h: 1 };
      stampRect(grid, blueprint.exitTree.tileX, blueprint.exitTree.tileY, fp.w, fp.h, 1);
    }

    for (const prop of blueprint.props ?? []) {
      if (prop.solid) {
        const fp = prop.footprint ?? { w: 1, h: 1 };
        stampRect(grid, prop.tileX, prop.tileY, fp.w, fp.h, 1);
      }
    }
  }

  // Always heal player spawn, building entrance tiles, and Giant Tree trigger tiles.
  if (blueprint.playerSpawn && isInBounds(blueprint.playerSpawn.tileX, blueprint.playerSpawn.tileY, maxX, maxY)) {
    grid[blueprint.playerSpawn.tileY][blueprint.playerSpawn.tileX] = 0;
  }

  for (const building of blueprint.buildings ?? []) {
    const ent = building.entranceTile;
    if (ent && isInBounds(ent.tileX, ent.tileY, maxX, maxY)) {
      grid[ent.tileY][ent.tileX] = 0;
    }
  }

  for (const trig of blueprint.exitTree?.triggerTiles ?? []) {
    if (isInBounds(trig.tileX, trig.tileY, maxX, maxY)) {
      grid[trig.tileY][trig.tileX] = 0;
    }
  }

  return grid;
}

/**
 * Picks `count` randomized walkable village road tiles (y <= 23) for stationary idle guards,
 * avoiding playerSpawn, building entrances, exitTree triggers, and villager spawn tiles.
 */
export function pickRandomGuardTiles(walkableGrid, blueprint, count = 6, rng = Math.random) {
  const excluded = new Set();
  const addKey = (t) => {
    if (t && Number.isInteger(t.tileX) && Number.isInteger(t.tileY)) {
      excluded.add(`${t.tileX},${t.tileY}`);
    }
  };

  addKey(blueprint?.playerSpawn);
  for (const b of blueprint?.buildings ?? []) {
    addKey(b.entranceTile);
  }
  for (const trig of blueprint?.exitTree?.triggerTiles ?? []) {
    addKey(trig);
  }
  for (const npc of blueprint?.npcs ?? []) {
    if (npc.role === 'villager') {
      addKey(npc.spawnTile);
    }
  }

  const maxRow = Math.min(23, walkableGrid.length - 1);
  const candidates = [];
  for (let y = 0; y <= maxRow; y += 1) {
    const row = walkableGrid[y] ?? [];
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 0 && !excluded.has(`${x},${y}`)) {
        candidates.push({ tileX: x, tileY: y });
      }
    }
  }

  // Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const chosen = [];
  for (const minDist of [4, 2, 0]) {
    for (const tile of candidates) {
      if (chosen.length >= count) break;
      if (chosen.some((c) => c.tileX === tile.tileX && c.tileY === tile.tileY)) continue;
      if (minDist > 0 && chosen.some((c) => tileDistance(c, tile) < minDist)) continue;
      chosen.push(tile);
    }
    if (chosen.length >= count) break;
  }

  return chosen;
}

export const LAKE_CENTERS = [
  { x: 2560, y: 880 },
  { x: 3300, y: 2190 },
  { x: 180, y: 3060 },
];

function isPointInsideRect(x, y, r, padX = 0, padTop = 0, padBottom = 0) {
  return (
    x >= r.x - padX &&
    x <= r.x + r.w + padX &&
    y >= r.y - padTop &&
    y <= r.y + r.h + padBottom
  );
}

function isBlockedByWorldAsset(x, y, blueprint, padX = 38, padTop = 18, padBottom = 76) {
  const tileSize = blueprint?.meta?.tileSize ?? 120;

  for (const b of blueprint?.buildings ?? []) {
    const r = b.renderRect || {
      x: b.tileX * tileSize,
      y: b.tileY * tileSize,
      w: (b.footprint?.w ?? 3) * tileSize,
      h: (b.footprint?.h ?? 3) * tileSize,
    };
    if (isPointInsideRect(x, y, r, padX, padTop, padBottom)) return true;
  }

  for (const p of blueprint?.props ?? []) {
    const r = p.renderRect || {
      x: p.tileX * tileSize,
      y: p.tileY * tileSize,
      w: (p.footprint?.w ?? 1) * tileSize,
      h: (p.footprint?.h ?? 1) * tileSize,
    };
    if (isPointInsideRect(x, y, r, padX, padTop, padBottom)) return true;
  }

  if (blueprint?.exitTree) {
    const t = blueprint.exitTree;
    const r = t.renderRect || {
      x: t.tileX * tileSize,
      y: t.tileY * tileSize,
      w: (t.footprint?.w ?? 4) * tileSize,
      h: (t.footprint?.h ?? 7) * tileSize,
    };
    if (isPointInsideRect(x, y, r, padX, padTop, padBottom)) return true;
  }

  for (const npc of blueprint?.npcs ?? []) {
    if (npc.role === 'guard' && npc.worldPos) {
      if (Math.hypot(x - npc.worldPos.x, y - npc.worldPos.y) < 115) return true;
    }
  }

  for (const c of blueprint?.ambientCreatures ?? []) {
    if (c.type === 'monster') {
      const mPos = tileToWorldCenter(c.tileX, c.tileY, tileSize);
      if (Math.hypot(x - mPos.x, y - mPos.y) < 180) return true;
    }
  }

  return false;
}

/**
 * Computes world positions for elemental spirits:
 * - Water spirits (`spirit_water`) are placed strictly around the 3 lakes (`LAKE_CENTERS`).
 * - All other spirits are placed on open walkable village tiles (tileY <= 23), avoiding
 *   every building, prop (houses, stalls, farms, wells, trees, rocks), Exit Tree, guard, and monster.
 */
export function pickRandomSpiritPositions(spirits, blueprint, rng = Math.random) {
  const tileSize = blueprint?.meta?.tileSize ?? 120;
  const worldW = blueprint?.meta?.worldWidth ?? 3480;
  const worldH = blueprint?.meta?.worldHeight ?? 3480;
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

  const positions = new Array(spirits.length);
  const placed = [];
  let waterIdx = 0;

  // Honor explicit fixed worldPos coordinates from the blueprint denah
  for (let i = 0; i < spirits.length; i += 1) {
    const s = spirits[i];
    if (s.worldPos && Number.isFinite(s.worldPos.x) && Number.isFinite(s.worldPos.y)) {
      const pos = { x: Math.round(s.worldPos.x), y: Math.round(s.worldPos.y) };
      positions[i] = pos;
      placed.push(pos);
    }
  }

  // Place remaining water spirits cleanly over/around each of the 3 lakes
  for (let i = 0; i < spirits.length; i += 1) {
    if (positions[i]) continue;
    const s = spirits[i];
    if (s.spriteKey !== 'spirit_water') continue;
    const lake = LAKE_CENTERS[waterIdx % LAKE_CENTERS.length];
    waterIdx += 1;
    const angle = rng() * Math.PI * 2;
    const radius = 25 + rng() * 65;
    const pos = {
      x: clamp(Math.round(lake.x + Math.cos(angle) * radius), 60, worldW - 60),
      y: clamp(Math.round(lake.y + Math.sin(angle) * radius), 60, worldH - 60),
    };
    positions[i] = pos;
    placed.push(pos);
  }

  // Gather open walkable village tiles (tileY <= 23) excluding spawn, entrances, exit triggers
  const excluded = new Set();
  const addKey = (t) => {
    if (t && Number.isInteger(t.tileX) && Number.isInteger(t.tileY)) {
      excluded.add(`${t.tileX},${t.tileY}`);
    }
  };
  addKey(blueprint?.playerSpawn);
  for (const b of blueprint?.buildings ?? []) addKey(b.entranceTile);
  for (const trig of blueprint?.exitTree?.triggerTiles ?? []) addKey(trig);

  const walkable = Array.isArray(blueprint?.collisionGrid) ? buildWalkableGrid(blueprint) : [];
  const maxRow = Math.min(23, walkable.length - 1);
  const openTiles = [];
  for (let y = 0; y <= maxRow; y += 1) {
    const row = walkable[y] ?? [];
    for (let x = 0; x < row.length; x += 1) {
      if (row[x] === 0 && !excluded.has(`${x},${y}`)) {
        const center = tileToWorldCenter(x, y, tileSize);
        if (!isBlockedByWorldAsset(center.x, center.y, blueprint)) {
          openTiles.push({ tileX: x, tileY: y, ...center });
        }
      }
    }
  }

  // Shuffle open tile candidates with deterministic rng
  for (let i = openTiles.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [openTiles[i], openTiles[j]] = [openTiles[j], openTiles[i]];
  }

  for (let i = 0; i < spirits.length; i += 1) {
    if (positions[i]) continue;
    let chosen = null;

    for (const minDist of [380, 260, 140, 0]) {
      for (const tile of openTiles) {
        if (minDist > 0 && placed.some((p) => Math.hypot(p.x - tile.x, p.y - tile.y) < minDist)) {
          continue;
        }
        const jx = clamp(Math.round(tile.x + (rng() * 40 - 20)), 60, worldW - 60);
        const jy = clamp(Math.round(tile.y + (rng() * 40 - 20)), 60, worldH - 60);
        if (!isBlockedByWorldAsset(jx, jy, blueprint)) {
          chosen = { x: jx, y: jy };
        } else {
          chosen = { x: tile.x, y: tile.y };
        }
        break;
      }
      if (chosen) break;
    }

    if (!chosen) {
      const fallback = tileToWorldCenter(spirits[i].tileX, Math.min(23, spirits[i].tileY), tileSize);
      chosen = { x: clamp(fallback.x, 60, worldW - 60), y: clamp(fallback.y, 60, worldH - 60) };
    }
    positions[i] = chosen;
    placed.push(chosen);
  }

  return positions;
}
