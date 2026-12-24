import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LAKE_CENTERS,
  validateBlueprint,
  buildWalkableGrid,
  pickRandomGuardTiles,
  pickRandomSpiritPositions,
  tileToWorldCenter,
  worldToTile,
  tileDistance,
} from '../src/core/BlueprintLoader.js';
import { findPath } from '../src/core/GridPathfinder.js';
import { NPC_DIALOGUES } from '../src/config/npcDialogues.js';

const blueprint = JSON.parse(
  fs.readFileSync(new URL('../src/config/mapBlueprint.json', import.meta.url), 'utf8'),
);

test('default blueprint satisfies contract and role counts', () => {
  const result = validateBlueprint(blueprint);
  assert.equal(result.valid, true, result.errors.join('; '));
  assert.equal(blueprint.meta.widthTiles, 29);
  assert.equal(blueprint.meta.heightTiles, 29);
  assert.equal(blueprint.meta.worldWidth, 3480);
  assert.equal(blueprint.meta.worldHeight, 3480);
  assert.equal(blueprint.npcs.filter((n) => n.role === 'villager').length, 6);
  assert.equal(blueprint.npcs.filter((n) => n.role === 'guard').length, 6);
  assert.ok(
    blueprint.ambientCreatures.filter((c) => c.type === 'monster').every((m) => m.tileY >= 22),
  );
});

test('buildWalkableGrid auto-heals blocked entranceTile and exitTree triggerTiles', () => {
  const mutated = structuredClone(blueprint);
  const ent = mutated.buildings[0].entranceTile;
  mutated.collisionGrid[ent.tileY][ent.tileX] = 1;
  const trig = mutated.exitTree.triggerTiles[0];
  mutated.collisionGrid[trig.tileY][trig.tileX] = 1;

  const grid = buildWalkableGrid(mutated);
  assert.equal(grid[ent.tileY][ent.tileX], 0);
  assert.equal(grid[trig.tileY][trig.tileX], 0);
});

test('every building entrance and exit tree trigger is reachable from playerSpawn', () => {
  const grid = buildWalkableGrid(blueprint);
  assert.ok(
    blueprint.exitTree.triggerTiles.some(
      (t) => t.tileX === blueprint.playerSpawn.tileX && t.tileY === blueprint.playerSpawn.tileY,
    ),
    'playerSpawn should sit directly beneath exitTree on one of its triggerTiles',
  );
  for (const b of blueprint.buildings) {
    const path = findPath(grid, blueprint.playerSpawn, b.entranceTile);
    assert.ok(path.length > 0, `No path from spawn to building ${b.id}`);
  }
  for (const t of blueprint.exitTree.triggerTiles) {
    const isSameTile =
      blueprint.playerSpawn.tileX === t.tileX && blueprint.playerSpawn.tileY === t.tileY;
    const path = findPath(grid, blueprint.playerSpawn, t);
    assert.ok(
      isSameTile || path.length > 0,
      `No path from spawn to exitTree trigger (${t.tileX},${t.tileY})`,
    );
  }
});

test('tile coordinate helpers and Euclidean tile distance', () => {
  assert.deepEqual(tileToWorldCenter(0, 0), { x: 60, y: 60 });
  assert.deepEqual(tileToWorldCenter(2, 3, 120), { x: 300, y: 420 });
  assert.deepEqual(worldToTile(300, 420, 120), { tileX: 2, tileY: 3 });
  assert.equal(tileDistance({ tileX: 0, tileY: 0 }, { tileX: 3, tileY: 4 }), 5);
});

test('pickRandomGuardTiles returns 6 unique walkable non-excluded tiles and varies with rng', () => {
  const grid = buildWalkableGrid(blueprint);
  const makeRng = (seed) => {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  };

  const setA = pickRandomGuardTiles(grid, blueprint, 6, makeRng(1));
  const setB = pickRandomGuardTiles(grid, blueprint, 6, makeRng(999));

  assert.equal(setA.length, 6);
  assert.equal(setB.length, 6);

  const excluded = new Set([
    `${blueprint.playerSpawn.tileX},${blueprint.playerSpawn.tileY}`,
    ...blueprint.buildings.map((b) => `${b.entranceTile.tileX},${b.entranceTile.tileY}`),
    ...blueprint.exitTree.triggerTiles.map((t) => `${t.tileX},${t.tileY}`),
    ...blueprint.npcs.filter((n) => n.role === 'villager').map((n) => `${n.spawnTile.tileX},${n.spawnTile.tileY}`),
  ]);

  const uniqueKeys = new Set();
  for (const t of setA) {
    assert.ok(t.tileY <= 23, `guard tileY should be in village road area: ${t.tileY}`);
    assert.equal(grid[t.tileY][t.tileX], 0, `guard tile must be walkable: (${t.tileX},${t.tileY})`);
    const key = `${t.tileX},${t.tileY}`;
    assert.ok(!excluded.has(key), `guard landed on excluded tile: ${key}`);
    assert.ok(!uniqueKeys.has(key), `duplicate guard tile: ${key}`);
    uniqueKeys.add(key);
  }

  assert.notDeepEqual(setA, setB, 'different rng seeds should produce different guard placements');
});

test('all 6 blueprint guards have fixed worldPos coordinates and 2x each sprite type', () => {
  const guards = blueprint.npcs.filter((n) => n.role === 'guard');
  assert.equal(guards.length, 6);
  const counts = {};
  for (const g of guards) {
    assert.ok(g.worldPos && Number.isFinite(g.worldPos.x) && Number.isFinite(g.worldPos.y), `missing worldPos on ${g.id}`);
    counts[g.spriteKey] = (counts[g.spriteKey] || 0) + 1;
  }
  assert.deepEqual(counts, { guard_1: 2, guard_2: 2, guard_3: 2 });
});

test('all 5 market stalls have talkable dialogueId entries present in NPC_DIALOGUES', () => {
  const expectedIds = ['stall_veggie', 'stall_bakery', 'stall_food', 'stall_meat', 'stall_souvenir'];
  for (const id of expectedIds) {
    const prop = blueprint.props.find((p) => p.id === id);
    assert.ok(prop, `missing market stall prop ${id}`);
    assert.ok(prop.dialogueId, `missing dialogueId on ${id}`);
    assert.ok(prop.talkName, `missing talkName on ${id}`);
    const script = NPC_DIALOGUES[prop.dialogueId];
    assert.ok(script && Array.isArray(script.lines) && script.lines.length > 0, `missing dialogue script for ${prop.dialogueId}`);
  }
});

test('blueprint defines 13 elemental spirits matching the user denah (3 fire, 4 blue, 3 wind, 3 water)', () => {
  const spirits = blueprint.ambientCreatures.filter((c) => c.type === 'spirit');
  assert.equal(spirits.length, 13);
  const counts = {};
  for (const s of spirits) {
    counts[s.spriteKey] = (counts[s.spriteKey] || 0) + 1;
    if (s.spriteKey !== 'spirit_water') {
      assert.ok(
        s.worldPos && Number.isFinite(s.worldPos.x) && Number.isFinite(s.worldPos.y),
        `missing fixed worldPos on ${s.id}`,
      );
    }
  }
  assert.deepEqual(counts, {
    spirit_fire: 3,
    spirit_blue: 4,
    spirit_wind: 3,
    spirit_water: 3,
  });
});

test('pickRandomSpiritPositions respects fixed worldPos, keeps water spirits near lakes, and randomizes unpinned spirits safely', () => {
  const spirits = blueprint.ambientCreatures.filter((c) => c.type === 'spirit');
  const makeRng = (seed) => {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  };

  const posA = pickRandomSpiritPositions(spirits, blueprint, makeRng(42));
  assert.equal(posA.length, spirits.length);

  for (let i = 0; i < spirits.length; i += 1) {
    const s = spirits[i];
    const pA = posA[i];
    assert.ok(pA.x >= 0 && pA.x <= blueprint.meta.worldWidth);
    assert.ok(pA.y >= 0 && pA.y <= blueprint.meta.worldHeight);
    if (s.spriteKey === 'spirit_water') {
      const minLakeDist = Math.min(...LAKE_CENTERS.map((l) => Math.hypot(pA.x - l.x, pA.y - l.y)));
      assert.ok(minLakeDist <= 160, `water spirit ${s.id} too far from any lake: ${minLakeDist.toFixed(1)}px`);
    } else {
      assert.deepEqual(pA, s.worldPos, `pinned spirit ${s.id} must honor fixed worldPos`);
    }
  }

  // Also verify unpinned non-water spirits still randomize cleanly clear of assets
  const unpinned = [
    { id: 'tmp_fire_1', type: 'spirit', tileX: 10, tileY: 10, spriteKey: 'spirit_fire' },
    { id: 'tmp_wind_1', type: 'spirit', tileX: 15, tileY: 10, spriteKey: 'spirit_wind' },
  ];
  const uA = pickRandomSpiritPositions(unpinned, blueprint, makeRng(1));
  const uB = pickRandomSpiritPositions(unpinned, blueprint, makeRng(999));
  assert.notDeepEqual(uA, uB, 'unpinned spirits should randomize across different rng seeds');
});

test('bottom forest rows 24..28 are fully blocked and populated with tree/rock props', () => {
  for (let y = 24; y <= 28; y += 1) {
    assert.ok(
      blueprint.collisionGrid[y].every((cell) => cell === 1),
      `collisionGrid row ${y} must be completely blocked (1)`,
    );
  }
  const forestProps = blueprint.props.filter(
    (p) =>
      p.tileY >= 24 &&
      (p.spriteKey.startsWith('prop_tree_') || p.spriteKey.startsWith('prop_rock_')),
  );
  assert.ok(forestProps.length >= 40, `Expected dense bottom forest props, found ${forestProps.length}`);
  assert.ok(forestProps.every((p) => p.solid === true), 'all forest props must be solid');
  assert.ok(
    forestProps.some((p) => p.spriteKey === 'prop_tree_sakura'),
    'expected pink sakura trees in bottom forest',
  );
  assert.equal(
    forestProps.filter((p) => p.spriteKey === 'prop_tree_apple').length,
    0,
    'bottom forest should not contain apple trees',
  );
});

test('all 4 new dungeon monsters exist strictly inside bottom forest (tileY >= 24)', () => {
  const monsters = blueprint.ambientCreatures.filter((c) => c.type === 'monster');
  const keys = monsters.map((m) => m.spriteKey).sort();
  assert.deepEqual(keys, ['monster_bat', 'monster_spider', 'monster_toad', 'monster_wolf']);
  for (const m of monsters) {
    assert.ok(m.tileY >= 24, `monster ${m.id} must be inside bottom forest (tileY >= 24), got ${m.tileY}`);
    assert.ok(
      m.worldPos && m.worldPos.y >= 24 * blueprint.meta.tileSize,
      `monster ${m.id} worldPos must be inside bottom forest`,
    );
  }
  const bat = monsters.find((m) => m.spriteKey === 'monster_bat');
  assert.equal(bat.flies, true);
});

test('blueprint defines all 3 animated lakes with valid renderRects', () => {
  assert.ok(Array.isArray(blueprint.lakes));
  assert.deepEqual(
    blueprint.lakes.map((l) => l.id),
    ['lake_ne', 'lake_se', 'lake_sw'],
  );
  for (const lake of blueprint.lakes) {
    assert.equal(lake.spriteKey, 'prop_pond_anim');
    const r = lake.renderRect;
    assert.ok(r && r.w > 200 && r.h > 200, `invalid lake renderRect on ${lake.id}`);
  }
});

test('pickRandomSpiritPositions keeps unpinned non-water spirits clear of all assets, guards, monsters, and bottom forest', () => {
  const unpinnedSpirits = [
    { id: 'u_fire_1', type: 'spirit', tileX: 10, tileY: 10, spriteKey: 'spirit_fire' },
    { id: 'u_fire_2', type: 'spirit', tileX: 12, tileY: 10, spriteKey: 'spirit_fire' },
    { id: 'u_blue_1', type: 'spirit', tileX: 14, tileY: 10, spriteKey: 'spirit_blue' },
    { id: 'u_wind_1', type: 'spirit', tileX: 16, tileY: 10, spriteKey: 'spirit_wind' },
  ];
  const makeRng = (seed) => {
    let s = seed;
    return () => {
      s = (s * 1664525 + 1013904223) % 4294967296;
      return s / 4294967296;
    };
  };

  const rectsOverlap = (a, b) =>
    a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

  const rects = [
    ...blueprint.buildings.map((b) => ({ id: b.id, r: b.renderRect })),
    ...blueprint.props.map((p) => ({ id: p.id, r: p.renderRect })),
    { id: 'exitTree', r: blueprint.exitTree.renderRect },
  ];

  for (const seed of [1, 42, 777, 12345, 99999]) {
    const positions = pickRandomSpiritPositions(unpinnedSpirits, blueprint, makeRng(seed));
    for (let i = 0; i < unpinnedSpirits.length; i += 1) {
      const s = unpinnedSpirits[i];
      const p = positions[i];
      assert.ok(p.y < 24 * blueprint.meta.tileSize, `seed=${seed} spirit ${s.id} entered bottom forest: y=${p.y}`);
      const visualBox = { x: p.x - 30, y: p.y - 64, w: 60, h: 64 };
      for (const item of rects) {
        if (!item.r) continue;
        assert.ok(
          !rectsOverlap(visualBox, item.r),
          `seed=${seed} spirit ${s.id} visual box at (${p.x},${p.y}) overlaps asset ${item.id}`,
        );
      }
      for (const g of blueprint.npcs.filter((n) => n.role === 'guard' && n.worldPos)) {
        const d = Math.hypot(p.x - g.worldPos.x, p.y - g.worldPos.y);
        assert.ok(d >= 100, `seed=${seed} spirit ${s.id} too close to guard ${g.id}: ${d.toFixed(1)}px`);
      }
      for (const m of blueprint.ambientCreatures.filter((c) => c.type === 'monster')) {
        const mp = tileToWorldCenter(m.tileX, m.tileY, blueprint.meta.tileSize);
        const d = Math.hypot(p.x - mp.x, p.y - mp.y);
        assert.ok(d >= 160, `seed=${seed} spirit ${s.id} too close to monster ${m.id}: ${d.toFixed(1)}px`);
      }
    }
  }
});

test('stationary NPC Biel is placed east of the northeast road corner with valid dialogue', () => {
  const biel = blueprint.npcs.find((n) => n.id === 'npc_biel');
  assert.ok(biel, 'missing npc_biel in blueprint.npcs');
  assert.equal(biel.name, 'Biel');
  assert.equal(biel.role, 'stationary');
  assert.equal(biel.spriteKey, 'npc_biel');
  assert.ok(biel.worldPos && Number.isFinite(biel.worldPos.x) && Number.isFinite(biel.worldPos.y));
  const script = NPC_DIALOGUES[biel.dialogueId];
  assert.ok(script && script.speakerName === 'Biel' && script.lines.length > 0);
});

test('flying NPC Remi patrols horizontally in front of the Academy with valid 2-line English dialogue', () => {
  const remi = blueprint.npcs.find((n) => n.id === 'npc_remi');
  assert.ok(remi, 'missing npc_remi in blueprint.npcs');
  assert.equal(remi.name, 'Remi');
  assert.equal(remi.role, 'flyer');
  assert.equal(remi.spriteKey, 'npc_remi');
  assert.equal(remi.horizontalOnly, true);
  assert.deepEqual(remi.patrolBounds, { minX: 0, maxX: 4, minY: 8, maxY: 8 });
  const script = NPC_DIALOGUES[remi.dialogueId];
  assert.ok(script && script.speakerName === 'Remi');
  assert.equal(script.lines.length, 2);
  assert.match(script.lines[0], /flying broomstick/i);
  assert.match(script.lines[1], /Academy.*Bayu's education/i);
});

test('stationary flying NPC Professor hovers beside house_5_west facing the fire spirit with valid dialogue', () => {
  const prof = blueprint.npcs.find((n) => n.id === 'npc_professor');
  assert.ok(prof, 'missing npc_professor in blueprint.npcs');
  assert.equal(prof.name, 'Professor');
  assert.equal(prof.role, 'flyer');
  assert.equal(prof.spriteKey, 'npc_professor');
  assert.deepEqual(prof.worldPos, { x: 384, y: 1904 });
  assert.equal(prof.patrolBounds, null);
  assert.equal(prof.lockedFacing, 'right');
  const script = NPC_DIALOGUES[prof.dialogueId];
  assert.ok(script && script.speakerName === 'Professor');
  assert.equal(script.lines.length, 2);
  assert.equal(script.lines[0], 'vdhedwjgfjhwebfjwefwj.');
  assert.match(script.lines[1], /elemental spirits/i);
});

test('villager_1 and villager_3 walkSpeeds are synced to their 135 px stride cadences and guards are 135 px', () => {
  const milo = blueprint.npcs.find((n) => n.id === 'villager_1');
  assert.ok(milo, 'missing villager_1 in blueprint.npcs');
  assert.equal(milo.walkSpeed, 66);
  const pip = blueprint.npcs.find((n) => n.id === 'villager_3');
  assert.ok(pip, 'missing villager_3 in blueprint.npcs');
  assert.equal(pip.walkSpeed, 76);
  for (const g of blueprint.npcs.filter((n) => n.role === 'guard')) {
    assert.equal(g.heightPx, 135, `expected guard ${g.id} heightPx to be 135`);
  }
});

test('stationary kite kid NPC Toby stands by the archery range with valid 2-line English dialogue', () => {
  const toby = blueprint.npcs.find((n) => n.id === 'npc_kite_kid');
  assert.ok(toby, 'missing npc_kite_kid in blueprint.npcs');
  assert.equal(toby.name, 'Toby');
  assert.equal(toby.role, 'stationary');
  assert.equal(toby.spriteKey, 'npc_kite_kid');
  assert.deepEqual(toby.worldPos, { x: 3060, y: 1898 });
  assert.equal(toby.heightPx, 140);
  const script = NPC_DIALOGUES[toby.dialogueId];
  assert.ok(script && script.speakerName === 'Toby');
  assert.equal(script.lines.length, 2);
  assert.match(script.lines[0], /kite.*giant tree/i);
  assert.match(script.lines[1], /Townhall.*Bayu/i);
});

test('villager_6 Fern derives walk cadence from villager_3 with synced walkSpeed 76', () => {
  const fern = blueprint.npcs.find((n) => n.id === 'villager_6');
  assert.ok(fern, 'missing villager_6 in blueprint.npcs');
  assert.equal(fern.name, 'Fern');
  assert.equal(fern.variantConfig?.baseSpriteKey, 'villager_3');
  assert.equal(fern.walkSpeed, 76);
});
