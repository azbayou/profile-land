import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeNearCharacterAnchor,
  computeResponsiveZoom,
  evaluateBuildingClick,
  formatDialogueLines,
  isPointerOverUI,
  sanitizePlayerName,
  worldToMinimap,
} from '../src/core/viewport.js';

test('evaluateBuildingClick allows exactly 20 tiles and rejects beyond 20 tiles', () => {
  const exact = evaluateBuildingClick(
    { tileX: 0, tileY: 0 },
    { label: 'Projects', entranceTile: { tileX: 12, tileY: 16 } },
  );
  assert.equal(exact.allowed, true);
  assert.equal(exact.distanceTiles, 20);

  const far = evaluateBuildingClick(
    { tileX: 0, tileY: 0 },
    { label: 'Projects', entranceTile: { tileX: 21, tileY: 0 } },
  );
  assert.equal(far.allowed, false);
  assert.match(far.message, /closer/i);
});

test('computeResponsiveZoom stays inside desktop and mobile ranges', () => {
  const desktop = computeResponsiveZoom(1440, 900);
  const mobilePortrait = computeResponsiveZoom(390, 844);
  const mobileLandscape = computeResponsiveZoom(844, 390);
  assert.ok(desktop >= 0.9 && desktop <= 1.05, `desktop=${desktop}`);
  assert.ok(mobilePortrait >= 0.55 && mobilePortrait <= 0.78, `mobilePortrait=${mobilePortrait}`);
  assert.ok(mobileLandscape >= 0.55 && mobileLandscape <= 0.78, `mobileLandscape=${mobileLandscape}`);
});

test('isPointerOverUI detects interactive overlay elements', () => {
  assert.equal(isPointerOverUI({ closest: () => ({}) }), true);
  assert.equal(isPointerOverUI({ closest: () => null }), false);
  assert.equal(isPointerOverUI(null), false);
});

test('sanitizePlayerName and formatDialogueLines handle trimming, length caps, and fallback', () => {
  assert.equal(sanitizePlayerName('   Bayu   Aziz   '), 'Bayu Aziz');
  assert.equal(sanitizePlayerName('   '), 'Adventurer');
  assert.equal(sanitizePlayerName('A'.repeat(40), 'Adventurer', 20).length, 20);
  assert.deepEqual(
    formatDialogueLines(['Hello, {playerName}!', 'Enjoy, {playerName}.'], '  Rina  '),
    ['Hello, Rina!', 'Enjoy, Rina.'],
  );
});

test('computeNearCharacterAnchor sits right of character, flips near right edge, and clamps vertically', () => {
  const rightSide = computeNearCharacterAnchor(400, 300, 190, 92, 1280, 720);
  assert.ok(rightSide.left > 400);
  assert.ok(rightSide.top >= 64 && rightSide.top <= 720 - 92 - 20);

  const flippedLeft = computeNearCharacterAnchor(1180, 300, 190, 92, 1280, 720);
  assert.ok(flippedLeft.left < 1180 - 190);

  const topClamped = computeNearCharacterAnchor(400, 10, 190, 92, 1280, 720);
  assert.equal(topClamped.top, 64);

  const bottomClamped = computeNearCharacterAnchor(400, 900, 190, 92, 1280, 720);
  assert.equal(bottomClamped.top, 720 - 92 - 20);
});

test('worldToMinimap scales accurately and clamps out-of-bounds coordinates', () => {
  assert.deepEqual(worldToMinimap(0, 0, 3480, 3480, 176), { x: 0, y: 0 });
  assert.deepEqual(worldToMinimap(1740, 1740, 3480, 3480, 200), { x: 100, y: 100 });
  assert.deepEqual(worldToMinimap(5000, -100, 3480, 3480, 176), { x: 176, y: 0 });
});
