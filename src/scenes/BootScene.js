import Phaser from 'phaser';
import mapBlueprint from '../config/mapBlueprint.json';
import { ASSET_MANIFEST } from '../config/assetManifest.js';
import { AUDIO_CONFIG } from '../config/audioConfig.js';
import { generateVillagerVariantCanvas } from '../assets/PaletteSwapGenerator.js';
import {
  CHAR_FRAME_W,
  CHAR_FRAME_H,
  ensureProceduralAssets,
  registerSheetAnimations,
} from '../assets/ProceduralArtFactory.js';
import { loadPortfolioData } from '../core/PortfolioDataService.js';
import { FALLBACK_PORTFOLIO } from '../config/fallbackPortfolio.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene');
  }

  preload() {
    const audioManager = this.registry.get('audioManager');
    const failedAudioSlots = new Set();
    const audioSlots = ['bgm', 'footstep', 'buildingClick', 'typewriter'];

    this.load.on('loaderror', (fileObj) => {
      const key = fileObj?.key ?? '';
      if (key.startsWith('audio_')) {
        const slot = key.replace('audio_', '');
        failedAudioSlots.add(slot);
        audioManager?.markExternalReady(slot, false);
      }
    });

    // Queue all configured .webp visual assets
    for (const [key, entry] of Object.entries(ASSET_MANIFEST)) {
      if (!entry || !entry.path) continue;
      if (entry.type === 'spritesheet') {
        this.load.spritesheet(key, entry.path, {
          frameWidth: entry.frameWidth || CHAR_FRAME_W,
          frameHeight: entry.frameHeight || CHAR_FRAME_H,
        });
      } else {
        this.load.image(key, entry.path);
      }
    }

    // Queue optional external audio sources
    for (const slot of audioSlots) {
      const sources = AUDIO_CONFIG[slot]?.sources;
      if (Array.isArray(sources) && sources.length > 0) {
        this.load.audio(`audio_${slot}`, sources);
      }
    }

    this.load.once('complete', () => {
      for (const slot of audioSlots) {
        const sources = AUDIO_CONFIG[slot]?.sources;
        if (Array.isArray(sources) && sources.length > 0 && !failedAudioSlots.has(slot)) {
          audioManager?.markExternalReady(slot, this.cache.audio.exists(`audio_${slot}`));
        }
      }
    });
  }

  create() {
    this.registry.set('blueprint', mapBlueprint);
    this.registry.set('portfolioData', FALLBACK_PORTFOLIO);

    const audioManager = this.registry.get('audioManager');
    audioManager?.setPhaserSound(this.sound);

    // Generate procedural fallbacks for any unprovided or failed asset keys
    ensureProceduralAssets(this);

    // Build runtime Canvas villager variants (handles both 4-dir static images & multi-frame spritesheets)
    for (const npc of mapBlueprint.npcs) {
      if (npc.role === 'villager' && npc.variantConfig && !this.textures.exists(npc.spriteKey)) {
        const baseKey = npc.variantConfig.baseSpriteKey || 'villager_base_1';
        if (!this.textures.exists(baseKey)) continue;

        const baseTex = this.textures.get(baseKey);
        if (baseTex.frameTotal <= 1) {
          for (const suffix of ['', '_back', '_left', '_right']) {
            const srcKey = `${baseKey}${suffix}`;
            const dstKey = `${npc.spriteKey}${suffix}`;
            if (!this.textures.exists(srcKey) || this.textures.exists(dstKey)) continue;
            const srcImg = this.textures.get(srcKey).getSourceImage();
            const fw = srcImg.width || srcImg.naturalWidth || 128;
            const fh = srcImg.height || srcImg.naturalHeight || 256;
            const canvas = generateVillagerVariantCanvas(srcImg, npc.variantConfig, { w: fw, h: fh });
            this.textures.addCanvas(dstKey, canvas);
          }
          for (const dir of ['front', 'back', 'left', 'right']) {
            const srcWalkKey = `${baseKey}_walk_${dir}`;
            const dstWalkKey = `${npc.spriteKey}_walk_${dir}`;
            if (!this.textures.exists(srcWalkKey) || this.textures.exists(dstWalkKey)) continue;
            const srcTex = this.textures.get(srcWalkKey);
            const srcImg = srcTex.getSourceImage();
            const f0 = srcTex.frames?.[0] || srcTex.frames?.['0'];
            const fw = f0?.width || 216;
            const fh = f0?.height || 384;
            const canvas = generateVillagerVariantCanvas(srcImg, npc.variantConfig, { w: fw, h: fh });
            this.textures.addSpriteSheet(dstWalkKey, canvas, { frameWidth: fw, frameHeight: fh });
            if (!this.anims.exists(dstWalkKey)) {
              const newTex = this.textures.get(dstWalkKey);
              const names = newTex?.getFrameNames?.() || [];
              const frameCount = names.length > 0 ? names.length : Math.max(1, (newTex?.frameTotal ?? 2) - 1);
              this.anims.create({
                key: dstWalkKey,
                frames: this.anims.generateFrameNumbers(dstWalkKey, { start: 0, end: Math.max(0, frameCount - 1) }),
                frameRate: 12,
                repeat: -1,
              });
            }
          }
        } else {
          const sourceImg = baseTex.getSourceImage();
          const canvas = generateVillagerVariantCanvas(sourceImg, npc.variantConfig, {
            w: CHAR_FRAME_W,
            h: CHAR_FRAME_H,
          });
          this.textures.addSpriteSheet(npc.spriteKey, canvas, {
            frameWidth: CHAR_FRAME_W,
            frameHeight: CHAR_FRAME_H,
          });
          registerSheetAnimations(this, npc.spriteKey, false);
        }
      }
    }

    // Prefetch live portfolio data from bay.is-a.dev Apps Script endpoint
    loadPortfolioData({
      onFreshData: (fresh) => {
        this.registry.set('portfolioData', fresh);
        this.game.events.emit('portfolio:updated', fresh);
      },
    }).then((initial) => {
      this.registry.set('portfolioData', initial);
      this.game.events.emit('portfolio:updated', initial);
    });

    this.scene.start('TitleScene');

    const loadingEl =
      typeof document !== 'undefined' ? document.getElementById('boot-loading-screen') : null;
    if (loadingEl) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          loadingEl.classList.add('is-hidden');
          setTimeout(() => loadingEl.remove(), 360);
        });
      });
    }
  }
}
