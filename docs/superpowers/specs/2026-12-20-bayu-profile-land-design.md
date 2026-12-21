# Bayu's profile land: A Dungeon Adventure — Game Design Specification

**Date:** 2026-12-20  
**Stack:** Phaser 3 (JS) + Vite + HTML/CSS RPG Overlay + Swappable Web Audio / Phaser Sound  
**Connected Portfolio:** https://bay.is-a.dev/  
**Target Deployment URL:** https://bay.is-a.dev/adventure/  
**Repository Scope:** Standalone project (e.g., `~/Documents/bayu-profile-land`, kept separate from the existing 3D `iso-bio-world` repo)  
**Selected Approach:** Approach 1 — Modular Blueprint-Driven Phaser 3 + HTML/CSS RPG Overlay + Swappable Procedural Web Audio  

---

## 1. Intent & Why

Create a refreshing, memorable, cozy alternative to a standard static portfolio website.

Visitors arriving from https://bay.is-a.dev/ can choose their preferred pace: browse the classic portfolio quickly for rapid scanning, **or** stroll leisurely through an underground nature-dungeon village as a playable character, chatting with villagers and dungeon guards while discovering Bayu's profile (`Contact`, `Experience`, `Education`, and `Projects`) interactively.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
- **Playable English-Language 2D Portfolio Game:** A cozy 45° top-down (3/4 RPG) dungeon-village experience running smoothly on both PC and mobile browsers.
- ***Garden Story*-Inspired Visual Direction:** Warm pastel storybook aesthetic featuring bold dark-ink outlines, rounded charming silhouettes, and consistent single-direction shape-following shadows on every map asset.
- **Blueprint-Driven `3480 × 3480 px` Map (`29 × 29` tiles @ `120 × 120 px`):** Phaser reads map layout, collision grid, buildings, Giant Tree exit, and NPC placements directly from a single blueprint file. User-supplied visual assets are loaded seamlessly, while any unprovided asset is generated procedurally in matching style.
- **Cozy Entry Flow:** Title screen + `Start` button → Character Select (1 of 2 characters) → vertical hanging vine curtain that parts from the center toward left and right once the village scene is ready.
- **4 Clickable Portfolio Buildings:** `Contact`, `Experience`, `Education`, and `Projects`, supporting a ≤ 20-tile (`2400 px`) range check, A* auto-walk to the entrance with a **`Cancel`** button (plus instant cancel on manual movement), and in-game RPG modals synced live to `bay.is-a.dev`'s Google Apps Script JSON endpoint.
- **12 Interactive NPCs:** 6 roaming/random-idle villagers (3 from user-supplied 4-directional `.webp` spritesheets + 3 Phaser-generated variants using Canvas outfit color palette-swap and lightweight *Garden Story*-style accessories) and 6 stationary dungeon guards (duplicating 3 unique front-facing static `.webp` sprites ×2 with procedural idle animation), with English typewriter dialogues guiding visitors toward buildings and exit paths.
- **Ambient Stationary Creatures:** Idle-animated **monsters** placed exclusively in the forest region at the bottom of the map, plus **spirit elements** across dungeon/nature spots (non-combat atmospheric life).
- **2 Clear Exits to https://bay.is-a.dev/:** Persistent top-right HUD Close button and an in-world **Giant Tree** climb-up exit sequence.
- **Swappable Audio Architecture:** Declarative config accepting standard `.ogg`/`.mp3` (and `.wav` for short SFX) with automatic per-slot fallback to a built-in Web Audio API synthesizer for nature-themed BGM and SFX (`footstep`, `buildingClick`, `typewriter`).

### Non-Goals
- Combat, HP, XP, inventory, quest logs, save games, or multiplayer.
- Backend servers, databases, authentication, or admin panels (must remain a static Vite build).
- Modifying, replacing, or merging with the existing 3D Three.js `iso-bio-world` repository in this workspace.
- Bundling commercial or copyrighted external audio tracks.

### Anti-Goals (Failure Conditions)
- **Broken or Cramped Mobile Experience:** Unusable virtual joystick, clipped/unscrollable modals, unreadable text, or accidental instant exit from a stray tap.
- **Inconsistent Shadows:** Mixed light directions across sprites, missing shadows on certain props/entities, or generic oval blobs instead of asset-shape silhouettes.
- **Out-of-Sync or Blank Portfolio Content:** Requiring double data entry when `bay.is-a.dev` updates, or displaying empty modals when the Google Apps Script endpoint is slow or offline.
- **Hardcoded Layout/Assets:** Rigidly hardcoding building/NPC coordinates or asset keys so user blueprints or custom artwork cannot drop in cleanly.
- **Broken Audio Autoplay or Un-Swappable Synth Code:** Hardcoded synth calls scattered through scene code or audio failing silently after user interaction on iOS Safari / desktop browsers.

---

## 3. Constraints & Technical Parameters

- **Engine & Build:** Phaser 3 (JavaScript ES modules) + Vite (`base: './'` or `'/adventure/'`), static output built for subpath deployment at **`https://bay.is-a.dev/adventure/`** from a standalone repo/directory (e.g., `~/Documents/bayu-profile-land`, separate from `iso-bio-world`).
- **Map Geometry:** Single map, exactly **`3480 × 3480 px`**, tile size **`120 × 120 px`** (`29 × 29` tiles).
- **Projection & Depth:** 45° top-down (3/4 RPG) perspective with dynamic Y-depth sorting (`depth = footY`) so characters walk cleanly behind and in front of buildings, NPCs, ambient creatures, props, and the Giant Tree.
- **Language:** 100% English across title screen, character select, HUD, prompts, toasts, modals, and NPC dialogues.
- **Portfolio Data Source & Same-Origin Cache:** Reuse the same Google Apps Script JSON endpoint as `https://bay.is-a.dev/`:
  - `https://script.google.com/macros/s/AKfycbwpvbyP-ulhiKLkaMGSuiRanSgVYpOr--7op_kfaM-B3vElJVftYEbqO3CuLt_VSMVYWQ/exec`
  - **Same-Origin Cache Benefit:** Because `https://bay.is-a.dev/adventure/` shares the `https://bay.is-a.dev` origin with the classic portfolio, `localStorage` key `'portfolioData'` is shared directly between both views for instant zero-latency hydration when switching modes (still refreshed in the background with an `8000 ms` abort timeout and overwritten on valid response), plus bundled offline snapshot (`src/config/fallbackPortfolio.js`).
  - **Verified Live JSON Schema:**
    - `profile[]` (1 item): `{ name, headline, about, email, whatsapp }`
    - `projects[]`: `{ id, title, overview, tools, link_url, link_label, image_url, is_featured }`
    - `experiences[]`: `{ id, role_title, company, period, description, order_index }`
    - `education[]` (also tolerate `educations` / `edication` typo keys): `{ id, role_title, education, period, description, order_index }`
    - `skills[]`: `{ id, category, skill_name }`
    - `features[]`: `{ id, features_name, link, icon, is_featured }`
    - `cv[]`: `{ ID_CV, release_date, cv_name, note, "link cv", is_featured }`
  - **Static Social Links (paired with `profile` email/WhatsApp):** GitHub (`https://github.com/azbayou`), LinkedIn (`https://www.linkedin.com/in/azbayou/`).
  - **Offline Fallback (`fallbackPortfolio.js`):** Generated as a sanitized snapshot matching the schema above (no fabricated contact info or unrelated placeholders).
- **Browser Compatibility:** Modern desktop browsers (Chrome, Firefox, Safari, Edge) and mobile browsers (iOS Safari, Android Chrome). Web Audio context unlocks strictly on the user's `Start` button gesture to satisfy browser autoplay rules.

---

## 4. Approaches Considered

### Approach 1 — Modular Blueprint-Driven Phaser 3 + HTML/CSS RPG Overlay + Swappable Procedural Web Audio *(Selected)*
- **Architecture:** Vite + Phaser 3 (`Phaser.Scale.RESIZE`) with dedicated scenes (`Boot`, `Title`, `CharacterSelect`, `VineCurtain`, `Village`, `HUD`). Map layout, collision, buildings, Giant Tree, and NPCs are driven by `mapBlueprint.json`. Missing assets fall back to code-generated *Garden Story*-style textures. Portfolio modals render as HTML/CSS RPG cards layered over the canvas and sync with `bay.is-a.dev`'s Google Apps Script API. Audio uses a swappable config with Web Audio API procedural synthesis as the default per-slot backend.
- **Trade-offs:** Zero external audio blocker, fast load time, crisp scrollable portfolio reading & native link/copy-email UX on both PC and mobile, and effortless future audio swapping. Default procedural BGM has a gentle lo-fi/synth character rather than recorded acoustic instruments until external `.ogg`/`.mp3` files are supplied.

### Approach 2 — Same Phaser 3 + HTML/CSS Overlay + Bundled CC0 `.ogg`/`.mp3` Audio
- **Architecture:** Identical to Approach 1 except audio relies on curated CC0 `.ogg`/`.mp3` files loaded through `Phaser.Sound`.
- **Trade-offs:** Richer organic acoustic instrumentation out of the box, but adds ~1.5–3 MB to the bundle and requires sourcing, licensing-checking, and shipping audio files before the audio experience is complete.

### Approach 3 — 100% Pure Phaser Canvas (Including Portfolio Modals)
- **Architecture:** Renders everything — including long text lists for `Projects`, `Experience`, `Education`, and `Contact` — directly on the Phaser canvas without HTML overlays.
- **Trade-offs:** Unified canvas rendering, but awkward text wrapping, poor mobile scrolling, fragile external links/clipboard copy, and weak accessibility for visitors and recruiters reading portfolio details.

**Why Approach 1 was selected:** The user confirmed Approach 1 because it matches their exact asset workflow (blueprint + partial custom assets, remaining assets by code, no audio supplied yet), gives the best mobile/PC reading experience, and keeps audio cleanly swappable into external `.ogg`/`.mp3` files whenever ready.

---

## 5. Decided Design & Architecture

### 5.1 Visual Direction & Art Style (*Garden Story* Reference)
Inspired by the user-provided *Garden Story* reference artwork:
- **Shape Language:** Soft, rounded, storybook proportions with friendly silhouettes (cozy dungeon-village cottages, hanging greenery, rounded stone arches, charming compact characters, towering wooden Giant Tree).
- **Linework:** Crisp, consistent dark-ink outlines (`#2b2d42` / `#33303d`) around characters, NPCs, buildings, foliage, props, and UI panels.
- **Color Palette (Pastel Nature Dungeon):**
  - Primary greens (mint / sage / moss): `#88d498`, `#a8e6cf`, `#6aa87c`
  - Ground, stone & parchment cream: `#fff8e7`, `#e8dfc8`, `#c7bfb2`
  - Warm wood & terracotta roofs: `#b57c58`, `#d4a373`, `#c97b63`
  - Soft aqua / dungeon water & glow: `#8be0db`, `#a0c4e8`
  - Cozy berry / plum accents: `#7a5195`, `#e07a8a`
- **Visual Cohesion Rule:** Both user-supplied sprites and procedurally generated textures share this outline thickness and pastel palette so mixed assets blend seamlessly.

### 5.2 Consistent Single-Direction Silhouette Shadow System
Every visible map asset (player, 12 NPCs, ambient monsters & spirit elements, 4 main buildings, Giant Tree, decorative trees/props) casts a **shape-following shadow** from one global light source.

- **Single Source of Truth (`LIGHT_CONFIG`):**
  - Light comes consistently from the **top-left**, casting shadows toward the **bottom-right** across the entire map.
  - Shared transform parameters applied uniformly: consistent `skewX` (or horizontal shear offset), vertical squash `scaleY`, dark plum-slate tint (`#2b2438`), and subtle transparency (`alpha: 0.26`).
- **How Silhouette Shadows Render:**
  - Each entity pairs its main sprite with a shadow image derived from **its own texture and current frame** (anchored at the asset's ground baseline `origin(0.5, 1)`), rendered on a dedicated shadow layer **above ground tiles and below Y-sorted entities**.
  - **Static Assets (Buildings, Giant Tree, Props):** Shadow sprite generated once when the object is placed from the blueprint.
  - **Animated & Procedurally Idling Entities:**
    - **Playable Characters (4-dir + climb)** & **6 Roaming Villagers (4-dir):** Shadow mirrors the active `texture` and `frame` during `update()` so walking, idle, and climbing silhouettes always match the pose (including the 3 Canvas-generated villager variants and their accessories).
    - **6 Dungeon Guards (front-facing static `.webp`):** Shadow mirrors the guard sprite's subtle procedural idle breathing/bobbing transform so the silhouette breathes cleanly in sync.
    - **Ambient Creatures (Monsters & Spirit Elements):** Shadow mirrors each creature's active idle animation frame.
  - **During Giant Tree Climb:** As the player ascends upward along the trunk, the shadow smoothly eases downward/fades gently relative to the ground anchor to convey vertical height.

### 5.3 Blueprint-Driven Map & Hybrid Asset Pipeline
Because the user supplies the map layout and selected visual assets while Phaser handles blueprint execution and missing-asset generation:

- **Map Blueprint Contract (`src/config/mapBlueprint.json`, Tiled-friendly `29 × 29` @ `120 × 120 px`):**
  - `meta`: `{ widthTiles: 29, heightTiles: 29, tileSize: 120, worldWidth: 3480, worldHeight: 3480 }`
  - `layers`: 2D `[row][col]` arrays (`29` rows × `29` cols) using `0`-based tile IDs (`0 = empty`), paired with an optional `tilesetKey` (single `120 × 120 px` grid tileset sheet) or per-tile key fallback *(Designer Call)*.
  - `collisionGrid`: `29 × 29` walkability matrix (`0 = walkable`, `1 = blocked`), feeding both physics collision and A* pathfinding.
  - `autoStampFootprints`: Boolean (default `true`) *(Designer Call)* — when `true`, runtime automatically stamps `buildings[].footprint`, `exitTree.footprint`, and `props[].solid` onto a working copy of `collisionGrid` so blueprints don't break if manual blocking is omitted (while keeping `entranceTile` and `exitTree.triggerTiles` guaranteed walkable).
  - **Tile Anchor Convention *(Designer Call)*:** For `buildings[]`, `exitTree`, and `props[]`, `(tileX, tileY)` marks the **top-left tile** of `footprint`.
  - `playerSpawn`: `{ tileX, tileY }`
  - `buildings[]` (4 required entries: `contact`, `experience`, `education`, `projects`):
    - `{ id, label, tileX, tileY, footprint: { w, h }, entranceTile: { tileX, tileY }, spriteKey }`
  - `exitTree`:
    - `{ tileX, tileY, footprint: { w, h }, triggerTiles: [{ tileX, tileY }, ...], climbDistancePx, spriteKey }`
  - `npcs[]` (12 required entries: 6 `'villager'` + 6 `'guard'`, easily expanded if desired):
    - `{ id, name, role: "villager" | "guard", spawnTile: { tileX, tileY }, patrolBounds: { minX, maxX, minY, maxY } | null, dialogueId, spriteKey, variantConfig?: { baseSpriteKey, outfitHueShift | paletteSwap, accessory } }`
  - `ambientCreatures[]`: Stationary idle-animated monsters and spirit elements:
    - `{ id, type: "monster" | "spirit", tileX, tileY, spriteKey, solid }`
    - `type: "monster"` entries are placed exclusively in the **forest region at the bottom of the map**; `type: "spirit"` entries sit at designated dungeon/nature spots.
  - `props[]`: Decorative trees, rocks, lamps, bushes, bridges, fences, each with `{ tileX, tileY, spriteKey, solid }`.
- **Visual Assets & `.webp` Sprite Format Contract:**
  - **File Format:** All user-supplied visual assets are delivered in **`.webp`** format.
  - **Playable Characters (2):** `.webp` spritesheets supporting **4 facing directions** (`right`, `left`, `front`, `back`) plus a dedicated **climbing pose (`climb`)** for the Giant Tree exit.
  - **Roaming Villager NPCs (6 total from 3 unique `.webp` sheets):** 3 user-supplied `.webp` spritesheets supporting **4 facing directions** (`right`, `left`, `front`, `back`; no `climb` pose), plus **3 runtime-generated villager variants** built in `BootScene` via Canvas **outfit color palette-swap + lightweight accessory overlay** (e.g., hat, scarf, ribbon, or bag drawn with matching dark-ink outlines) baked into Phaser's TextureManager so silhouettes, shadows, and 4-dir animations match 100% seamlessly.
  - **Dungeon Guard NPCs (6 posts from 3 unique sprites):** **3 unique front-facing static `.webp` sprites**, duplicated ×2 across 6 guard posts (totaling 6 guards + 6 villagers = 12 NPCs). Phaser applies a **procedural idle animation** (gentle vertical breathing/bob + subtle `scaleY` tween) to bring each static guard to life.
  - **Ambient Creatures (Monsters & Spirit Elements):** User-supplied **`.webp` assets with idle movement animation** (stationary — they do not patrol or walk).
- **Hybrid Asset Registry (`src/config/assetManifest.js`):**
  - Maps each `spriteKey` / `tilesetKey` to an optional `.webp` file path (e.g., `./assets/buildings/projects.webp` or `null`).
  - During `BootScene`, any entry with a valid path is loaded via `Phaser.Loader`; any `null` or failed entry triggers the corresponding *Garden Story*-style procedural Canvas/Graphics texture generator registered under the **exact same key**.
  - Scene and gameplay code never branch on whether an asset was user-supplied or code-generated.

### 5.4 Scene Flow & Vertical Vine Curtain Transition
1. **`BootScene`:**
   - Loads `mapBlueprint.json` and provided assets in `assetManifest.js`.
   - Runs procedural texture generators for any unprovided keys.
   - Starts background prefetch/cache priming for `bay.is-a.dev`'s Google Apps Script API.
2. **`TitleScene`:**
   - Soft pastel dungeon-nature backdrop showing *"Bayu's profile land: A Dungeon Adventure"* title emblem and a prominent **`Start`** button.
   - Clicking `Start` unlocks the browser Web Audio context and transitions to `CharacterSelectScene`.
   - Includes a subtle secondary link to open classic `https://bay.is-a.dev/`.
3. **`CharacterSelectScene`:**
   - Displays **2 selectable playable characters** side-by-side with idle animations and clear selection highlight.
   - Character differences are purely cosmetic *(Designer Call)* — identical movement speed, hitbox, and interactions.
   - Clicking **`Enter Village`** / **`Confirm`** launches `VillageScene` and `HudScene` behind the closed `VineCurtainScene`.
4. **`VineCurtainScene` (Transition Overlay):**
   - Full-viewport vertical hanging vines and layered leaves in *Garden Story* style, divided into a left half and right half meeting cleanly at the center (`50%`).
   - Remains closed while `VillageScene` finishes building the map, shadows, NPCs, and camera.
   - Once ready, tweens both curtain halves smoothly outward from the center toward the left and right edges (subtle organic easing & leaf sway), starts the BGM, and destroys/sleeps itself once fully cleared.
5. **`VillageScene` + `HudScene`:**
   - Main playable exploration scene with persistent responsive HUD layered cleanly on top.

### 5.5 Camera, Responsive Scaling & Dual Controls (PC + Mobile)
- **Viewport Scaling:** `Phaser.Scale.RESIZE` occupying `100vw × 100dvh`, handling desktop window resize and mobile orientation changes smoothly.
- **Smooth Follow Camera:**
  - `cameras.main.startFollow(player, true, 0.12, 0.12)` so the camera follows the player everywhere across the village.
  - Camera bounds strictly clamped to `(0, 0, 3480, 3480)` so the player never sees blank canvas past map edges.
  - **Responsive Zoom *(Designer Call)*:** Adaptive zoom curve based on viewport width — comfortably framed around `~0.9–1.0` on desktop (`≥ 1024px` wide) and gently zoomed out (`~0.55–0.75`) on narrower phone screens so nearby buildings, paths, and NPCs stay clearly visible.
- **PC Controls:** `WASD` and `Arrow` keys with normalized diagonal movement speed. Optional `E` / `Space` shortcut when near an NPC *(Designer Call)*; `Escape` closes active modals.
- **Mobile Controls:** Bottom-left touch **Virtual Joystick** rendered only on coarse-pointer / touch viewports (`pointer: coarse` or narrow touch devices).
- **UI Event Isolation:** Clicks/touches on HUD pills, Virtual Joystick, Cancel button, Talk/Exit buttons, or open portfolio modals strictly stop propagation and never trigger world clicks behind them.

### 5.6 Four Main Buildings, 20-Tile Range Rule, A* Auto-Walk & Portfolio Modals
The 4 main portfolio landmarks are:
1. **`Contact`** — Contact details & social links (`#contact`)
2. **`Experience`** — Chronological work experience timeline (`#experience`)
3. **`Education`** — Academic background & skill tags (education block from API)
4. **`Projects`** — Featured projects showcase (`#projects`)

**Click Interaction Flow:**
1. Player clicks/taps any visible main building on the map.
2. Measure distance in tiles between the player and the building's `entranceTile` (1 tile = `120 px`, Euclidean distance / `120`).
3. **Too Far (`distance > 20 tiles` / `> 2400 px`):**
   - Does **not** auto-walk.
   - Displays a friendly non-blocking English toast: *"Too far away! Walk closer to visit [Building Name]."* and plays a soft UI bump/click cue.
4. **Within Range (`distance ≤ 20 tiles` / `≤ 2400 px`):**
   - Plays the building-click SFX.
   - Runs lightweight A* pathfinding on the `29 × 29` `collisionGrid` (841 cells — instantaneous) to plot a collision-free route to the building's `entranceTile`.
   - Begins auto-walking the player along waypoints with normal walk animation, footsteps SFX, and shadow sync.
   - Shows a floating **`Cancel`** button on screen while auto-walking.
   - Clicking **`Cancel`** OR pressing any manual movement input (`WASD`, Arrow keys, or Virtual Joystick) immediately halts auto-walk, clears waypoints, hides the `Cancel` button, and returns control to the player.
5. **Arrival & Portfolio Modal (HTML/CSS RPG Overlay):**
   - When reaching `entranceTile` via auto-walk, the player halts in idle state and opens the corresponding *Garden Story*-styled parchment RPG modal layered over the canvas.
   - **Manual Walk-Up Support *(Designer Call)*:** If a player walks manually into a building's `entranceTile` using `WASD`/Arrows or the Virtual Joystick (without clicking), show a contextual **`Enter`** button (or press `E` / `Space` on PC) rather than auto-opening the modal, preventing accidental re-triggers after closing.
   - Data comes from `PortfolioDataService` (Google Apps Script JSON → `localStorage` `'portfolioData'` cache → `fallbackPortfolio.js`):
     - **`Contact`:** One-click Copy Email button (`profile[0].email` with confirmation toast), WhatsApp link (`profile[0].whatsapp`), LinkedIn (`azbayou`), GitHub (`azbayou`), featured CV download links (`cv[]` where `is_featured`), and direct link to `https://bay.is-a.dev/#contact`.
     - **`Experience`:** Role cards/timeline sourced from `data.experiences` (`role_title`, `company`, `period`, `description`, sorted by `order_index`).
     - **`Education`:** Education cards sourced from `data.education` (`role_title`, `education`, `period`, `description`, handling `educations` / `edication` typo resilience) plus grouped skills tags from `data.skills` (`category`, `skill_name`).
     - **`Projects`:** Responsive card grid sourced from `data.projects` (`title`, `overview`, `tools`, `link_url`, `link_label`, `image_url`, prioritizing `is_featured`).
   - Every modal includes a `Close` button, `Escape` / backdrop-click close, smooth vertical scrolling for mobile, and a subtle `"Open on bay.is-a.dev"` link.

### 5.7 12 NPCs, Ambient Creatures & Typewriter Dialogue System
- **6 Roaming Villagers (`role: "villager"`):**
  - 3 base villagers from user-supplied 4-directional `.webp` spritesheets + 3 runtime-generated variants created in `BootScene` via Canvas outfit color palette-swap and lightweight *Garden Story*-style accessories (all 4-dir `right`, `left`, `front`, `back`; no climb pose).
  - Simple finite-state machine: `IDLE` ↔ `WALK`.
  - Stays within its blueprint `patrolBounds`, picking random nearby walkable tiles, walking smoothly with walk animation & shadow sync, then idling for a randomized duration (e.g., 2–5 seconds).
  - Pauses movement and turns toward the player while talking.
- **6 Dungeon Guards (`role: "guard"`):**
  - Stationary at 6 assigned guard posts from the blueprint, duplicating **3 unique front-facing static `.webp` sprites ×2** (configurable in `mapBlueprint.json` `npcs[]`).
  - Animated with a cozy **procedural idle animation** (gentle breathing `scaleY`/vertical bob, synced with the shadow silhouette).
- **Ambient Forest Monsters & Spirit Elements *(Designer Call: non-combat atmospheric elements)*:**
  - Loaded from `ambientCreatures[]` in `mapBlueprint.json` as stationary `.webp` assets with idle movement animations (they never walk or attack).
  - **Monsters** inhabit exclusively the **forest region at the bottom of the map**, while **spirit elements** drift/idle in place at designated nature/dungeon landmarks.
  - Both cast consistent single-direction shape-following shadows synced to their idle animation frames.
- **Interaction UX:**
  - Entering proximity (~`1.8` tiles / `216 px`) displays a bobbing speech-bubble icon above the NPC plus a contextual **`Talk`** button (mobile-friendly; also triggered by clicking/tapping the NPC directly or pressing `E`/`Space` on PC *(Designer Call)*).
- **Typewriter Dialogue Box:**
  - Bottom-anchored storybook card showing speaker name/role badge and English dialogue text revealed character-by-character, synced with the `typewriter` SFX blip.
  - Tap/click or `Space` completes the current line immediately if still typing, or advances to the next line / closes the box on the final line.
  - Player movement pauses cleanly while reading dialogue.
- **Dialogue Content (`src/config/npcDialogues.js`):**
  - Friendly dungeon-village chatter covering: orientation & welcome, compass/landmark directions to `Contact`, `Experience`, `Education`, and `Projects`, plus hints on how to leave the game (climbing the **Giant Tree** or using the **top-right Close button**).

### 5.8 Two Exit Paths to https://bay.is-a.dev/
1. **Top-Right HUD Close Button:**
   - Persistent, clean close/exit icon button (`✕`) in the top-right corner of `HudScene`.
   - Clicking triggers a lightweight confirmation prompt (*"Return to the classic portfolio at bay.is-a.dev?"* — `Stay` / `Exit`) *(Designer Call to prevent accidental taps on mobile)* before navigating to `https://bay.is-a.dev/`.
2. **In-World Giant Tree Climb-Out Exit:**
   - A towering Giant Tree landmark positioned via `mapBlueprint.json`, extending dramatically upward past normal building height.
   - When the player steps inside the front trigger zone (`exitTree.triggerTiles`), a contextual **`Exit`** button appears clearly on screen.
   - Clicking **`Exit`** locks movement controls, centers the player on the trunk base, plays the **climb-up animation** moving the player smoothly upward along the trunk toward the upper canopy/screen edge (with shadow fading/dropping subtly to show altitude), plays a gentle transition fade (e.g., closing vignette or vine sweep), and navigates to `https://bay.is-a.dev/`.

### 5.9 Swappable Audio System (`audioConfig.js` + `AudioManager`)
Audio is decoupled behind a declarative manifest so Bayu can replace any or all sounds later without touching scene code.

- **Configuration Contract (`src/config/audioConfig.js`):**
  ```js
  export const AUDIO_CONFIG = {
    masterVolume: 0.7,
    bgm: {
      enabled: true,
      loop: true,
      volume: 0.35,
      // Drop files in public/audio/ and list formats for cross-browser playback:
      // e.g. ['./audio/bgm.ogg', './audio/bgm.mp3']
      sources: [],
    },
    footstep: {
      volume: 0.25,
      sources: [], // e.g. ['./audio/footstep.ogg', './audio/footstep.mp3']
    },
    buildingClick: {
      volume: 0.45,
      sources: [], // e.g. ['./audio/building-click.ogg', './audio/building-click.mp3']
    },
    typewriter: {
      volume: 0.2,
      sources: [], // e.g. ['./audio/typewriter.ogg', './audio/typewriter.mp3']
    },
  };
  ```
- **Recommended Swappable Formats:**
  - **`.ogg` (Vorbis/Opus) + `.mp3`** listed in `sources` array order for universal browser support (including iOS Safari). Short SFX may also use **`.wav`**.
- **Per-Slot Dual-Backend Routing:**
  - If a slot's `sources` array is non-empty and loads successfully, `AudioManager` plays it via `Phaser.Sound`.
  - If `sources` is empty (initial default) or fails to load, `AudioManager` automatically falls back to the built-in **Web Audio API Procedural Synthesizer** for **that specific slot only** — allowing partial swaps (e.g., custom `.mp3` BGM alongside procedural SFX) seamlessly.
- **Default Procedural Sound Character:**
  - **BGM:** Calm yet cheerful nature-inspired pentatonic loop (soft kalimba/plucked marimba melody over warm gentle pad/breeze tone), starting as the vine curtain opens.
  - **Footstep:** Soft rhythmic muted thud/rustle matched to walking cadence.
  - **Building Click:** Crisp cozy wooden chime/tap.
  - **Typewriter:** Soft muted blip triggered every 2–3 revealed characters so speech sounds charming and never harsh.
- **HUD Control:** Compact Sound Mute/Unmute toggle button in `HudScene`.

---

## 6. What's Left to the Builder

The implementing engineer has freedom to determine:
- Exact internal directory layout under `src/` beyond the agreed config contracts (`mapBlueprint.json`, `assetManifest.js`, `audioConfig.js`, `npcDialogues.js`, `fallbackPortfolio.js`).
- Exact pixel dimensions and animation frame counts of procedural fallback sprites (within `120 × 120 px` tile proportions and *Garden Story* outline style).
- Exact CSS styling tokens, micro-animations, toast timing, and Virtual Joystick visual details.
- Exact Web Audio API synthesis patch details (scale, tempo, ADSR envelopes, subtle breeze noise) for the calm-cheerful nature BGM and cozy SFX.
- Exact A* movement details (4-way vs 8-way with corner-cut prevention), arrival radius tolerance around `entranceTile`, and camera lerp tuning.
- Default placeholder `mapBlueprint.json` layout so the game is immediately playable out of the box before the user substitutes their final blueprint and custom art.
