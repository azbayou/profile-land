import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT_CONFIG } from '../src/config/lightConfig.js';
import { computeShadowTransform } from '../src/core/ShadowSystem.js';
import { PlayerController } from '../src/entities/PlayerController.js';
import { VillagerController } from '../src/entities/VillagerController.js';

function createMockSprite(x, y) {
  return {
    x,
    y,
    scaleX: 1,
    scaleY: 1,
    setDepth() {},
  };
}

test('computeShadowTransform casts consistently bottom-right and fades during climb', () => {
  const ground = computeShadowTransform(
    { x: 100, y: 200, textureKey: 'player_1', frameName: 3 },
    LIGHT_CONFIG,
    0,
  );
  const climbing = computeShadowTransform(
    { x: 100, y: 120, textureKey: 'player_1', frameName: 12 },
    LIGHT_CONFIG,
    1,
  );

  assert.ok(ground.x > 100);
  assert.ok(ground.y > 200);
  assert.equal(ground.textureKey, 'player_1');
  assert.equal(ground.frameName, 3);
  assert.ok(climbing.alpha < ground.alpha);
  assert.equal(climbing.frameName, 12);
});

test('VillagerController transitions IDLE <-> WALK within patrolBounds and pauses when talking', () => {
  const sprite = createMockSprite(10 * 120 + 60, 5 * 120 + 60);
  const villager = new VillagerController({
    config: {
      spriteKey: 'villager_base_1',
      patrolBounds: { minX: 10, maxX: 12, minY: 5, maxY: 5 },
    },
    sprite,
    rng: () => 0.9,
  });

  assert.equal(villager.state, 'IDLE');
  // Trigger transition out of IDLE
  villager.stepState(10);
  assert.equal(villager.state, 'WALK');
  assert.ok(villager.targetTile.tileX >= 10 && villager.targetTile.tileX <= 12);
  assert.equal(villager.targetTile.tileY, 5);

  const prevX = sprite.x;
  villager.setTalking(true);
  villager.stepState(1);
  assert.equal(sprite.x, prevX);
});

test('PlayerController cancels auto-walk immediately on manual input or cancelAutoWalk', () => {
  const grid = Array.from({ length: 10 }, () => Array(10).fill(0));
  const sprite = createMockSprite(180, 180);
  let cancelledNotified = false;
  const player = new PlayerController({
    sprite,
    spriteKey: 'player_1',
    walkableGrid: grid,
    onAutoWalkCancel: () => {
      cancelledNotified = true;
    },
  });

  player.setAutoWalkPath([{ tileX: 5, tileY: 1 }]);
  assert.equal(player.isAutoWalking(), true);

  player.update(0.1, { x: 1, y: 0 }, false);
  assert.equal(player.isAutoWalking(), false);
  assert.equal(cancelledNotified, true);

  player.setAutoWalkPath([{ tileX: 6, tileY: 1 }]);
  player.cancelAutoWalk(false);
  assert.equal(player.isAutoWalking(), false);
});
