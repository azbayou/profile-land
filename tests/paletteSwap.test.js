import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shiftOutfitPixels } from '../src/assets/PaletteSwapGenerator.js';
import { ASSET_MANIFEST } from '../src/config/assetManifest.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('shiftOutfitPixels preserves transparent pixels and dark-ink outlines while recoloring outfits', () => {
  // 3 pixels: transparent, dark ink (#2b2d42), saturated outfit green (#6aa87c)
  const input = new Uint8ClampedArray([
    100, 200, 100, 0,
    43, 45, 66, 255,
    106, 168, 124, 255,
  ]);
  const out = shiftOutfitPixels(input, { outfitHueShift: 120 });

  // Transparent untouched
  assert.equal(out[3], 0);
  assert.equal(out[0], 100);
  // Dark ink (#2b2d42) preserved
  assert.deepEqual([out[4], out[5], out[6], out[7]], [43, 45, 66, 255]);
  // Saturated green outfit shifted significantly
  assert.notDeepEqual([out[8], out[9], out[10]], [106, 168, 124]);

  // Exact palette swap test
  const swapped = shiftOutfitPixels(input, { paletteSwap: { '#6aa87c': '#e07a8a' } });
  assert.deepEqual([swapped[8], swapped[9], swapped[10]], [224, 122, 138]);
});

test('ASSET_MANIFEST covers all required keys and every configured .webp path exists on disk', () => {
  const required = [
    'tileset_village',
    'player_1',
    'player_2',
    'villager_base_1',
    'villager_base_2',
    'villager_base_3',
    'guard_1',
    'guard_2',
    'guard_3',
    'building_education',
    'building_experience',
    'building_projects',
    'building_contact',
    'exit_giant_tree',
    'monster_slime',
    'monster_shroom',
    'spirit_wisp',
    'spirit_leaf',
  ];
  for (const key of required) {
    assert.ok(key in ASSET_MANIFEST, `Missing ASSET_MANIFEST key: ${key}`);
  }

  for (const [key, entry] of Object.entries(ASSET_MANIFEST)) {
    if (!entry) continue;
    assert.match(entry.path, /\.webp$/i, `Expected .webp for ${key}, got ${entry.path}`);
    const absPath = path.join(ROOT, 'public', entry.path.replace(/^\.\//, ''));
    assert.ok(fs.existsSync(absPath), `Asset file missing on disk for ${key}: ${absPath}`);
  }
});

test('animal pens use 384x384 animated spritesheets', () => {
  for (const key of ['prop_pen_chicken', 'prop_pen_sheep', 'prop_pen_cow']) {
    const entry = ASSET_MANIFEST[key];
    assert.equal(entry?.type, 'spritesheet', `Expected spritesheet for ${key}`);
    assert.equal(entry?.frameWidth, 384);
    assert.equal(entry?.frameHeight, 384);
  }
});

test('both playable characters register 4-dir and select textures without legacy walk sheet', () => {
  for (const prefix of ['player_1', 'player_2']) {
    assert.equal(ASSET_MANIFEST[`${prefix}_select`]?.type, 'image', `Expected image for ${prefix}_select`);
    for (const suffix of ['', '_back', '_left', '_right']) {
      const key = `${prefix}${suffix}`;
      assert.equal(ASSET_MANIFEST[key]?.type, 'spritesheet', `Expected spritesheet for ${key}`);
      assert.equal(ASSET_MANIFEST[key]?.frameWidth, 296);
      assert.equal(ASSET_MANIFEST[key]?.frameHeight, 408);
    }
  }
  assert.equal('player_1_walk_front' in ASSET_MANIFEST, false);
  assert.equal('player_2_walk_front' in ASSET_MANIFEST, false);
});

test('all 5 farms use 288x288 animated spritesheets and map_tree_mask exists', () => {
  for (const key of [
    'prop_farm_rice',
    'prop_farm_orange',
    'prop_farm_pineapple',
    'prop_farm_bokchoy',
    'prop_farm_strawberry',
  ]) {
    const entry = ASSET_MANIFEST[key];
    assert.equal(entry?.type, 'spritesheet', `Expected spritesheet for ${key}`);
    assert.equal(entry?.frameWidth, 288);
    assert.equal(entry?.frameHeight, 288);
  }
  assert.equal(ASSET_MANIFEST.map_tree_mask?.type, 'image');
  assert.match(ASSET_MANIFEST.map_tree_mask?.path || '', /tree-breeze-mask\.webp$/);
});

test('villager_1 registers 204x384 animated left/right walk spritesheets', () => {
  for (const key of ['villager_1_walk_left', 'villager_1_walk_right']) {
    const entry = ASSET_MANIFEST[key];
    assert.equal(entry?.type, 'spritesheet', `Expected spritesheet for ${key}`);
    assert.equal(entry?.frameWidth, 204);
    assert.equal(entry?.frameHeight, 384);
  }
});

test('villager_3 registers 216x384 animated left/right walk spritesheets', () => {
  for (const key of ['villager_3_walk_left', 'villager_3_walk_right']) {
    const entry = ASSET_MANIFEST[key];
    assert.equal(entry?.type, 'spritesheet', `Expected spritesheet for ${key}`);
    assert.equal(entry?.frameWidth, 216);
    assert.equal(entry?.frameHeight, 384);
  }
});

test('npc_kite_kid registers 520x400 animated spritesheet', () => {
  const entry = ASSET_MANIFEST.npc_kite_kid;
  assert.equal(entry?.type, 'spritesheet');
  assert.equal(entry?.frameWidth, 520);
  assert.equal(entry?.frameHeight, 400);
});
