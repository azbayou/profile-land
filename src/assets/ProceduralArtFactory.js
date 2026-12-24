const INK = '#2b2d42';

export const CHAR_FRAME_W = 96;
export const CHAR_FRAME_H = 112;
export const CREATURE_FRAME_W = 88;
export const CREATURE_FRAME_H = 88;

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas;
}

function drawRoundedShadowBody(ctx, cx, cy, w, h, color) {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.roundRect(cx - w / 2, cy - h / 2, w, h, Math.min(w, h) * 0.42);
  ctx.fill();
  ctx.stroke();
}

function drawCharacterFrame(ctx, fx, fy, { tunicColor, hairColor, accentColor, skinColor = '#f7d9c4', hatColor = null }, dir, frameIdx) {
  const cx = fx + CHAR_FRAME_W / 2;
  const bottomY = fy + CHAR_FRAME_H - 8;
  const walkSwing = frameIdx === 1 ? -4 : frameIdx === 2 ? 4 : 0;
  const bob = frameIdx === 0 ? 0 : -3;

  ctx.save();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = INK;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Little feet
  ctx.fillStyle = '#5c4033';
  const leftFootY = dir === 'climb' ? bottomY - 4 + (frameIdx % 2) * 5 : bottomY - 2 + (walkSwing > 0 ? -2 : 0);
  const rightFootY = dir === 'climb' ? bottomY - 4 - (frameIdx % 2) * 5 : bottomY - 2 + (walkSwing < 0 ? -2 : 0);
  ctx.beginPath();
  ctx.ellipse(cx - 10, leftFootY, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 10, rightFootY, 7, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Body / tunic
  const bodyY = bottomY - 24 + bob;
  drawRoundedShadowBody(ctx, cx, bodyY, 38, 36, tunicColor);

  // Cute belt / scarf accent
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.roundRect(cx - 18, bodyY + 4, 36, 9, 4);
  ctx.fill();
  ctx.stroke();

  // Arms
  const armOffsetY = dir === 'climb' ? -14 + (frameIdx % 2) * 8 : walkSwing * 0.6;
  ctx.fillStyle = tunicColor;
  ctx.beginPath();
  ctx.ellipse(cx - 21, bodyY - 2 + armOffsetY, 7, 11, dir === 'climb' ? -0.4 : 0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx + 21, bodyY - 2 - armOffsetY, 7, 11, dir === 'climb' ? 0.4 : -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head
  const headY = bottomY - 58 + bob;
  ctx.fillStyle = dir === 'back' || dir === 'climb' ? hairColor : skinColor;
  ctx.beginPath();
  ctx.ellipse(cx, headY, 24, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Hair cap
  ctx.fillStyle = hairColor;
  if (dir === 'back' || dir === 'climb') {
    ctx.beginPath();
    ctx.ellipse(cx, headY - 2, 24, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, headY - 9, 24, 14, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Side tufts
    ctx.beginPath();
    ctx.ellipse(cx - 18, headY - 2, 7, 11, 0.25, 0, Math.PI * 2);
    ctx.ellipse(cx + 18, headY - 2, 7, 11, -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Optional cozy cap / hat
  if (hatColor) {
    ctx.fillStyle = hatColor;
    ctx.beginPath();
    ctx.ellipse(cx, headY - 19, 22, 10, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, headY - 18, 25, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Eyes & blush (for front, left, right)
  if (dir !== 'back' && dir !== 'climb') {
    const eyeShiftX = dir === 'left' ? -6 : dir === 'right' ? 6 : 0;
    ctx.fillStyle = INK;
    if (dir === 'front') {
      ctx.beginPath();
      ctx.arc(cx - 8, headY + 3, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + 8, headY + 3, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e07a8a';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(cx - 14, headY + 8, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 14, headY + 8, 4.5, 2.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Smile
      ctx.beginPath();
      ctx.arc(cx, headY + 7, 4, 0.15, Math.PI - 0.15);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx + eyeShiftX, headY + 3, 3.2, 0, Math.PI * 2);
      ctx.arc(cx + eyeShiftX + (dir === 'right' ? 8 : -8), headY + 3, 3.0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e07a8a';
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(cx + eyeShiftX + (dir === 'right' ? -3 : 3), headY + 8, 4, 2.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

/**
 * Generates a 3-column x (4 or 5)-row character spritesheet.
 * Rows: 0=front, 1=back, 2=left, 3=right, (4=climb for playable characters)
 */
function createCharacterSheet(palette, includeClimb = false) {
  const dirs = includeClimb ? ['front', 'back', 'left', 'right', 'climb'] : ['front', 'back', 'left', 'right'];
  const cols = 3;
  const canvas = makeCanvas(CHAR_FRAME_W * cols, CHAR_FRAME_H * dirs.length);
  const ctx = canvas.getContext('2d');
  dirs.forEach((dir, r) => {
    for (let c = 0; c < cols; c += 1) {
      drawCharacterFrame(ctx, c * CHAR_FRAME_W, r * CHAR_FRAME_H, palette, dir, c);
    }
  });
  return canvas;
}

function createGuardCanvas(palette) {
  const canvas = makeCanvas(CHAR_FRAME_W, CHAR_FRAME_H);
  const ctx = canvas.getContext('2d');
  drawCharacterFrame(ctx, 0, 0, palette, 'front', 0);

  // Add cozy rounded spear & shield silhouette
  ctx.save();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.5;
  // Spear shaft
  ctx.fillStyle = '#b57c58';
  ctx.beginPath();
  ctx.roundRect(74, 16, 7, 86, 3);
  ctx.fill();
  ctx.stroke();
  // Spear tip
  ctx.fillStyle = '#c7bfb2';
  ctx.beginPath();
  ctx.moveTo(77.5, 4);
  ctx.lineTo(86, 22);
  ctx.lineTo(69, 22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Shield
  ctx.fillStyle = palette.shieldColor || '#a0c4e8';
  ctx.beginPath();
  ctx.roundRect(10, 56, 22, 28, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fff8e7';
  ctx.beginPath();
  ctx.arc(21, 70, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  return canvas;
}

function createMonsterSheet(kind) {
  const frames = 4;
  const canvas = makeCanvas(CREATURE_FRAME_W * frames, CREATURE_FRAME_H);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < frames; i += 1) {
    const cx = i * CREATURE_FRAME_W + CREATURE_FRAME_W / 2;
    const baseY = CREATURE_FRAME_H - 12;
    const squish = Math.sin((i / frames) * Math.PI * 2);
    const sx = 1 + squish * 0.08;
    const sy = 1 - squish * 0.09;

    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(sx, sy);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3.5;

    if (kind === 'slime') {
      ctx.fillStyle = '#88d498';
      ctx.beginPath();
      ctx.ellipse(0, -20, 26, 22, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(26, -6);
      ctx.quadraticCurveTo(0, 4, -26, -6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a8e6cf';
      ctx.beginPath();
      ctx.ellipse(-9, -26, 8, 5, -0.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Cozy forest mushroom creature
      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.roundRect(-14, -26, 28, 24, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#7a5195';
      ctx.beginPath();
      ctx.ellipse(0, -26, 28, 18, 0, Math.PI, Math.PI * 2);
      ctx.lineTo(28, -22);
      ctx.quadraticCurveTo(0, -14, -28, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fff8e7';
      ctx.beginPath();
      ctx.arc(-10, -32, 4, 0, Math.PI * 2);
      ctx.arc(9, -30, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Friendly sleepy/cute eyes
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-8, -14, 3, 0, Math.PI * 2);
    ctx.arc(8, -14, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}

function createSpiritSheet(kind) {
  const frames = 4;
  const canvas = makeCanvas(CREATURE_FRAME_W * frames, CREATURE_FRAME_H);
  const ctx = canvas.getContext('2d');
  for (let i = 0; i < frames; i += 1) {
    const cx = i * CREATURE_FRAME_W + CREATURE_FRAME_W / 2;
    const hover = Math.sin((i / frames) * Math.PI * 2) * 6;
    const cy = CREATURE_FRAME_H / 2 - 4 + hover;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;

    // Soft halo
    ctx.fillStyle = kind === 'wisp' ? 'rgba(139, 224, 219, 0.32)' : 'rgba(168, 230, 207, 0.32)';
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, Math.PI * 2);
    ctx.fill();

    // Core body
    ctx.fillStyle = kind === 'wisp' ? '#8be0db' : '#a8e6cf';
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (kind === 'leaf') {
      ctx.fillStyle = '#6aa87c';
      ctx.beginPath();
      ctx.ellipse(6, -18, 9, 5, -0.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(-5, -1, 2.5, 0, Math.PI * 2);
    ctx.arc(5, -1, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}

function createVineCurtainHalf(side) {
  const w = 720;
  const h = 960;
  const canvas = makeCanvas(w, h);
  const ctx = canvas.getContext('2d');

  // Deep cozy canopy backing
  const grad = ctx.createLinearGradient(0, 0, side === 'left' ? w : 0, h);
  grad.addColorStop(0, '#4f7c5e');
  grad.addColorStop(1, '#365842');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Hanging layered vines & leaves
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  for (let x = 24; x < w; x += 58) {
    ctx.strokeStyle = '#6aa87c';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= h; y += 80) {
      const sway = Math.sin(y * 0.015 + x) * 14;
      ctx.lineTo(x + sway, y);
    }
    ctx.stroke();

    for (let y = 32; y < h; y += 64) {
      const sway = Math.sin(y * 0.015 + x) * 14;
      const leafColor = (x + y) % 128 === 0 ? '#a8e6cf' : '#88d498';
      ctx.fillStyle = leafColor;
      ctx.strokeStyle = INK;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(x + sway - 14, y, 16, 10, -0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(x + sway + 14, y + 14, 16, 10, 0.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  // Soft edge trim facing the center seam
  const edgeX = side === 'left' ? w - 12 : 0;
  ctx.fillStyle = '#2b2d42';
  ctx.fillRect(edgeX, 0, 12, h);

  return canvas;
}

function createFallbackTileset() {
  const tile = 120;
  const canvas = makeCanvas(tile * 3, tile);
  const ctx = canvas.getContext('2d');
  // 0: grass
  ctx.fillStyle = '#88b366';
  ctx.fillRect(0, 0, tile, tile);
  // 1: dirt road
  ctx.fillStyle = '#dfcaa8';
  ctx.fillRect(tile, 0, tile, tile);
  // 2: water
  ctx.fillStyle = '#8be0db';
  ctx.fillRect(tile * 2, 0, tile, tile);
  return canvas;
}

function registerSheetAnimations(scene, key, includeClimb = false) {
  if (!scene.textures.exists(key)) return;
  const tex = scene.textures.get(key);
  if (!tex || tex.frameTotal <= 1) return;
  const rows = includeClimb
    ? [
        ['front', 0],
        ['back', 1],
        ['left', 2],
        ['right', 3],
        ['climb', 4],
      ]
    : [
        ['front', 0],
        ['back', 1],
        ['left', 2],
        ['right', 3],
      ];

  rows.forEach(([dir, r]) => {
    const start = r * 3;
    const walkKey = `${key}_walk_${dir}`;
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: scene.anims.generateFrameNumbers(key, { frames: [start, start + 1, start, start + 2] }),
        frameRate: dir === 'climb' ? 7 : 6.5,
        repeat: -1,
      });
    }
    const idleKey = `${key}_idle_${dir}`;
    if (!scene.anims.exists(idleKey)) {
      scene.anims.create({
        key: idleKey,
        frames: [{ key, frame: start }],
        frameRate: 1,
        repeat: -1,
      });
    }
  });
}

function registerCreatureIdle(scene, key, frames = 4, frameRate = 4.5) {
  const animKey = `${key}_idle`;
  if (!scene.textures.exists(key) || scene.anims.exists(animKey)) return;
  const endFrame = Math.max(0, frames - 1);
  scene.anims.create({
    key: animKey,
    frames: scene.anims.generateFrameNumbers(key, { start: 0, end: endFrame }),
    frameRate,
    repeat: -1,
  });
}

function addCanvasSheet(scene, key, canvas, frameWidth, frameHeight) {
  if (scene.textures.exists(key)) return;
  scene.textures.addSpriteSheet(key, canvas, { frameWidth, frameHeight });
}

function addCanvasImage(scene, key, canvas) {
  if (scene.textures.exists(key)) return;
  scene.textures.addCanvas(key, canvas);
}

export function ensureProceduralAssets(scene) {
  // Fallback tileset
  if (!scene.textures.exists('tileset_village')) {
    addCanvasImage(scene, 'tileset_village', createFallbackTileset());
  }

  // Playable characters (2x 4-dir + climb)
  const playerPalettes = {
    player_1: { tunicColor: '#6aa87c', hairColor: '#6e473b', accentColor: '#d4a373', hatColor: '#88d498' },
    player_2: { tunicColor: '#c97b63', hairColor: '#3d3448', accentColor: '#fff8e7', hatColor: '#e07a8a' },
  };
  for (const [key, palette] of Object.entries(playerPalettes)) {
    if (!scene.textures.exists(key)) {
      addCanvasSheet(scene, key, createCharacterSheet(palette, true), CHAR_FRAME_W, CHAR_FRAME_H);
    }

    const backTex = scene.textures.get(`${key}_back`);
    const hasDirSheets = Boolean(backTex && backTex.frameTotal > 2);
    if (hasDirSheets) {
      const dirMap = [
        ['front', key],
        ['back', `${key}_back`],
        ['left', `${key}_left`],
        ['right', `${key}_right`],
        ['climb', `${key}_back`],
      ];
      for (const [dir, texKey] of dirMap) {
        if (!scene.textures.exists(texKey)) continue;
        const tex = scene.textures.get(texKey);
        const names = tex?.getFrameNames?.() || [];
        const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
        const end = Math.max(0, frameCount - 1);
        const walkKey = `${key}_walk_${dir}`;
        if (!scene.anims.exists(walkKey)) {
          scene.anims.create({
            key: walkKey,
            frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end }),
            frameRate: 14,
            repeat: -1,
          });
        }
        if (dir !== 'climb') {
          const idleKey = `${key}_idle_${dir}`;
          if (!scene.anims.exists(idleKey)) {
            scene.anims.create({
              key: idleKey,
              frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end }),
              frameRate: 8,
              repeat: -1,
            });
          }
        }
      }
      continue;
    }

    registerSheetAnimations(scene, key, true);

    // Optional dedicated per-direction animated walk spritesheets (e.g. player_1_walk_front)
    for (const dir of ['front', 'back', 'left', 'right']) {
      const sheetKey = `${key}_walk_${dir}`;
      if (scene.textures.exists(sheetKey) && !scene.anims.exists(sheetKey)) {
        const tex = scene.textures.get(sheetKey);
        const names = tex?.getFrameNames?.() || [];
        const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
        scene.anims.create({
          key: sheetKey,
          frames: scene.anims.generateFrameNumbers(sheetKey, { start: 0, end: Math.max(0, frameCount - 1) }),
          frameRate: 14,
          repeat: -1,
        });
      }
    }
  }

  // 3 Base roaming villagers (4-dir, no climb)
  const villagerPalettes = {
    villager_base_1: { tunicColor: '#6aa87c', hairColor: '#8a5a44', accentColor: '#fff8e7' },
    villager_base_2: { tunicColor: '#c97b63', hairColor: '#5c4033', accentColor: '#a8e6cf' },
    villager_base_3: { tunicColor: '#a0c4e8', hairColor: '#b57c58', accentColor: '#fff8e7' },
  };
  for (const [key, palette] of Object.entries(villagerPalettes)) {
    if (!scene.textures.exists(key)) {
      addCanvasSheet(scene, key, createCharacterSheet(palette, false), CHAR_FRAME_W, CHAR_FRAME_H);
    }
    registerSheetAnimations(scene, key, false);
  }

  // Optional per-direction animated walk spritesheets for roaming villagers (e.g. villager_1_walk_left/right)
  for (const key of ['villager_1', 'villager_2', 'villager_3', 'villager_4', 'villager_5', 'villager_6']) {
    for (const dir of ['front', 'back', 'left', 'right']) {
      const sheetKey = `${key}_walk_${dir}`;
      if (scene.textures.exists(sheetKey) && !scene.anims.exists(sheetKey)) {
        const tex = scene.textures.get(sheetKey);
        const names = tex?.getFrameNames?.() || [];
        const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
        scene.anims.create({
          key: sheetKey,
          frames: scene.anims.generateFrameNumbers(sheetKey, { start: 0, end: Math.max(0, frameCount - 1) }),
          frameRate: 12,
          repeat: -1,
        });
      }
    }
  }

  // 3 Unique static front-facing guards
  const guardPalettes = {
    guard_1: { tunicColor: '#7a5195', hairColor: '#4f3a30', accentColor: '#c7bfb2', hatColor: '#7f8c8d', shieldColor: '#a0c4e8' },
    guard_2: { tunicColor: '#6aa87c', hairColor: '#6e473b', accentColor: '#d4a373', hatColor: '#8d99ae', shieldColor: '#c97b63' },
    guard_3: { tunicColor: '#b57c58', hairColor: '#2b2d42', accentColor: '#fff8e7', hatColor: '#6c757d', shieldColor: '#88d498' },
  };
  for (const [key, palette] of Object.entries(guardPalettes)) {
    if (!scene.textures.exists(key)) {
      addCanvasImage(scene, key, createGuardCanvas(palette));
    }
  }

  // Flying broomstick NPCs (horizontal left/right 12-frame spritesheets)
  for (const key of ['npc_remi']) {
    for (const dir of ['left', 'right']) {
      const texKey = `${key}_${dir}`;
      if (!scene.textures.exists(texKey)) continue;
      const tex = scene.textures.get(texKey);
      const names = tex?.getFrameNames?.() || [];
      const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
      const end = Math.max(0, frameCount - 1);
      const walkKey = `${key}_walk_${dir}`;
      if (!scene.anims.exists(walkKey)) {
        scene.anims.create({
          key: walkKey,
          frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end }),
          frameRate: 14,
          repeat: -1,
        });
      }
      const idleKey = `${key}_idle_${dir}`;
      if (!scene.anims.exists(idleKey)) {
        scene.anims.create({
          key: idleKey,
          frames: scene.anims.generateFrameNumbers(texKey, { start: 0, end }),
          frameRate: 8,
          repeat: -1,
        });
      }
    }
  }

  // Single-direction stationary hovering broomstick NPCs (e.g. npc_professor facing right)
  for (const [key, dir] of [['npc_professor', 'right']]) {
    if (!scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key);
    const names = tex?.getFrameNames?.() || [];
    const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
    const end = Math.max(0, frameCount - 1);
    const idleKey = `${key}_idle_${dir}`;
    if (!scene.anims.exists(idleKey)) {
      scene.anims.create({
        key: idleKey,
        frames: scene.anims.generateFrameNumbers(key, { start: 0, end }),
        frameRate: 8,
        repeat: -1,
      });
    }
    const walkKey = `${key}_walk_${dir}`;
    if (!scene.anims.exists(walkKey)) {
      scene.anims.create({
        key: walkKey,
        frames: scene.anims.generateFrameNumbers(key, { start: 0, end }),
        frameRate: 14,
        repeat: -1,
      });
    }
  }

  // Stationary animated NPCs (e.g. npc_kite_kid swaying kite & ribbon tail)
  for (const [key, fps] of [['npc_kite_kid', 8]]) {
    if (!scene.textures.exists(key)) continue;
    const tex = scene.textures.get(key);
    const names = tex?.getFrameNames?.() || [];
    const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
    const idleKey = `${key}_idle`;
    if (!scene.anims.exists(idleKey)) {
      scene.anims.create({
        key: idleKey,
        frames: scene.anims.generateFrameNumbers(key, { start: 0, end: Math.max(0, frameCount - 1) }),
        frameRate: fps,
        repeat: -1,
      });
    }
  }

  // Ambient creatures (stationary idle-animated)
  const monsters = [
    ['monster_slime', 'slime'],
    ['monster_shroom', 'shroom'],
  ];
  for (const [key, kind] of monsters) {
    if (!scene.textures.exists(key)) {
      addCanvasSheet(scene, key, createMonsterSheet(kind), CREATURE_FRAME_W, CREATURE_FRAME_H);
    }
    registerCreatureIdle(scene, key, 4);
  }

  for (const [key, fps] of [
    ['monster_bat', 7],
    ['monster_spider', 10],
    ['monster_wolf', 10],
    ['prop_pond_anim', 10],
    ['prop_pen_chicken', 10],
    ['prop_pen_sheep', 10],
    ['prop_pen_cow', 10],
    ['prop_farm_rice', 8],
    ['prop_farm_orange', 8],
    ['prop_farm_pineapple', 8],
    ['prop_farm_bokchoy', 8],
    ['prop_farm_strawberry', 8],
  ]) {
    if (scene.textures.exists(key)) {
      const tex = scene.textures.get(key);
      const names = tex?.getFrameNames?.() || [];
      const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
      registerCreatureIdle(scene, key, frameCount, fps);
    }
  }

  const spirits = [
    ['spirit_wisp', 'wisp'],
    ['spirit_leaf', 'leaf'],
  ];
  for (const [key, kind] of spirits) {
    if (!scene.textures.exists(key)) {
      addCanvasSheet(scene, key, createSpiritSheet(kind), CREATURE_FRAME_W, CREATURE_FRAME_H);
    }
    registerCreatureIdle(scene, key, 4);
  }

  for (const key of ['spirit_fire', 'spirit_blue', 'spirit_wind', 'spirit_water']) {
    if (scene.textures.exists(key)) {
      const tex = scene.textures.get(key);
      const names = tex?.getFrameNames?.() || [];
      const frameCount = names.length > 0 ? names.length : Math.max(1, (tex?.frameTotal ?? 2) - 1);
      registerCreatureIdle(scene, key, frameCount, 8);
    }
  }

  // Vertical hanging vine curtain halves
  if (!scene.textures.exists('vine_curtain_left')) {
    addCanvasImage(scene, 'vine_curtain_left', createVineCurtainHalf('left'));
  }
  if (!scene.textures.exists('vine_curtain_right')) {
    addCanvasImage(scene, 'vine_curtain_right', createVineCurtainHalf('right'));
  }
}

export { registerSheetAnimations };
