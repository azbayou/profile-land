import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEAF_GUST_INTERVAL_MS,
  createLeafGustParticles,
  sampleLeafState,
} from '../src/core/LeafGustOverlay.js';
import {
  clampCameraZoom,
  clampFloatingJoystickOrigin,
  computeFrondCurtainLayout,
  computeMenuCardLayout,
  computeMinimapIconRect,
  computeNearCharacterAnchor,
  computeResponsiveZoom,
  computeTreeSwayConfig,
  computeZoomBounds,
  evaluateBuildingClick,
  findMinimapLandmarkAt,
  findNearbyBuilding,
  formatBuildingButtonLabel,
  formatBuildingSignpostLabel,
  formatDialogueLines,
  isDesktopViewport,
  isInteractKeyCode,
  isNearExitTree,
  isPointInJoystickZone,
  isPointerOverUI,
  isSwayingTreePropKey,
  sanitizePlayerName,
  shouldDefaultMinimapOpen,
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
  assert.equal(mobilePortrait, 0.82, `mobilePortrait=${mobilePortrait}`);
  assert.equal(mobileLandscape, 0.9, `mobileLandscape=${mobileLandscape}`);
});

test('adaptive menu layout, minimap default, and floating joystick zone helpers', () => {
  assert.equal(isDesktopViewport(1440, 900), true);
  assert.equal(isDesktopViewport(844, 390), false);
  assert.equal(isDesktopViewport(390, 844), false);

  assert.equal(shouldDefaultMinimapOpen(1440, 900), true);
  assert.equal(shouldDefaultMinimapOpen(844, 390), false);
  assert.equal(shouldDefaultMinimapOpen(390, 844), false);

  const titleLand = computeMenuCardLayout(844, 390, 1265, 763, 'title');
  const selectLand = computeMenuCardLayout(844, 390, 839, 791, 'select');
  assert.ok(titleLand.height >= 260, `titleLand.height=${titleLand.height}`);
  assert.ok(selectLand.height >= 320, `selectLand.height=${selectLand.height}`);

  const titlePort = computeMenuCardLayout(390, 844, 1265, 763, 'title');
  assert.ok(titlePort.width >= 340 && titlePort.isPortrait);

  assert.equal(isPointInJoystickZone(120, 310, 844, 390), true);
  assert.equal(isPointInJoystickZone(700, 310, 844, 390), false);
  assert.equal(isPointInJoystickZone(150, 700, 390, 844), true);
  assert.equal(isPointInJoystickZone(150, 200, 390, 844), false);

  assert.deepEqual(clampFloatingJoystickOrigin(10, 385, 844, 390, 56), { x: 56, y: 334 });
  assert.deepEqual(clampFloatingJoystickOrigin(200, 260, 844, 390, 56), { x: 200, y: 260 });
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

test('computeFrondCurtainLayout builds 12 outward-sweeping staggered fronds on desktop and mobile', () => {
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
  ]) {
    const cx = w / 2;
    const cy = h / 2;
    const layout = computeFrondCurtainLayout(w, h);
    assert.equal(layout.length, 12);

    const wave1 = layout.filter((f) => f.depth >= 100);
    const wave2 = layout.filter((f) => f.depth < 100);
    assert.ok(wave1.length >= 3 && wave2.length >= 6);

    const maxWave1Delay = Math.max(...wave1.map((f) => f.delayMs));
    const minWave2Delay = Math.min(...wave2.map((f) => f.delayMs));
    assert.ok(maxWave1Delay < minWave2Delay, `Wave 1 (${maxWave1Delay}) should start before Wave 2 (${minWave2Delay})`);

    for (const f of layout) {
      const dStart = Math.hypot(f.startX - cx, f.startY - cy);
      const dEnd = Math.hypot(f.endX - cx, f.endY - cy);
      assert.ok(dEnd > dStart, `${f.textureKey} must sweep outward from center`);
      assert.ok(f.endScale > f.startScale, `${f.textureKey} must zoom forward while opening`);
    }
  }
});

test('isInteractKeyCode accepts E, Enter, NumpadEnter, and Space only', () => {
  assert.equal(isInteractKeyCode('KeyE'), true);
  assert.equal(isInteractKeyCode('Enter'), true);
  assert.equal(isInteractKeyCode('NumpadEnter'), true);
  assert.equal(isInteractKeyCode('Space'), true);
  assert.equal(isInteractKeyCode('KeyW'), false);
  assert.equal(isInteractKeyCode('Escape'), false);
});

test('findMinimapLandmarkAt returns closest landmark within hit radius and null outside', () => {
  const landmarks = [
    { id: 'education', label: 'Academy · Education', kind: 'building', x: 30, y: 60 },
    { id: 'projects', label: 'Workshop · Projects', kind: 'building', x: 220, y: 50 },
  ];
  assert.equal(findMinimapLandmarkAt(36, 65, landmarks, 22)?.id, 'education');
  assert.equal(findMinimapLandmarkAt(218, 45, landmarks, 22)?.id, 'projects');
  assert.equal(findMinimapLandmarkAt(120, 180, landmarks, 22), null);
});

test('computeMinimapIconRect preserves aspect ratio and clamps edge landmarks safely', () => {
  // Left edge landmark (Academy-like tall icon)
  const left = computeMinimapIconRect(10, 60, 115, 160, 76, 352, 3);
  assert.equal(left.x, 3);
  assert.equal(left.h, 76);
  assert.ok(Math.abs(left.w - (115 / 160) * 76) < 0.001);
  assert.ok(left.cx > left.x && left.cy === 60);

  // Right + top edge landmark (Giant Tree-like tall icon)
  const topRight = computeMinimapIconRect(345, 8, 101, 160, 90, 352, 3);
  assert.equal(topRight.y, 3);
  assert.ok(Math.abs(topRight.x + topRight.w - 349) < 0.001);
  assert.equal(topRight.h, 90);
  assert.ok(Math.abs(topRight.w - (101 / 160) * 90) < 0.001);

  // Non-positive dimensions fall back to a centered square
  const fallback = computeMinimapIconRect(100, 100, 0, -5, 40, 352, 3);
  assert.deepEqual(fallback, { x: 80, y: 80, w: 40, h: 40, cx: 100, cy: 100 });
});

test('findMinimapLandmarkAt supports icon rect hitboxes while preserving distance fallback', () => {
  const landmarks = [
    {
      id: 'exit_tree',
      label: 'Giant Tree · Exit',
      kind: 'exit',
      x: 320,
      y: 48,
      rect: { x: 292, y: 3, w: 56, h: 90, cx: 320, cy: 48 },
    },
    { id: 'projects', label: 'Workshop · Projects', kind: 'building', x: 230, y: 40 },
  ];

  // Top edge of Giant Tree is >22px from center (320, 48), but inside rect
  assert.equal(findMinimapLandmarkAt(320, 10, landmarks, 22)?.id, 'exit_tree');
  // 4px rect padding still hits
  assert.equal(findMinimapLandmarkAt(289, 50, landmarks, 22)?.id, 'exit_tree');
  // Outside rect and outside hitRadius returns null
  assert.equal(findMinimapLandmarkAt(280, 10, landmarks, 22), null);
  // Landmark without rect still works via hitRadius
  assert.equal(findMinimapLandmarkAt(240, 40, landmarks, 22)?.id, 'projects');
});

test('computeTreeSwayConfig returns subtle bounded angles and staggered delays', () => {
  const t1 = computeTreeSwayConfig(180, 2900, false);
  const t2 = computeTreeSwayConfig(1240, 3150, false);
  const giant = computeTreeSwayConfig(2900, 700, true);

  for (const cfg of [t1, t2]) {
    assert.ok(cfg.angleDeg >= 1.0 && cfg.angleDeg <= 1.6, `angleDeg=${cfg.angleDeg}`);
    assert.ok(cfg.durationMs >= 2400 && cfg.durationMs <= 3400, `durationMs=${cfg.durationMs}`);
    assert.ok(cfg.delayMs >= 0 && cfg.delayMs <= 1500, `delayMs=${cfg.delayMs}`);
  }
  assert.notEqual(t1.delayMs, t2.delayMs);
  assert.ok(giant.angleDeg > 0 && giant.angleDeg < t1.angleDeg, 'giant tree should sway more subtly');
});

test('isSwayingTreePropKey matches only tree props and well pine overlay', () => {
  assert.equal(isSwayingTreePropKey('prop_tree_pine_3'), true);
  assert.equal(isSwayingTreePropKey('prop_tree_sakura'), true);
  assert.equal(isSwayingTreePropKey('prop_pine_well_overlay'), true);
  assert.equal(isSwayingTreePropKey('prop_rock_1'), false);
  assert.equal(isSwayingTreePropKey('prop_well'), false);
  assert.equal(isSwayingTreePropKey('prop_farm_rice'), false);
  assert.equal(isSwayingTreePropKey('building_education'), false);
});

test('formatBuildingSignpostLabel formats building IDs into medieval signpost titles', () => {
  assert.equal(formatBuildingSignpostLabel({ id: 'education', label: 'Education' }), 'Academy · Education');
  assert.equal(formatBuildingSignpostLabel({ id: 'experience', label: 'Experience' }), 'Townhall · Experience');
  assert.equal(formatBuildingSignpostLabel({ id: 'projects', label: 'Projects' }), 'Workshop · Projects');
  assert.equal(formatBuildingSignpostLabel({ id: 'contact', label: 'Contact' }), 'Watchtower · Contact');
  assert.equal(formatBuildingSignpostLabel({ id: 'custom', label: 'Guild' }), 'Guild');
  assert.equal(formatBuildingSignpostLabel(null), '');
});

test('formatBuildingButtonLabel maps building IDs to full names with clean fallback', () => {
  assert.equal(formatBuildingButtonLabel({ id: 'education', label: 'Education' }), 'Academy Education');
  assert.equal(formatBuildingButtonLabel({ id: 'experience', label: 'Experience' }), 'Townhall Experience');
  assert.equal(formatBuildingButtonLabel({ id: 'projects', label: 'Projects' }), 'Workshop Projects');
  assert.equal(formatBuildingButtonLabel({ id: 'contact', label: 'Contact' }), 'Watchtower Contact');
  assert.equal(formatBuildingButtonLabel({ id: 'custom', label: 'Guild Hall' }), 'Guild Hall');
  assert.equal(formatBuildingButtonLabel(null), 'Enter');
});

test('findNearbyBuilding matches near renderRect or entranceTile and returns null far away', () => {
  const buildings = [
    {
      id: 'experience',
      label: 'Experience',
      entranceTile: { tileX: 21, tileY: 16 },
      renderRect: { x: 2204, y: 1332, w: 548, h: 576 },
    },
    {
      id: 'education',
      label: 'Education',
      entranceTile: { tileX: 2, tileY: 8 },
      renderRect: { x: 24, y: 260, w: 408, h: 636 },
    },
  ];
  // Near Townhall entranceTile (2580, 1980)
  assert.equal(findNearbyBuilding(2580, 1980, buildings, 120)?.id, 'experience');
  // Near Townhall right side renderRect edge (2752 + 100 = 2852)
  assert.equal(findNearbyBuilding(2852, 1600, buildings, 120)?.id, 'experience');
  // Near Academy entranceTile (300, 1020)
  assert.equal(findNearbyBuilding(320, 1140, buildings, 120)?.id, 'education');
  // Player spawn in center village (1740, 1980) — far from both
  assert.equal(findNearbyBuilding(1740, 1980, buildings, 120), null);
});

test('isNearExitTree detects player proximity around trigger tiles', () => {
  const exitTree = {
    triggerTiles: [
      { tileX: 25, tileY: 8 },
      { tileX: 26, tileY: 8 },
      { tileX: 27, tileY: 8 },
    ],
  };
  assert.equal(isNearExitTree(3060, 1020, exitTree, 120), true);
  assert.equal(isNearExitTree(3300, 1140, exitTree, 120), true);
  assert.equal(isNearExitTree(1740, 1980, exitTree, 120), false);
});

test('computeZoomBounds and clampCameraZoom keep zoom inside safe world/viewport bounds', () => {
  const desktop = computeZoomBounds(1280, 720, 3480, 3480);
  assert.ok(desktop.minZoom >= 0.55 && desktop.minZoom < 1.0);
  assert.equal(desktop.maxZoom, 1.65);

  const wide = computeZoomBounds(2400, 900, 3480, 3480);
  assert.ok(wide.minZoom >= 2400 / 3480 - 0.01);

  assert.equal(clampCameraZoom(0.1, 1280, 720, 3480, 3480), desktop.minZoom);
  assert.equal(clampCameraZoom(3.5, 1280, 720, 3480, 3480), desktop.maxZoom);
  assert.equal(clampCameraZoom(1.15, 1280, 720, 3480, 3480), 1.15);
});

test('LeafGustOverlay helpers generate small green/pink leaves every 60s with clean fade lifecycle', () => {
  assert.equal(LEAF_GUST_INTERVAL_MS, 60000);
  const leaves = createLeafGustParticles(1280, 720, 22, () => 0.4);
  assert.equal(leaves.length, 22);
  const greenCount = leaves.filter((l) => l.kind === 0 || l.kind === 1).length;
  const pinkCount = leaves.filter((l) => l.kind === 2 || l.kind === 3).length;
  assert.equal(greenCount, 12);
  assert.equal(pinkCount, 10);
  for (const lf of leaves) {
    assert.ok(lf.size >= 11 && lf.size <= 18, `size=${lf.size}`);
  }

  const lf = leaves[0];
  assert.equal(sampleLeafState(lf, lf.delay - 0.1), null);
  const start = sampleLeafState(lf, lf.delay + 0.02);
  const mid = sampleLeafState(lf, lf.delay + lf.dur * 0.5);
  const end = sampleLeafState(lf, lf.delay + lf.dur * 0.96);
  assert.ok(start && mid && end);
  assert.ok(start.alpha < mid.alpha);
  assert.ok(end.alpha < mid.alpha);
  assert.ok(mid.x > start.x && mid.y > start.y);
  assert.equal(sampleLeafState(lf, lf.delay + lf.dur + 0.1), null);
});
