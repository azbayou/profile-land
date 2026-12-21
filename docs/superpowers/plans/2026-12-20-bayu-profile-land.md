# Bayu's profile land: A Dungeon Adventure Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the standalone Phaser 3 2D portfolio game *"Bayu's profile land: A Dungeon Adventure"* in `/home/bay/Documents/bayu-profile-land`, deployable to `https://bay.is-a.dev/adventure/` and live-synced with `https://bay.is-a.dev/`.

**Architecture:** Modular Vite + Phaser 3 (`Phaser.Scale.RESIZE`) scene architecture (`BootScene`, `TitleScene`, `CharacterSelectScene`, `VineCurtainScene`, `VillageScene`, `HudScene`) driven by a single `29 × 29` (`120 × 120 px`) blueprint. Missing `.webp` assets fall back to *Garden Story*-style procedural Canvas textures (including 3 palette-swapped + accessorized villager variants), every entity casts a consistent top-left→bottom-right silhouette shadow, portfolio modals render as HTML/CSS RPG overlays backed by `bay.is-a.dev`'s Google Apps Script API, and audio routes per slot between external files and a built-in Web Audio API synthesizer.

**Tech Stack:** Phaser 3 (`^3.88.0`), Vite 6 (`^6.0.0`), Vanilla ES Modules, HTML5 Canvas & Web Audio API, Node.js built-in test runner (`node --test`).

**Spec:** `docs/superpowers/specs/2026-12-20-bayu-profile-land-design.md`

## Global Constraints

- Standalone repository at `/home/bay/Documents/bayu-profile-land` (do not modify existing 3D `iso-bio-world` files).
- Target deployment URL: `https://bay.is-a.dev/adventure/` (Vite `base: './'` for subpath portability; same origin shares `localStorage` key `'portfolioData'`).
- Map: single map, exactly `3480 × 3480 px`, tile size `120 × 120 px`, grid `29 × 29` tiles; 45° top-down view with dynamic Y-depth sorting (`depth = footY`).
- Language: 100% English across title screen, character select, HUD, prompts, toasts, modals, and NPC dialogues.
- Art style: *Garden Story*-inspired dark-ink outlines (`#2b2d42` / `#33303d`) and pastel nature palette (`#88d498`, `#a8e6cf`, `#6aa87c`, `#fff8e7`, `#e8dfc8`, `#c7bfb2`, `#b57c58`, `#d4a373`, `#c97b63`, `#8be0db`, `#a0c4e8`, `#7a5195`, `#e07a8a`).
- Shadows: single global light source from top-left casting bottom-right shape-following silhouette shadows (`#2b2438`, `alpha: 0.26`) on every map asset.
- Visual assets: all user-supplied assets are `.webp`; 2 playable characters (4-dir `right`/`left`/`front`/`back` + `climb`); 6 roaming villagers (3 user 4-dir `.webp` + 3 runtime Canvas outfit palette-swap + accessory variants, no `climb`); 6 stationary dungeon guards (3 unique front-facing static `.webp` duplicated ×2 with procedural idle breathing/bobbing); stationary idle-animated forest monsters (bottom forest region only) & spirit elements (non-combat).
- Blueprint contract: `layers` are 2D `[row][col]` arrays with `0`-based tile IDs (`0 = empty`), `(tileX, tileY)` anchors top-left of `footprint`, and `autoStampFootprints` defaults to `true` while keeping `entranceTile` and `exitTree.triggerTiles` walkable.
- Building interactions: click/tap distance `<= 20 tiles` (`<= 2400 px`) runs A* auto-walk to `entranceTile` with a floating `Cancel` button (manual movement also cancels); `> 20 tiles` shows a "walk closer" toast. Manual walk-up to `entranceTile` shows contextual `Enter` button (or `E`/`Space` on PC).
- Exits to `https://bay.is-a.dev/`: persistent top-right HUD Close button (with confirmation dialog) + Giant Tree front trigger `Exit` button → climb-up animation → redirect.
- Portfolio API: `https://script.google.com/macros/s/AKfycbwpvbyP-ulhiKLkaMGSuiRanSgVYpOr--7op_kfaM-B3vElJVftYEbqO3CuLt_VSMVYWQ/exec`, `localStorage` key `'portfolioData'`, `8000 ms` timeout, static fallback `src/config/fallbackPortfolio.js`; social links GitHub `https://github.com/azbayou` and LinkedIn `https://www.linkedin.com/in/azbayou/`.
- Audio: declarative `AUDIO_CONFIG` accepting `.ogg`/`.mp3`/`.wav` per slot (`bgm`, `footstep`, `buildingClick`, `typewriter`) with automatic per-slot Web Audio procedural synth fallback; audio context unlocks strictly on the `Start` button gesture.

## Review Focus

1. **Corrupted `localStorage` JSON or offline/timed-out Google Apps Script API** → `PortfolioDataService` catches parse/network/abort errors and hydrates cleanly from `fallbackPortfolio.js` with zero unhandled rejections *(test pinned in Task 2)*.
2. **Building click beyond 20 tiles (`> 2400 px`) or user blueprint accidentally blocking an `entranceTile` / `exitTree.triggerTiles`** → `buildWalkableGrid` forces entrance and trigger tiles walkable, and `evaluateBuildingClick` rejects clicks `> 20` tiles with a friendly English prompt instead of starting A* *(tests pinned in Tasks 1 & 7)*.
3. **Partial audio swap or broken/404 audio URL in `AUDIO_CONFIG`** → `AudioManager` falls back to procedural Web Audio for that failing slot only, keeps working external slots active, and respects mute state globally *(test pinned in Task 3)*.
4. **HUD/modal pointer bleed-through or extreme mobile portrait/landscape resizes** → `isPointerOverUI` blocks world clicks on interactive overlays, and `computeResponsiveZoom` clamps zoom cleanly across phone and desktop viewports *(tests pinned in Task 7)*.
5. **Live Google Sheets JSON quirks (`edication` typo, missing `image_url`/optional fields, HTML special characters like `<script>` in descriptions)** → `normalizePortfolioData` handles typo aliases and missing fields, and `renderPortfolioSectionHtml` escapes all user strings so no raw HTML executes or `"undefined"` appears *(tests pinned in Tasks 2 & 8)*.

---

## File Structure

```text
/home/bay/Documents/bayu-profile-land/
├── package.json
├── vite.config.js
├── index.html
├── .gitignore
├── README.md
├── public/
│   ├── assets/.gitkeep          # Drop-in user .webp assets
│   └── audio/.gitkeep           # Drop-in optional .ogg / .mp3 / .wav audio
├── src/
│   ├── main.js                  # Phaser bootstrap + overlay wiring
│   ├── style.css                # Garden Story RPG overlay, joystick & modal styles
│   ├── config/
│   │   ├── mapBlueprint.json    # 29x29 @ 120px playable default blueprint
│   │   ├── assetManifest.js     # Optional .webp paths per spriteKey/tilesetKey
│   │   ├── audioConfig.js       # Per-slot swappable audio config
│   │   ├── lightConfig.js       # Single-direction global shadow config
│   │   ├── npcDialogues.js      # English multi-page NPC dialogue scripts
│   │   └── fallbackPortfolio.js # Offline sanitized schema snapshot
│   ├── core/
│   │   ├── BlueprintLoader.js   # Validate blueprint, build walkable grid, distances
│   │   ├── GridPathfinder.js    # A* pathfinding on 29x29 grid
│   │   ├── PortfolioDataService.js # Fetch, cache ('portfolioData'), normalize
│   │   ├── AudioManager.js      # Dual-backend per-slot Phaser Sound / Web Audio router
│   │   ├── ProceduralSynth.js   # Calm nature BGM + footstep/click/typewriter synth
│   │   ├── ShadowSystem.js      # Shape-following silhouette shadow factory & sync
│   │   └── viewport.js          # computeResponsiveZoom & interaction helpers
│   ├── assets/
│   │   ├── PaletteSwapGenerator.js # Canvas outfit recolor + accessory overlay
│   │   └── ProceduralArtFactory.js # Garden Story fallback textures & vine curtain
│   ├── entities/
│   │   ├── PlayerController.js  # Movement, auto-walk, climb-out, shadow sync
│   │   ├── VillagerController.js # IDLE <-> WALK patrol FSM (no climb)
│   │   ├── GuardController.js   # Stationary procedural idle breathing/bobbing
│   │   └── AmbientCreatureController.js # Stationary idle monsters & spirits
│   ├── scenes/
│   │   ├── BootScene.js         # Load blueprint/.webp, generate fallbacks & variants
│   │   ├── TitleScene.js        # Title emblem, Start (unlock audio), classic link
│   │   ├── CharacterSelectScene.js # 2 cosmetic characters + Enter Village
│   │   ├── VineCurtainScene.js  # Vertical hanging vine split (center -> L/R)
│   │   ├── VillageScene.js      # World rendering, camera follow, NPCs, buildings, tree
│   │   └── HudScene.js          # Close, Mute, Cancel, Talk/Enter/Exit, Virtual Joystick
│   └── ui/
│       ├── escapeHtml.js        # Safe HTML escaping helper
│       ├── DialogueBox.js       # Typewriter dialogue box + SFX hook
│       ├── PortfolioModal.js    # Contact, Experience, Education, Projects HTML cards
│       └── ExitConfirmModal.js  # Lightweight close confirmation -> bay.is-a.dev
└── tests/
    ├── blueprint.test.js
    ├── pathfinder.test.js
    ├── portfolioData.test.js
    ├── audioManager.test.js
    ├── paletteSwap.test.js
    ├── shadowAndEntities.test.js
    ├── villageLogic.test.js
    └── portfolioModal.test.js
```

---

### Task 1: Project Scaffold, Blueprint Contract, `BlueprintLoader`, and `GridPathfinder`

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/package.json`
- Create: `/home/bay/Documents/bayu-profile-land/vite.config.js`
- Create: `/home/bay/Documents/bayu-profile-land/.gitignore`
- Create: `/home/bay/Documents/bayu-profile-land/index.html`
- Create: `/home/bay/Documents/bayu-profile-land/public/assets/.gitkeep`
- Create: `/home/bay/Documents/bayu-profile-land/public/audio/.gitkeep`
- Create: `/home/bay/Documents/bayu-profile-land/src/config/mapBlueprint.json`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/BlueprintLoader.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/GridPathfinder.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/blueprint.test.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/pathfinder.test.js`

**Interfaces:**
- Consumes: `mapBlueprint.json`
- Produces:
  - `validateBlueprint(blueprint) -> { valid: boolean, errors: string[] }`
  - `buildWalkableGrid(blueprint) -> number[][]` (`29 × 29`, `0 = walkable`, `1 = blocked`)
  - `tileToWorldCenter(tileX, tileY, tileSize = 120) -> { x: number, y: number }`
  - `worldToTile(x, y, tileSize = 120) -> { tileX: number, tileY: number }`
  - `tileDistance(a, b) -> number` (Euclidean distance in tiles)
  - `findPath(grid, start, goal) -> Array<{ tileX: number, tileY: number }>` (4-way A*, excludes start tile, returns `[]` if unreachable)

- [ ] **Step 1: Initialize standalone repo scaffold and dependencies**
  Create `/home/bay/Documents/bayu-profile-land` with `git init`, `package.json` (`"type": "module"`, scripts `dev`, `build`, `preview`, `test: "node --test tests/*.test.js"`, deps `phaser: ^3.88.0`, devDeps `vite: ^6.0.0`), `vite.config.js` (`base: './'`), `.gitignore` (`node_modules/`, `dist/`, `.DS_Store`), minimal `index.html` (`<html lang="en">`, mount points `#game-container` and `#ui-overlay`), and `.gitkeep` placeholders. Run `npm install`.

- [ ] **Step 2: Create default playable `src/config/mapBlueprint.json`**
  Populate a complete `29 × 29` (`120 × 120 px`, `3480 × 3480 px`) village layout matching the spec:
  - `layers.ground` (2D `29 × 29` array, `0`-based tile IDs) and `layers.decor`.
  - `collisionGrid` (`29 × 29`), `autoStampFootprints: true`.
  - `playerSpawn` near village plaza center.
  - 4 `buildings`: `contact`, `experience`, `education`, `projects` with top-left `(tileX, tileY)`, `footprint`, and walkable `entranceTile`.
  - `exitTree` in upper/north edge with `triggerTiles` directly in front of the trunk and `climbDistancePx`.
  - 12 `npcs`: 6 `'villager'` (3 base sprite keys + 3 entries with `variantConfig: { baseSpriteKey, outfitHueShift, paletteSwap, accessory }` and `patrolBounds`) + 6 `'guard'` (3 unique sprite keys duplicated ×2, `patrolBounds: null`).
  - `ambientCreatures`: `'monster'` entries strictly in the bottom forest region (`tileY >= 22`) and `'spirit'` entries at dungeon/nature landmarks.
  - `props`: trees, rocks, lamps, bushes, bridges, fences with `solid` boolean.

- [ ] **Step 3: Write failing tests in `tests/blueprint.test.js` and `tests/pathfinder.test.js`**
  ```js
  // tests/blueprint.test.js
  assert.equal(validateBlueprint(blueprint).valid, true);
  assert.equal(blueprint.meta.widthTiles, 29);
  assert.equal(blueprint.meta.worldWidth, 3480);
  assert.equal(blueprint.npcs.filter(n => n.role === 'villager').length, 6);
  assert.equal(blueprint.npcs.filter(n => n.role === 'guard').length, 6);
  assert.ok(blueprint.ambientCreatures.filter(c => c.type === 'monster').every(m => m.tileY >= 22));
  // Auto-heal blocked entranceTile and triggerTiles (Review Focus #2)
  const mutated = structuredClone(blueprint);
  const ent = mutated.buildings[0].entranceTile;
  mutated.collisionGrid[ent.tileY][ent.tileX] = 1;
  const trig = mutated.exitTree.triggerTiles[0];
  mutated.collisionGrid[trig.tileY][trig.tileX] = 1;
  const grid = buildWalkableGrid(mutated);
  assert.equal(grid[ent.tileY][ent.tileX], 0);
  assert.equal(grid[trig.tileY][trig.tileX], 0);
  // Tile conversion & distance
  assert.deepEqual(tileToWorldCenter(0, 0), { x: 60, y: 60 });
  assert.equal(tileDistance({ tileX: 0, tileY: 0 }, { tileX: 3, tileY: 4 }), 5);

  // tests/pathfinder.test.js
  // Routes around a vertical wall; returns [] if completely walled off; returns [] if start === goal
  ```

- [ ] **Step 4: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && npm test`
  Expected: FAIL (`Cannot find module .../BlueprintLoader.js` / `GridPathfinder.js`).

- [ ] **Step 5: Implement `src/core/BlueprintLoader.js` and `src/core/GridPathfinder.js`**
  - `validateBlueprint` checks `meta`, `layers` dimensions, `collisionGrid`, 4 required building IDs (`contact`, `experience`, `education`, `projects`), `exitTree`, 12 NPCs (6 villager + 6 guard), and that all `'monster'` entries sit in the bottom forest band.
  - `buildWalkableGrid` clones `collisionGrid`, stamps `buildings[].footprint`, `exitTree.footprint`, and `props[].solid` when `autoStampFootprints !== false`, then forces all `entranceTile` and `exitTree.triggerTiles` to `0`.
  - `findPath` implements 4-way A* with Manhattan heuristic over the walkable grid.

- [ ] **Step 6: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && npm test`
  Expected: PASS (all blueprint & pathfinder tests).
  Commit: `git add . && git commit -m "feat: scaffold standalone Phaser project with blueprint loader and A* pathfinder"`

---

### Task 2: `PortfolioDataService` & `fallbackPortfolio.js`

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/config/fallbackPortfolio.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/PortfolioDataService.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/portfolioData.test.js`

**Interfaces:**
- Consumes: Google Apps Script endpoint (`https://script.google.com/macros/s/AKfycbwpvbyP-ulhiKLkaMGSuiRanSgVYpOr--7op_kfaM-B3vElJVftYEbqO3CuLt_VSMVYWQ/exec`), `storage` (`localStorage`-compatible `{ getItem, setItem }`), `fetchImpl`
- Produces:
  - `PORTFOLIO_API_URL`
  - `PORTFOLIO_CACHE_KEY = 'portfolioData'`
  - `SOCIAL_LINKS = { github: 'https://github.com/azbayou', linkedin: 'https://www.linkedin.com/in/azbayou/' }`
  - `normalizePortfolioData(raw) -> { profile, projects, experiences, education, skills, features, cv }`
  - `loadPortfolioData({ storage, fetchImpl, timeoutMs = 8000, onFreshData }) -> Promise<NormalizedPortfolio>`

- [ ] **Step 1: Write failing tests in `tests/portfolioData.test.js`**
  - Normalizes `edication` and `educations` typo aliases into `education[]` (Review Focus #5).
  - Sorts `experiences` and `education` by numeric `order_index` ascending and fills safe defaults (`''` / `[]`) for missing fields.
  - Handles corrupted JSON in `storage.getItem('portfolioData')` without throwing and falls back to `FALLBACK_PORTFOLIO` (Review Focus #1).
  - Handles `fetchImpl` abort/timeout (`8000 ms`) or HTTP `500` gracefully without unhandled rejections and preserves cached/fallback data (Review Focus #1).
  - Returns cached data immediately while invoking `onFreshData(normalized)` and updating `storage.setItem('portfolioData', ...)` when background fetch succeeds.

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/portfolioData.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `src/config/fallbackPortfolio.js` and `src/core/PortfolioDataService.js`**
  - `fallbackPortfolio.js` exports a sanitized snapshot matching the verified live schema (`profile`, `projects`, `experiences`, `education`, `skills`, `features`, `cv`) with Bayu's real public headline/social links and empty/safe strings where private contact data comes from live API (no fabricated dummy info).
  - `normalizePortfolioData` safely coerces arrays, maps `raw.education ?? raw.educations ?? raw.edication ?? []`, maps CV `"link cv"` cleanly onto `url`, and sorts ordered timelines.
  - `loadPortfolioData` reads `'portfolioData'`, falls back to `FALLBACK_PORTFOLIO`, and fires an `AbortController`-guarded background `fetch` with `timeoutMs`.

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/portfolioData.test.js`
  Expected: PASS.
  Commit: `git add src/config/fallbackPortfolio.js src/core/PortfolioDataService.js tests/portfolioData.test.js && git commit -m "feat: add bay.is-a.dev portfolio data service with cache and fallback"`

---

### Task 3: Swappable Audio System (`audioConfig.js`, `ProceduralSynth`, `AudioManager`)

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/config/audioConfig.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/ProceduralSynth.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/AudioManager.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/audioManager.test.js`

**Interfaces:**
- Consumes: `AUDIO_CONFIG` (`masterVolume`, `bgm`, `footstep`, `buildingClick`, `typewriter`)
- Produces:
  - `AUDIO_CONFIG` (exact contract from spec §5.9, empty `sources: []` by default)
  - `ProceduralSynth`: `unlock()`, `startBgm(volume)`, `stopBgm()`, `playFootstep(volume)`, `playBuildingClick(volume)`, `playTypewriter(volume)`, `setMuted(muted)`
  - `AudioManager`:
    - `constructor({ config = AUDIO_CONFIG, synth = new ProceduralSynth(), phaserSound = null })`
    - `unlock()`
    - `markExternalReady(slot, ok)` (`slot` in `'bgm' | 'footstep' | 'buildingClick' | 'typewriter'`)
    - `startBgm()` / `stopBgm()`
    - `playSfx(slot)`
    - `setMuted(muted)` / `toggleMute() -> boolean` / `isMuted() -> boolean`
    - `getBackend(slot) -> 'external' | 'synth'`

- [ ] **Step 1: Write failing tests in `tests/audioManager.test.js`**
  - With default empty `sources: []`, every slot reports `getBackend(slot) === 'synth'` and `playSfx('footstep')` invokes `synth.playFootstep`.
  - With partial swap (`bgm.sources = ['./audio/bgm.ogg', './audio/bgm.mp3']` marked ready via `markExternalReady('bgm', true)`, SFX still empty), `bgm` uses `'external'` via `phaserSound` while `footstep`, `buildingClick`, and `typewriter` stay on `'synth'` (Review Focus #3).
  - If an external slot fails to load (`markExternalReady('bgm', false)`), it automatically falls back to `'synth'` without affecting other working slots (Review Focus #3).
  - `setMuted(true)` silences both external playback and synth output and persists mute state across `toggleMute()`.

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/audioManager.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `audioConfig.js`, `ProceduralSynth.js`, and `AudioManager.js`**
  - `ProceduralSynth` generates a calm, cheerful pentatonic kalimba/marimba melody over a soft breeze pad for BGM, a soft muted thud/rustle for footsteps, a warm wooden chime for building clicks, and a gentle muted blip for typewriter dialogue.
  - `AudioManager` routes each slot independently between `phaserSound` and `synth`, scaling by `masterVolume * slot.volume`.

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/audioManager.test.js`
  Expected: PASS.
  Commit: `git add src/config/audioConfig.js src/core/ProceduralSynth.js src/core/AudioManager.js tests/audioManager.test.js && git commit -m "feat: add per-slot swappable audio manager with Web Audio nature synth"`

---

### Task 4: Hybrid `.webp` Asset Manifest, Villager `PaletteSwapGenerator`, `ProceduralArtFactory`, and `BootScene`

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/config/assetManifest.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/assets/PaletteSwapGenerator.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/assets/ProceduralArtFactory.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/BootScene.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/paletteSwap.test.js`

**Interfaces:**
- Consumes: `mapBlueprint.json`, `AUDIO_CONFIG`, `AudioManager`, `PortfolioDataService`
- Produces:
  - `ASSET_MANIFEST` (maps every `spriteKey` and `tilesetKey` to `null` or `{ type: 'image' | 'spritesheet', path: './assets/...webp', frameWidth, frameHeight }`)
  - `rgbToHsl(r, g, b)` / `hslToRgb(h, s, l)` / `shiftOutfitPixels(rgbaData, { outfitHueShift, paletteSwap }) -> Uint8ClampedArray` (skips transparent pixels, dark-ink outline pixels with low luminance, and skin-like tones)
  - `generateVillagerVariantCanvas(sourceImage, variantConfig, frameSize) -> HTMLCanvasElement` (runs `shiftOutfitPixels` + draws matching dark-ink accessory overlay: `'hat' | 'scarf' | 'ribbon' | 'bag'`)
  - `ensureProceduralAssets(scene, blueprint, manifest)` (bakes *Garden Story*-style tileset, 4 buildings, Giant Tree, 2 playable 4-dir + `climb` sheets, 3 base 4-dir villager sheets, 3 static front-facing guards, forest monsters, spirit elements, props, and vertical vine curtain halves for any missing/failed key)
  - `BootScene` (loads blueprint, `.webp` assets, external audio sources, registers failures onto `AudioManager.markExternalReady`, generates missing textures and 3 villager variants, starts background portfolio prefetch, then launches `TitleScene`)

- [ ] **Step 1: Write failing tests in `tests/paletteSwap.test.js`**
  - `shiftOutfitPixels` leaves alpha `0` pixels untouched, preserves dark-ink outlines (`#2b2d42`), and shifts saturated outfit colors according to `outfitHueShift` or exact `paletteSwap` mapping.
  - `ASSET_MANIFEST` includes entries for the tileset, 2 player characters, 3 base villagers, 3 unique guards, 4 buildings, Giant Tree, monsters, spirits, and props, all using `.webp` when paths are configured.

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/paletteSwap.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `assetManifest.js`, `PaletteSwapGenerator.js`, `ProceduralArtFactory.js`, and `BootScene.js`**
  - Keep all procedural art cohesive with the *Garden Story* palette (`#2b2d42` rounded outlines, `#88d498`/`#a8e6cf` foliage, `#fff8e7` cream cottages, `#b57c58`/`#c97b63` warm wood/terracotta, `#8be0db` spirits, `#7a5195` berries/monsters).
  - Register animations cleanly for 4-dir (`right`, `left`, `front`, `back`) + `climb` (players only) and idle loops for ambient monsters & spirits.

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/paletteSwap.test.js`
  Expected: PASS.
  Commit: `git add src/config/assetManifest.js src/assets/PaletteSwapGenerator.js src/assets/ProceduralArtFactory.js src/scenes/BootScene.js tests/paletteSwap.test.js && git commit -m "feat: add hybrid webp asset pipeline, villager palette swap, and BootScene"`

---

### Task 5: Single-Direction `ShadowSystem` & Entity Controllers

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/config/lightConfig.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/ShadowSystem.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/entities/PlayerController.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/entities/VillagerController.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/entities/GuardController.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/entities/AmbientCreatureController.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/shadowAndEntities.test.js`

**Interfaces:**
- Consumes: `LIGHT_CONFIG`, `findPath` / `worldToTile` / `tileToWorldCenter`, `AudioManager`
- Produces:
  - `LIGHT_CONFIG = { tint: 0x2b2438, alpha: 0.26, skewX: -0.45, scaleY: 0.42, offsetX: 10, offsetY: 4 }` (top-left light → bottom-right shadow)
  - `computeShadowTransform(spriteState, config = LIGHT_CONFIG, climbProgress = 0) -> { x, y, skewX, scaleY, alpha, textureKey, frameName }`
  - `ShadowSystem`: `attachShadow(sprite, layerDepth)`, `syncShadow(sprite, climbProgress = 0)`
  - `PlayerController`: `setAutoWalkPath(waypoints, onArrive)`, `cancelAutoWalk()`, `isAutoWalking()`, `startClimbExit(targetY, onComplete)`, `update(dt, inputVector, isPaused)`
  - `VillagerController`: `stepState(dt, rng)` (`IDLE` ↔ `WALK` within `patrolBounds`, never climbs), `faceToward(targetX, targetY)`, `setTalking(talking)`
  - `GuardController`: stationary procedural idle breathing/bobbing (`scaleY` / `y` wave synced with shadow) + `faceToward` hook
  - `AmbientCreatureController`: stationary idle animation + shadow frame sync

- [ ] **Step 1: Write failing tests in `tests/shadowAndEntities.test.js`**
  - `computeShadowTransform` keeps consistent positive `offsetX`/`offsetY` (bottom-right) and mirrors `textureKey`/`frameName`; as `climbProgress` moves from `0` to `1`, shadow `alpha` decreases cleanly to convey height.
  - `VillagerController` transitions between `IDLE` and `WALK`, clamps target tiles strictly inside `patrolBounds`, and freezes when `setTalking(true)`.
  - `PlayerController` cancels active auto-walk immediately when manual input magnitude `> 0` or `cancelAutoWalk()` is called.

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/shadowAndEntities.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `lightConfig.js`, `ShadowSystem.js`, and the 4 entity controllers**
  - All entities use ground-baseline origin `(0.5, 1)` and dynamic `depth = sprite.y`. Shadows sit on a dedicated layer above ground tiles and below Y-sorted entities.
  - `PlayerController` triggers `audioManager.playSfx('footstep')` at a steady walking cadence while moving.

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/shadowAndEntities.test.js`
  Expected: PASS.
  Commit: `git add src/config/lightConfig.js src/core/ShadowSystem.js src/entities/*.js tests/shadowAndEntities.test.js && git commit -m "feat: add consistent silhouette shadow system and entity controllers"`

---

### Task 6: Entry Flow Scenes (`TitleScene`, `CharacterSelectScene`, `VineCurtainScene`)

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/TitleScene.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/CharacterSelectScene.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/VineCurtainScene.js`

**Interfaces:**
- Consumes: `AudioManager`, procedural/custom character preview textures, vine curtain textures
- Produces:
  - `TitleScene`: renders *"Bayu's profile land: A Dungeon Adventure"*, prominent **`Start`** button (calls `audioManager.unlock()` and starts `CharacterSelectScene`), and subtle `"Classic Portfolio (bay.is-a.dev)"` link.
  - `CharacterSelectScene`: renders 2 playable characters side-by-side (cosmetic only) with animated idle previews, selection frame, and **`Enter Village`** button launching `VineCurtainScene` + `VillageScene` + `HudScene` with `{ selectedCharacterKey }`.
  - `VineCurtainScene`: full-viewport vertical hanging vine halves meeting at `x = width / 2`. Listens for `'village:ready'` event from `VillageScene`, then tweens left half to `-halfWidth` and right half to `width + halfWidth` with gentle organic easing, calls `audioManager.startBgm()`, and stops itself once open.

- [ ] **Step 1: Implement `TitleScene.js`, `CharacterSelectScene.js`, and `VineCurtainScene.js`**
  Use *Garden Story* pastel colors, rounded ink-bordered buttons, responsive layout repositioning on Phaser `scale.on('resize')`, and clean teardown of resize listeners on `SHUTDOWN`.

- [ ] **Step 2: Smoke-check syntax and imports**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --check src/scenes/TitleScene.js && node --check src/scenes/CharacterSelectScene.js && node --check src/scenes/VineCurtainScene.js`
  Expected: Exit code `0`.

- [ ] **Step 3: Commit**
  Commit: `git add src/scenes/TitleScene.js src/scenes/CharacterSelectScene.js src/scenes/VineCurtainScene.js && git commit -m "feat: add Title, CharacterSelect, and VineCurtain entry scenes"`

---

### Task 7: `npcDialogues.js`, `VillageScene`, `HudScene`, and Viewport/Interaction Logic

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/config/npcDialogues.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/core/viewport.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/VillageScene.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/scenes/HudScene.js`
- Test: `/home/bay/Documents/bayu-profile-land/tests/villageLogic.test.js`

**Interfaces:**
- Consumes: `mapBlueprint.json`, `buildWalkableGrid`, `findPath`, `tileDistance`, `ShadowSystem`, entity controllers, `AudioManager`, UI overlay hooks passed via Phaser registry (`openPortfolioModal`, `openDialogue`, `openExitConfirm`, `showToast`)
- Produces:
  - `NPC_DIALOGUES` (English multi-page scripts for all 12 NPCs covering welcome, directions to `Contact`/`Experience`/`Education`/`Projects`, and both exit hints: Giant Tree + top-right Close button)
  - `computeResponsiveZoom(viewportWidth, viewportHeight) -> number` (`~0.9–1.0` on desktop `>= 1024px`, clamped `0.55–0.78` on mobile portrait/landscape)
  - `evaluateBuildingClick(playerTile, building, maxTiles = 20) -> { allowed: boolean, distanceTiles: number, message: string | null }`
  - `isPointerOverUI(target) -> boolean` (checks whether event originated inside `#ui-overlay` interactive elements)
  - `VillageScene`: builds `29 × 29` terrain & decor layers, silhouette shadow layer, Y-sorted 4 buildings, Giant Tree, props, 12 NPCs, ambient forest monsters (bottom) & spirits, player; clamps follow camera to `(0, 0, 3480, 3480)` with `startFollow(player, true, 0.12, 0.12)`; handles WASD/Arrows + Virtual Joystick + `E`/`Space` shortcuts; emits `'village:ready'` once built.
  - `HudScene`: persistent top-right Close button (`✕`), Mute/Unmute toggle, floating `Cancel` pill during auto-walk, contextual `Talk` (near NPC), `Enter` (manual walk-up on building `entranceTile`), and `Exit` (on `exitTree.triggerTiles`), plus bottom-left Virtual Joystick shown on touch/coarse-pointer devices.

- [ ] **Step 1: Write failing tests in `tests/villageLogic.test.js`**
  ```js
  assert.equal(evaluateBuildingClick({ tileX: 0, tileY: 0 }, { label: 'Projects', entranceTile: { tileX: 12, tileY: 16 } }).allowed, true); // 20 tiles exact
  const far = evaluateBuildingClick({ tileX: 0, tileY: 0 }, { label: 'Projects', entranceTile: { tileX: 21, tileY: 0 } });
  assert.equal(far.allowed, false);
  assert.match(far.message, /closer/i);
  assert.ok(computeResponsiveZoom(1440, 900) >= 0.9 && computeResponsiveZoom(1440, 900) <= 1.05);
  assert.ok(computeResponsiveZoom(390, 844) >= 0.55 && computeResponsiveZoom(390, 844) <= 0.78);
  assert.equal(isPointerOverUI({ closest: () => ({}) }), true);
  assert.equal(isPointerOverUI({ closest: () => null }), false);
  ```

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/villageLogic.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement `viewport.js`, `npcDialogues.js`, `VillageScene.js`, and `HudScene.js`**
  - Wire building click → `evaluateBuildingClick` → toast if `> 20 tiles`, else `audioManager.playSfx('buildingClick')` + `findPath` + `player.setAutoWalkPath` + show `Cancel`.
  - Wire Giant Tree trigger `Exit` click → lock input → `player.startClimbExit` → soft fade → `window.location.href = 'https://bay.is-a.dev/'`.
  - Wire NPC proximity (~`1.8` tiles / `216 px`) → bobbing speech bubble + `Talk` button + click/tap NPC or `E`/`Space`.
  - Strictly isolate pointer events on HUD controls and `#ui-overlay` from world ray/click handlers (Review Focus #4).

- [ ] **Step 4: Run tests to verify pass and commit**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/villageLogic.test.js`
  Expected: PASS.
  Commit: `git add src/config/npcDialogues.js src/core/viewport.js src/scenes/VillageScene.js src/scenes/HudScene.js tests/villageLogic.test.js && git commit -m "feat: implement VillageScene, HudScene, NPC dialogues, and responsive controls"`

---

### Task 8: *Garden Story* HTML/CSS Overlays, `main.js`, `README.md`, and Final Verification

**Files:**
- Create: `/home/bay/Documents/bayu-profile-land/src/ui/escapeHtml.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/ui/DialogueBox.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/ui/PortfolioModal.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/ui/ExitConfirmModal.js`
- Create: `/home/bay/Documents/bayu-profile-land/src/style.css`
- Create: `/home/bay/Documents/bayu-profile-land/src/main.js`
- Create: `/home/bay/Documents/bayu-profile-land/README.md`
- Test: `/home/bay/Documents/bayu-profile-land/tests/portfolioModal.test.js`

**Interfaces:**
- Consumes: `NormalizedPortfolio`, `SOCIAL_LINKS`, `AudioManager`
- Produces:
  - `escapeHtml(value) -> string`
  - `renderPortfolioSectionHtml(sectionId, data) -> string` (`sectionId` in `'contact' | 'experience' | 'education' | 'projects'`)
  - `PortfolioModal`: `open(sectionId, data)`, `close()`, `isOpen() -> boolean`
  - `DialogueBox`: `open({ speakerName, role, lines, onClose })`, `advance()`, `close()`, `isOpen() -> boolean` (character-by-character typewriter synced to `audioManager.playSfx('typewriter')` every 2–3 chars)
  - `ExitConfirmModal`: `open({ onStay, onConfirmExit })`, `close()`
  - `README.md`: concise guide for local dev, dropping in `.webp` assets & final `mapBlueprint.json`, swapping `.ogg`/`.mp3`/`.wav` audio in `audioConfig.js`, and deploying to `https://bay.is-a.dev/adventure/`

- [ ] **Step 1: Write failing tests in `tests/portfolioModal.test.js`**
  - `escapeHtml('<script>alert(1)</script>')` escapes `<`, `>`, `"`, `'` safely (Review Focus #5).
  - `renderPortfolioSectionHtml` for `'contact'`, `'experience'`, `'education'`, and `'projects'` includes real fields (`email`, `role_title`, `company`, `education`, `title`, `tools`), handles missing optional `image_url`/fields with zero `"undefined"` output, escapes injected HTML tags, and includes an `"Open on bay.is-a.dev"` link.

- [ ] **Step 2: Run tests to verify failure**
  Run: `cd /home/bay/Documents/bayu-profile-land && node --test tests/portfolioModal.test.js`
  Expected: FAIL (`Cannot find module`).

- [ ] **Step 3: Implement UI overlays, `style.css`, `main.js`, and `README.md`**
  - Style overlays as cozy *Garden Story* parchment cards (`#fff8e7`, thick rounded `#2b2d42` borders, mint/sage accents, mobile-friendly vertical scrolling, `Escape` & backdrop-click close).
  - Contact modal includes one-click Copy Email button with confirmation toast, WhatsApp, GitHub, LinkedIn, and featured CV links.
  - Wire `main.js` to construct `AudioManager`, Phaser `Game` (`scale: { mode: Phaser.Scale.RESIZE, width: '100%', height: '100%' }`), overlay instances, and register them in `game.registry`.

- [ ] **Step 4: Run full test suite & production build**
  Run: `cd /home/bay/Documents/bayu-profile-land && npm test && npm run build`
  Expected: All unit tests PASS and `dist/` builds cleanly with zero errors.

- [ ] **Step 5: Commit**
  Commit: `git add src/ui/*.js src/style.css src/main.js README.md tests/portfolioModal.test.js && git commit -m "feat: add Garden Story RPG overlays, bootstrap, and build docs"`
