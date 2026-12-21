import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeResponsiveZoom,
  evaluateBuildingClick,
  formatDialogueLines,
  isPointerOverUI,
  sanitizePlayerName,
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
