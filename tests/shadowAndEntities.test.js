import test from 'node:test';
import assert from 'node:assert/strict';
import { LIGHT_CONFIG } from '../src/config/lightConfig.js';
import { computeOvalShadowTransform, computeShadowTransform } from '../src/core/ShadowSystem.js';
import { PlayerController, computeHoverState } from '../src/entities/PlayerController.js';
import { VillagerController, computeWalkVisualCorrection } from '../src/entities/VillagerController.js';
import { GuardController } from '../src/entities/GuardController.js';
import { AmbientCreatureController } from '../src/entities/AmbientCreatureController.js';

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

test('GuardController keeps position and scale completely stationary on update', () => {
  const sprite = {
    x: 422,
    y: 948,
    scaleX: 0.4,
    scaleY: 0.4,
    setDepth() {},
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
  };
  const guard = new GuardController({ config: { spriteKey: 'guard_1' }, sprite });
  for (let i = 0; i < 20; i += 1) {
    guard.update(0.1);
  }
  assert.equal(sprite.x, 422);
  assert.equal(sprite.y, 948);
  assert.equal(sprite.scaleX, 0.4);
  assert.equal(sprite.scaleY, 0.4);
});

test('PlayerController flips, bounces, and resets cleanly for single-frame character sprites', () => {
  const grid = Array.from({ length: 10 }, () => Array(10).fill(0));
  const sprite = {
    x: 200,
    y: 200,
    scaleX: 0.45,
    scaleY: 0.45,
    angle: 0,
    flipX: false,
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setAngle(a) {
      this.angle = a;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
  };
  const player = new PlayerController({ sprite, spriteKey: 'player_1', walkableGrid: grid });
  assert.equal(player.hasSheetAnims, false);

  player.update(0.1, { x: -1, y: 0 }, false);
  assert.equal(sprite.flipX, true);
  assert.notEqual(sprite.angle, 0);

  player.update(0.1, { x: 1, y: 0 }, false);
  assert.equal(sprite.flipX, false);

  player.update(0.1, { x: 0, y: 0 }, false);
  assert.equal(sprite.angle, 0);
  assert.equal(sprite.scaleX, 0.45);
  assert.equal(sprite.scaleY, 0.45);
});

test('PlayerController switches dedicated 4-dir textures without flipping and uses back for climb', () => {
  const grid = Array.from({ length: 10 }, () => Array(10).fill(0));
  const available = new Set(['player_2', 'player_2_back', 'player_2_left', 'player_2_right']);
  const sprite = {
    x: 200,
    y: 200,
    scaleX: 0.45,
    scaleY: 0.45,
    flipX: true,
    texture: { key: 'player_2' },
    scene: {
      textures: {
        exists: (k) => available.has(k),
      },
    },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setTexture(key) {
      this.texture = { key };
    },
  };
  const player = new PlayerController({ sprite, spriteKey: 'player_2', walkableGrid: grid });

  player.update(0.1, { x: -1, y: 0 }, false);
  assert.equal(sprite.texture.key, 'player_2_left');
  assert.equal(sprite.flipX, false);

  player.update(0.1, { x: 1, y: 0 }, false);
  assert.equal(sprite.texture.key, 'player_2_right');
  assert.equal(sprite.flipX, false);

  player.update(0.1, { x: 0, y: -1 }, false);
  assert.equal(sprite.texture.key, 'player_2_back');

  player.update(0.1, { x: 0, y: 1 }, false);
  assert.equal(sprite.texture.key, 'player_2');

  player.startClimbExit(200, 100);
  assert.equal(sprite.texture.key, 'player_2_back');
});

test('VillagerController switches dedicated 4-dir textures cleanly when facing and walking', () => {
  const available = new Set(['villager_1', 'villager_1_back', 'villager_1_left', 'villager_1_right']);
  const sprite = {
    x: 1200,
    y: 660,
    scaleX: 0.42,
    scaleY: 0.42,
    flipX: false,
    texture: { key: 'villager_1' },
    scene: { textures: { exists: (k) => available.has(k) } },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setTexture(key) {
      this.texture = { key };
    },
  };
  const villager = new VillagerController({
    config: { spriteKey: 'villager_1', patrolBounds: { minX: 10, maxX: 14, minY: 5, maxY: 5 } },
    sprite,
    rng: () => 0.9,
  });

  villager.faceToward(900, 660);
  assert.equal(sprite.texture.key, 'villager_1_left');
  assert.equal(sprite.flipX, false);

  villager.faceToward(1500, 660);
  assert.equal(sprite.texture.key, 'villager_1_right');
  assert.equal(sprite.flipX, false);

  villager.faceToward(1200, 300);
  assert.equal(sprite.texture.key, 'villager_1_back');

  villager.faceToward(1200, 900);
  assert.equal(sprite.texture.key, 'villager_1');
});

test('VillagerController horizontalOnly flyer hovers above grounded shadow and moves strictly left/right', () => {
  const existingAnims = new Set([
    'npc_remi_walk_left',
    'npc_remi_walk_right',
    'npc_remi_idle_left',
    'npc_remi_idle_right',
  ]);
  const baseY = 1046;
  const sprite = {
    x: 180,
    y: baseY,
    height: 408,
    scaleX: 164 / 408,
    scaleY: 164 / 408,
    displayHeight: 164,
    originX: 0.5,
    originY: 1,
    angle: 0,
    flipX: false,
    hoverLiftPx: 0,
    anims: {
      currentAnim: null,
      exists: (k) => existingAnims.has(k),
      play(key) {
        this.currentAnim = { key };
      },
    },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setOrigin(ox, oy) {
      this.originX = ox;
      this.originY = oy;
    },
    setAngle(deg) {
      this.angle = deg;
    },
  };

  const remi = new VillagerController({
    config: {
      spriteKey: 'npc_remi',
      patrolBounds: { minX: 0, maxX: 4, minY: 8, maxY: 8 },
    },
    sprite,
    speed: 115,
    rng: () => 0.9,
    horizontalOnly: true,
    hoverConfig: {
      baseLiftPx: 17,
      idleBobPx: 1.2,
      moveBobPx: 2.4,
      idleBobSpeed: 2.2,
      moveBobSpeed: 5.2,
      idlePitchDeg: 0.5,
      movePitchDeg: 0.9,
    },
  });

  // Starts facing right with elevated origin & hoverLiftPx
  assert.equal(remi.facing, 'right');
  assert.equal(sprite.anims.currentAnim?.key, 'npc_remi_idle_right');
  assert.ok(sprite.hoverLiftPx > 0);
  assert.ok(sprite.originY > 1);

  // faceToward directly above/below must remain left/right only
  remi.faceToward(100, 100);
  assert.equal(remi.facing, 'left');
  assert.equal(sprite.anims.currentAnim?.key, 'npc_remi_idle_left');
  remi.faceToward(260, 2000);
  assert.equal(remi.facing, 'right');
  assert.equal(sprite.anims.currentAnim?.key, 'npc_remi_idle_right');

  // Trigger patrol walk and verify strictly horizontal movement with grounded y & bobbing lift
  const lifts = [];
  remi.stepState(10);
  assert.equal(remi.state, 'WALK');
  assert.equal(remi.targetWorld.y, baseY);
  for (let i = 0; i < 6; i += 1) {
    remi.stepState(0.2);
    assert.equal(sprite.y, baseY);
    lifts.push(sprite.hoverLiftPx);
  }
  assert.notEqual(sprite.x, 180);
  assert.ok(Math.max(...lifts) > Math.min(...lifts), 'expected hoverLiftPx to oscillate while flying');

  // While talking, horizontal travel stops but hover lift stays active (> 0)
  const pausedX = sprite.x;
  remi.setTalking(true);
  remi.stepState(0.5);
  assert.equal(sprite.x, pausedX);
  assert.equal(sprite.y, baseY);
  assert.ok(sprite.hoverLiftPx > 0);
});

test('VillagerController hybrid dirWalkAnims plays left/right walk sheets without wobble and restores static idle', () => {
  const existingAnims = new Set(['villager_1_walk_left', 'villager_1_walk_right']);
  const availableTex = new Set(['villager_1', 'villager_1_back', 'villager_1_left', 'villager_1_right']);
  let stoppedCount = 0;
  const sprite = {
    x: 1500,
    y: 686,
    height: 256,
    scaleX: 108 / 256,
    scaleY: 108 / 256,
    displayHeight: 108,
    angle: 0,
    flipX: false,
    texture: { key: 'villager_1' },
    scene: {
      textures: { exists: (k) => availableTex.has(k) },
      anims: { exists: (k) => existingAnims.has(k) },
    },
    anims: {
      currentAnim: null,
      exists: (k) => existingAnims.has(k),
      play(key) {
        this.currentAnim = { key };
      },
      stop() {
        stoppedCount += 1;
        this.currentAnim = null;
      },
    },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setAngle(deg) {
      this.angle = deg;
    },
    setTexture(key) {
      this.texture = { key };
    },
  };

  const milo = new VillagerController({
    config: {
      spriteKey: 'villager_1',
      patrolBounds: { minX: 10, maxX: 16, minY: 5, maxY: 5 },
    },
    sprite,
    rng: () => 0.9,
  });

  // Starts in static front idle (NOT full hasSheetAnims)
  assert.equal(milo.hasSheetAnims, false);
  assert.equal(milo.playingDirSheetAnim, false);
  assert.equal(sprite.texture.key, 'villager_1');

  // Walk RIGHT -> plays villager_1_walk_right with angle locked at 0 (no synthetic wobble)
  milo.state = 'WALK';
  milo.targetWorld = { x: 1800, y: 686 };
  milo.stepState(0.1);
  assert.equal(milo.playingDirSheetAnim, true);
  assert.equal(sprite.anims.currentAnim?.key, 'villager_1_walk_right');
  assert.equal(sprite.angle, 0);
  assert.equal(sprite.flipX, false);

  // Walk LEFT -> switches to villager_1_walk_left without flipping
  milo.targetWorld = { x: 1200, y: 686 };
  milo.stepState(0.1);
  assert.equal(sprite.anims.currentAnim?.key, 'villager_1_walk_left');
  assert.equal(sprite.flipX, false);
  assert.equal(sprite.angle, 0);

  // Talking / idle stops walk anim and restores static direction texture cleanly
  milo.setTalking(true);
  assert.equal(milo.playingDirSheetAnim, false);
  assert.equal(stoppedCount, 1);
  assert.equal(sprite.texture.key, 'villager_1_left');

  milo.faceToward(1800, 686);
  assert.equal(sprite.texture.key, 'villager_1_right');
  milo.faceToward(1500, 1200);
  assert.equal(sprite.texture.key, 'villager_1');
  milo.faceToward(1500, 200);
  assert.equal(sprite.texture.key, 'villager_1_back');
});

test('VillagerController stationary lockedFacing flyer hovers in place and stays facing locked direction', () => {
  const existingAnims = new Set(['npc_professor_idle_right', 'npc_professor_walk_right']);
  const sprite = {
    x: 384,
    y: 1904,
    height: 408,
    scaleX: 164 / 408,
    scaleY: 164 / 408,
    displayHeight: 164,
    originX: 0.5,
    originY: 1,
    angle: 0,
    flipX: false,
    hoverLiftPx: 0,
    anims: {
      currentAnim: null,
      exists: (k) => existingAnims.has(k),
      play(key) {
        this.currentAnim = { key };
      },
    },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setOrigin(ox, oy) {
      this.originX = ox;
      this.originY = oy;
    },
    setAngle(deg) {
      this.angle = deg;
    },
  };

  const prof = new VillagerController({
    config: { spriteKey: 'npc_professor', patrolBounds: null },
    sprite,
    speed: 115,
    lockedFacing: 'right',
    hoverConfig: {
      baseLiftPx: 17,
      idleBobPx: 1.2,
      moveBobPx: 2.4,
      idleBobSpeed: 2.2,
      moveBobSpeed: 5.2,
      idlePitchDeg: 0.5,
      movePitchDeg: 0.9,
    },
  });

  assert.equal(prof.hasSheetAnims, true);
  assert.equal(prof.facing, 'right');
  assert.equal(sprite.anims.currentAnim?.key, 'npc_professor_idle_right');
  assert.ok(sprite.hoverLiftPx > 0);
  assert.ok(sprite.originY > 1);

  const lifts = [];
  for (let i = 0; i < 8; i += 1) {
    prof.stepState(0.25);
    assert.equal(sprite.x, 384);
    assert.equal(sprite.y, 1904);
    lifts.push(sprite.hoverLiftPx);
  }
  assert.ok(Math.max(...lifts) > Math.min(...lifts), 'expected hoverLiftPx to oscillate while hovering stationary');

  // faceToward from left/above/below must keep facing locked to right
  prof.faceToward(100, 1904);
  assert.equal(prof.facing, 'right');
  prof.faceToward(384, 2400);
  assert.equal(prof.facing, 'right');
  assert.equal(sprite.anims.currentAnim?.key, 'npc_professor_idle_right');
});

test('AmbientCreatureController hovers flying bat smoothly with altitude and breathes ground monsters in place', () => {
  const batAltitudes = [];
  const batSprite = {
    x: 900,
    y: 3175,
    scaleX: 0.5,
    scaleY: 0.5,
    anims: { exists: () => true, play() {} },
    setDepth() {},
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
  };
  const bat = new AmbientCreatureController({
    config: { spriteKey: 'monster_bat', type: 'monster', flies: true, depthOffset: 120 },
    sprite: batSprite,
    shadowSystem: { syncShadow: (_s, alt) => batAltitudes.push(alt) },
    phaseOffset: 0,
  });
  bat.update(0.35);
  const y1 = batSprite.y;
  bat.update(0.85);
  const y2 = batSprite.y;
  assert.equal(batSprite.x, 900);
  assert.notEqual(y1, y2, 'flying bat should hover up and down');
  assert.ok(batAltitudes.every((a) => a > 0), 'bat shadow altitude should stay elevated');

  let wolfPlayed = false;
  const wolfSprite = {
    x: 1740,
    y: 3325,
    scaleX: 0.43,
    scaleY: 0.43,
    anims: {
      exists: () => true,
      play: () => {
        wolfPlayed = true;
      },
    },
    setDepth() {},
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
  };
  const wolf = new AmbientCreatureController({
    config: { spriteKey: 'monster_wolf', type: 'monster' },
    sprite: wolfSprite,
    phaseOffset: 0,
  });
  wolf.update(0.75);
  assert.equal(wolfPlayed, true, 'animated ground monster should play its spritesheet idle anim');
  assert.equal(wolfSprite.x, 1740);
  assert.equal(wolfSprite.y, 3325);
  assert.equal(wolfSprite.scaleY, 0.43, 'animated ground monster should not apply extra scale distortion');

  const toadSprite = {
    x: 2560,
    y: 3060,
    scaleX: 0.33,
    scaleY: 0.33,
    anims: { exists: () => false, play() { throw new Error('should not play missing anim'); } },
    setDepth() {},
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
  };
  const toad = new AmbientCreatureController({
    config: { spriteKey: 'monster_toad', type: 'monster' },
    sprite: toadSprite,
    phaseOffset: 0,
  });
  toad.update(0.75);
  assert.equal(toadSprite.x, 2560);
  assert.equal(toadSprite.y, 3060);
  assert.notEqual(toadSprite.scaleY, 0.33, 'static single-frame ground monster should gently breathe in place');
});

test('PlayerController plays directional front-walk spritesheet without wobble and restores static idle/dirs', () => {
  const grid = Array.from({ length: 10 }, () => Array(10).fill(0));
  const availableTex = new Set(['player_2', 'player_2_back', 'player_2_left', 'player_2_right']);
  const availableAnims = new Set(['player_2_walk_front']);
  let stoppedCount = 0;
  const sprite = {
    x: 200,
    y: 200,
    height: 512,
    displayHeight: 112,
    scaleX: 112 / 512,
    scaleY: 112 / 512,
    angle: 0,
    flipX: false,
    texture: { key: 'player_2' },
    frame: { height: 512 },
    scene: {
      textures: { exists: (k) => availableTex.has(k) },
      anims: { exists: (k) => availableAnims.has(k) },
    },
    anims: {
      currentAnim: null,
      isPlaying: false,
      play(key) {
        this.currentAnim = { key };
        this.isPlaying = true;
        sprite.frame = { height: 384 };
      },
      stop() {
        this.isPlaying = false;
        this.currentAnim = null;
        stoppedCount += 1;
        sprite.frame = { height: 512 };
      },
    },
    setDepth() {},
    setFlipX(v) {
      this.flipX = v;
    },
    setAngle(a) {
      this.angle = a;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setTexture(key) {
      this.texture = { key };
      this.frame = { height: 512 };
    },
  };

  const player = new PlayerController({ sprite, spriteKey: 'player_2', walkableGrid: grid });
  assert.equal(player.hasSheetAnims, false);

  // Walking down/front plays dedicated 16-frame walk animation with zero angle wobble
  player.update(0.1, { x: 0, y: 1 }, false);
  assert.equal(sprite.anims.currentAnim?.key, 'player_2_walk_front');
  assert.equal(sprite.anims.isPlaying, true);
  assert.equal(sprite.angle, 0);
  assert.equal(sprite.flipX, false);
  assert.ok(Math.abs(sprite.scaleY - 112 / 384) < 1e-6);

  // Stopping returns to static front idle texture cleanly
  player.update(0.1, { x: 0, y: 0 }, false);
  assert.equal(sprite.anims.isPlaying, false);
  assert.ok(stoppedCount >= 1);
  assert.equal(sprite.texture.key, 'player_2');
  assert.ok(Math.abs(sprite.scaleY - 112 / 512) < 1e-6);

  // Walking left switches to static left texture
  player.update(0.1, { x: -1, y: 0 }, false);
  assert.equal(sprite.texture.key, 'player_2_left');
  assert.equal(sprite.flipX, false);
});

test('PlayerController.startClimbExit keeps player depth locked in front of the Giant Tree', () => {
  const grid = Array.from({ length: 12 }, () => Array(12).fill(0));
  const depths = [];
  const sprite = {
    x: 3100,
    y: 980,
    depth: 980,
    scaleX: 0.22,
    scaleY: 0.22,
    frame: { height: 512 },
    texture: { key: 'player_1' },
    scene: { textures: { exists: (k) => k === 'player_1' || k === 'player_1_back' } },
    setDepth(d) {
      this.depth = d;
      depths.push(d);
    },
    setFlipX() {},
    setAngle() {},
    setScale() {},
    setTexture(k) {
      this.texture = { key: k };
    },
  };
  const treeDepth = 912;
  const climbDepth = treeDepth + 32; // in front of tree + exit badge
  const player = new PlayerController({ sprite, spriteKey: 'player_1', walkableGrid: grid });
  let finished = false;
  player.startClimbExit(3226, 440, () => {
    finished = true;
  }, climbDepth);

  assert.equal(sprite.depth, climbDepth);
  for (let i = 0; i < 6; i += 1) {
    player.update(0.05, { x: 0, y: 0 }, false);
    assert.ok(sprite.depth > treeDepth, `expected depth ${sprite.depth} > treeDepth ${treeDepth}`);
    assert.equal(sprite.depth, climbDepth);
  }
  // Finish climbing all the way past targetY
  for (let i = 0; i < 100 && !finished; i += 1) {
    player.update(0.05, { x: 0, y: 0 }, false);
  }
  assert.equal(finished, true);
  assert.equal(sprite.depth, climbDepth);
  assert.ok(depths.every((d) => d === climbDepth));
});

test('computeHoverState and PlayerController hoverConfig lift player visually while grounding shadow', () => {
  const idle = computeHoverState(Math.PI / 2, false, { baseLiftPx: 20, idleBobPx: 3.5, moveBobPx: 9.0 });
  const moving = computeHoverState(Math.PI / 2, true, { baseLiftPx: 20, idleBobPx: 3.5, moveBobPx: 9.0 });
  assert.ok(Math.abs(idle.liftPx - 23.5) < 1e-6);
  assert.ok(Math.abs(moving.liftPx - 29.0) < 1e-6);

  const grid = Array.from({ length: 10 }, () => Array(10).fill(0));
  const sprite = {
    x: 240,
    y: 240,
    height: 408,
    displayHeight: 164,
    scaleX: 164 / 408,
    scaleY: 164 / 408,
    originX: 0.5,
    originY: 1,
    angle: 0,
    flipX: false,
    texture: { key: 'player_2' },
    frame: { height: 408 },
    scene: {
      textures: { exists: (k) => k === 'player_2' || k === 'player_2_back' },
      anims: { exists: () => false },
    },
    setOrigin(ox, oy) {
      this.originX = ox;
      this.originY = oy;
    },
    setAngle(a) {
      this.angle = a;
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setFlipX(v) {
      this.flipX = v;
    },
    setDepth() {},
    setTexture(k) {
      this.texture = { key: k };
    },
  };

  const player = new PlayerController({
    sprite,
    spriteKey: 'player_2',
    walkableGrid: grid,
    hoverConfig: {
      baseLiftPx: 20,
      idleBobPx: 3.5,
      moveBobPx: 9.0,
      idleBobSpeed: 2.6,
      moveBobSpeed: 7.5,
      idlePitchDeg: 1.0,
      movePitchDeg: 2.6,
    },
  });

  // Idle hover lifts originY > 1 while ground y stays fixed at 240
  player.update(0.15, { x: 0, y: 0 }, false);
  assert.equal(sprite.y, 240);
  assert.ok(player.hoverLiftPx > 20);
  assert.ok(sprite.originY > 1.1);
  assert.equal(sprite.hoverLiftPx, player.hoverLiftPx);

  // Moving produces larger vertical bob excursion and gentle pitch
  let minLift = Infinity;
  let maxLift = -Infinity;
  for (let i = 0; i < 20; i += 1) {
    player.update(0.05, { x: -1, y: 0 }, false);
    minLift = Math.min(minLift, player.hoverLiftPx);
    maxLift = Math.max(maxLift, player.hoverLiftPx);
  }
  assert.ok(maxLift - minLift > 10, `expected moving bob span > 10px, got ${(maxLift - minLift).toFixed(2)}`);

  // Shadow stays grounded at y + offsetY and shrinks/fades inversely with hoverLiftPx
  const lowShadow = computeShadowTransform({ x: 240, y: 240, scaleX: 1, scaleY: 1, hoverLiftPx: 0 }, LIGHT_CONFIG, 0);
  const highShadow = computeShadowTransform({ x: 240, y: 240, scaleX: 1, scaleY: 1, hoverLiftPx: 30 }, LIGHT_CONFIG, 0);
  assert.equal(lowShadow.y, highShadow.y);
  assert.ok(highShadow.scaleX < lowShadow.scaleX);
  assert.ok(highShadow.scaleY < lowShadow.scaleY);
  assert.ok(highShadow.alpha < lowShadow.alpha);
});

test('computeOvalShadowTransform stays centered under feet and scales/fades cleanly with hover and climb', () => {
  const ground = computeOvalShadowTransform({ x: 300, y: 400, hoverLiftPx: 0 }, { radiusX: 31, radiusY: 9, offsetY: -3, alpha: 0.38 }, 0);
  assert.equal(ground.x, 300);
  assert.equal(ground.y, 397);
  assert.equal(ground.width, 62);
  assert.equal(ground.height, 18);
  assert.equal(ground.alpha, 0.38);

  const hover = computeOvalShadowTransform({ x: 300, y: 400, hoverLiftPx: 18 }, { radiusX: 34, radiusY: 9.5, offsetY: -2, alpha: 0.38 }, 0);
  assert.equal(hover.x, 300);
  assert.equal(hover.y, 398);
  assert.ok(hover.width < 68);
  assert.ok(hover.height < 19);
  assert.ok(hover.alpha < 0.38);

  const climbing = computeOvalShadowTransform({ x: 300, y: 300, hoverLiftPx: 0 }, { radiusX: 34, radiusY: 9.5, offsetY: -2, alpha: 0.38 }, 1);
  assert.ok(climbing.y > 300);
  assert.ok(climbing.alpha < ground.alpha);
  assert.ok(climbing.width < 68);
});

test('computeWalkVisualCorrection and VillagerController keep idle and walk visual heights matched', () => {
  const corr = computeWalkVisualCorrection(384, 355.8, 366.7);
  assert.ok(Math.abs(corr.heightScale - 384 / 355.8) < 0.001);
  assert.ok(Math.abs(corr.originY - 366.7 / 384) < 0.001);

  const sprite = {
    x: 500,
    y: 600,
    height: 256,
    displayHeight: 135,
    scaleX: 135 / 256,
    scaleY: 135 / 256,
    originY: 1,
    frame: { height: 256 },
    texture: { key: 'villager_4' },
    scene: {
      textures: { exists: (k) => ['villager_4', 'villager_4_left', 'villager_4_right'].includes(k) },
      anims: { exists: (k) => k === 'villager_4_walk_left' },
    },
    anims: {
      currentAnim: null,
      play(key) {
        this.currentAnim = { key };
        sprite.frame = { height: 384 };
      },
      stop() {
        this.currentAnim = null;
      },
    },
    setTexture(key) {
      this.texture = { key };
      this.frame = { height: 256 };
    },
    setScale(sx, sy) {
      this.scaleX = sx;
      this.scaleY = sy;
    },
    setOrigin(_ox, oy) {
      this.originY = oy;
    },
    setAngle() {},
    setFlipX() {},
    setDepth() {},
  };

  const villager = new VillagerController({
    config: { spriteKey: 'villager_4', patrolBounds: { minX: 2, maxX: 6, minY: 4, maxY: 4 } },
    sprite,
    tileSize: 120,
    walkVisualMetrics: corr,
  });

  // Walk left uses corrected scale & grounded originY so visible height stays 135px
  villager._playAnim('walk', 'left');
  assert.equal(villager.playingDirSheetAnim, true);
  assert.ok(Math.abs(sprite.scaleY * 355.8 - 135) < 0.05);
  assert.ok(Math.abs(sprite.originY - corr.originY) < 0.001);

  // Returning to static idle restores 135/256 scale & originY = 1
  villager._playAnim('idle', 'left');
  assert.equal(villager.playingDirSheetAnim, false);
  assert.ok(Math.abs(sprite.scaleY * 256 - 135) < 0.05);
  assert.equal(sprite.originY, 1);
});
