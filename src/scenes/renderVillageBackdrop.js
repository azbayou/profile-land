import { tileToWorldCenter } from '../core/BlueprintLoader.js';

/**
 * Renders the full live village map (ground, flat props, tall props, main buildings,
 * exit tree, and static guards) as a scaled backdrop container centered on (focusX, focusY)
 * so TitleScene and CharacterSelectScene can float parchment panels cleanly over the world.
 */
export function createVillageBackdrop(scene, focusX = 1280, focusY = 1260) {
  const { width, height } = scene.scale;
  const blueprint = scene.registry.get('blueprint');
  const container = scene.add.container(0, 0);

  if (!blueprint) {
    return container;
  }

  const tileSize = blueprint.meta.tileSize;
  const worldW = blueprint.meta.worldWidth;
  const worldH = blueprint.meta.worldHeight;

  if (scene.textures.exists('map_base')) {
    const mapImg = scene.add.image(0, 0, 'map_base').setOrigin(0, 0);
    mapImg.setDisplaySize(worldW, worldH);
    container.add(mapImg);
  }

  const addRectSprite = (key, rect, originY = 1) => {
    if (!scene.textures.exists(key)) return;
    const cx = rect.x + rect.w / 2;
    const by = originY === 1 ? rect.y + rect.h : rect.y + rect.h / 2;
    const img = scene.add.image(cx, by, key).setOrigin(0.5, originY);
    img.setDisplaySize(rect.w, rect.h);
    container.add(img);
  };

  // Flat props first (farms, pens, archery range)
  for (const prop of blueprint.props || []) {
    if (!prop.flat) continue;
    const rect = prop.renderRect || {
      x: prop.tileX * tileSize,
      y: prop.tileY * tileSize,
      w: (prop.footprint?.w || 1) * tileSize,
      h: (prop.footprint?.h || 1) * tileSize,
    };
    addRectSprite(prop.spriteKey, rect, 0.5);
  }

  // Y-sorted tall props, buildings, exit tree, and stationary guards
  const tallItems = [];
  for (const prop of blueprint.props || []) {
    if (prop.flat || !scene.textures.exists(prop.spriteKey)) continue;
    const rect = prop.renderRect || {
      x: prop.tileX * tileSize,
      y: prop.tileY * tileSize,
      w: (prop.footprint?.w || 1) * tileSize,
      h: (prop.footprint?.h || 1) * tileSize,
    };
    tallItems.push({ sortY: rect.y + rect.h, draw: () => addRectSprite(prop.spriteKey, rect, 1) });
  }

  for (const b of blueprint.buildings || []) {
    if (!scene.textures.exists(b.spriteKey)) continue;
    const rect = b.renderRect || {
      x: b.tileX * tileSize,
      y: b.tileY * tileSize,
      w: (b.footprint?.w || 3) * tileSize,
      h: (b.footprint?.h || 3) * tileSize,
    };
    tallItems.push({ sortY: rect.y + rect.h, draw: () => addRectSprite(b.spriteKey, rect, 1) });
  }

  if (blueprint.exitTree && scene.textures.exists(blueprint.exitTree.spriteKey)) {
    const rect = blueprint.exitTree.renderRect || {
      x: blueprint.exitTree.tileX * tileSize,
      y: blueprint.exitTree.tileY * tileSize,
      w: (blueprint.exitTree.footprint?.w || 4) * tileSize,
      h: (blueprint.exitTree.footprint?.h || 7) * tileSize,
    };
    tallItems.push({ sortY: rect.y + rect.h, draw: () => addRectSprite(blueprint.exitTree.spriteKey, rect, 1) });
  }

  for (const npc of blueprint.npcs || []) {
    if (npc.role !== 'guard' || !scene.textures.exists(npc.spriteKey)) continue;
    const pos = npc.worldPos
      ? { x: npc.worldPos.x, y: npc.worldPos.y }
      : tileToWorldCenter(npc.spawnTile.tileX, npc.spawnTile.tileY, tileSize);
    tallItems.push({
      sortY: pos.y,
      draw: () => {
        const g = scene.add.image(pos.x, pos.y, npc.spriteKey).setOrigin(0.5, 1);
        const h = npc.heightPx || 102;
        if (g.height > 0) g.setScale(h / g.height);
        container.add(g);
      },
    });
  }

  tallItems.sort((a, b) => a.sortY - b.sortY);
  for (const item of tallItems) item.draw();

  const scale = Math.max(width / 1720, height / 1080, 0.55);
  container.setScale(scale);

  // Center focus point in viewport while clamping neatly inside world bounds
  let x = width / 2 - focusX * scale;
  let y = height / 2 - focusY * scale;
  x = Math.min(0, Math.max(width - worldW * scale, x));
  y = Math.min(0, Math.max(height - worldH * scale, y));
  container.setPosition(x, y);

  return container;
}
