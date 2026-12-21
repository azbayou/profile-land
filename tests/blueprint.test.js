import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  validateBlueprint,
  buildWalkableGrid,
  tileToWorldCenter,
  worldToTile,
  tileDistance,
} from '../src/core/BlueprintLoader.js';
import { findPath } from '../src/core/GridPathfinder.js';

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
  for (const b of blueprint.buildings) {
    const path = findPath(grid, blueprint.playerSpawn, b.entranceTile);
    assert.ok(path.length > 0, `No path from spawn to building ${b.id}`);
  }
  for (const t of blueprint.exitTree.triggerTiles) {
    const path = findPath(grid, blueprint.playerSpawn, t);
    assert.ok(path.length > 0, `No path from spawn to exitTree trigger (${t.tileX},${t.tileY})`);
  }
});

test('tile coordinate helpers and Euclidean tile distance', () => {
  assert.deepEqual(tileToWorldCenter(0, 0), { x: 60, y: 60 });
  assert.deepEqual(tileToWorldCenter(2, 3, 120), { x: 300, y: 420 });
  assert.deepEqual(worldToTile(300, 420, 120), { tileX: 2, tileY: 3 });
  assert.equal(tileDistance({ tileX: 0, tileY: 0 }, { tileX: 3, tileY: 4 }), 5);
});
