# Bayu's profile land: A Dungeon Adventure

A cozy 2D top-down (45° RPG) portfolio village built with **Phaser 3 + Vite**, synced live with [bay.is-a.dev](https://bay.is-a.dev/) and designed for subpath deployment at `https://bay.is-a.dev/adventure/`.

## Quick Start

```bash
npm install
npm run dev      # Local dev server (http://localhost:5173)
npm test         # Unit tests (Node built-in test runner)
npm run build    # Production build -> dist/
```

## Main Building Mapping

- **Education** → Academy (`public/assets/buildings/academy.webp`, top-left)
- **Experience** → Townhall (`public/assets/buildings/townhall.webp`, center-right)
- **Projects** → Workshop (`public/assets/buildings/workshop.webp`, top-right)
- **Contact** → Watchtower (`public/assets/buildings/watchtower.webp`, bottom-left)
- **Exit** → Giant Tree (`public/assets/buildings/giant-tree.webp`, far top-right) + top-right HUD Close (`✕`)

## Swapping Visual Assets (`.webp`)

1. Drop `.webp` files into `public/assets/`.
2. Update the matching key in `src/config/assetManifest.js` (e.g., `player_1`, `villager_base_1`, `guard_1`, `monster_slime`, `spirit_wisp`).
3. Any entry left as `null` (or failing to load) automatically uses a matching *Garden Story*-style procedural fallback texture generated in `BootScene`.
4. The 3 villager variants (`villager_var_1..3`) are generated automatically at runtime from `villager_base_1..3` using Canvas outfit palette-swap + accessory overlays.

## Swapping Audio (`.ogg` / `.mp3` / `.wav`)

1. Drop audio files into `public/audio/`.
2. Add their relative paths in `src/config/audioConfig.js` (e.g. `sources: ['./audio/bgm.ogg', './audio/bgm.mp3']`).
3. Each slot (`bgm`, `footstep`, `buildingClick`, `typewriter`) routes independently: if empty or failing to load, that slot falls back to the built-in Web Audio procedural nature synthesizer.

## Deployment

Build with `npm run build` (`base: './'` is already configured in `vite.config.js`) and deploy the contents of `dist/` to `https://bay.is-a.dev/adventure/`. Because it shares the `bay.is-a.dev` origin, `localStorage` key `'portfolioData'` hydrates instantaneously alongside the Google Apps Script JSON endpoint.
