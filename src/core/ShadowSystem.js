import { LIGHT_CONFIG } from '../config/lightConfig.js';

/**
 * Computes consistent bottom-right silhouette shadow transform from an entity's sprite state.
 */
export function computeShadowTransform(spriteState, config = LIGHT_CONFIG, climbProgress = 0) {
  const progress = Math.max(0, Math.min(1, Number(climbProgress) || 0));
  const hoverLiftPx = Math.max(0, Number(spriteState.hoverLiftPx) || 0);
  const altNorm = Math.min(1, hoverLiftPx / 36);
  const hoverScale = 1 - altNorm * 0.24;
  const hoverFade = 1 - altNorm * 0.34;
  const dropOffsetY = progress * 48;
  const fadeFactor = Math.max(0.15, (1 - progress * 0.78) * hoverFade);
  const scaleX = (spriteState.scaleX ?? 1) * hoverScale;
  const baseScaleY = (spriteState.scaleY ?? 1) * hoverScale;

  return {
    x: (spriteState.x ?? 0) + config.offsetX + progress * 12,
    y: (spriteState.y ?? 0) + config.offsetY + dropOffsetY,
    skewX: config.skewX,
    scaleX,
    scaleY: baseScaleY * config.scaleY * (1 - progress * 0.25),
    alpha: config.alpha * fadeFactor,
    textureKey: spriteState.textureKey ?? '',
    frameName: spriteState.frameName ?? 0,
  };
}

/**
 * Computes crisp flat oval contact shadow transform directly beneath an entity's feet.
 */
export function computeOvalShadowTransform(spriteState, ovalConfig = {}, climbProgress = 0) {
  const progress = Math.max(0, Math.min(1, Number(climbProgress) || 0));
  const hoverLiftPx = Math.max(0, Number(spriteState.hoverLiftPx) || 0);
  const altNorm = Math.min(1, hoverLiftPx / 36);
  const hoverScale = 1 - altNorm * 0.16;
  const hoverFade = 1 - altNorm * 0.24;
  const dropOffsetY = progress * 48;
  const fadeFactor = Math.max(0.15, (1 - progress * 0.78) * hoverFade);
  const radiusX = (ovalConfig.radiusX ?? 31) * hoverScale * (1 - progress * 0.2);
  const radiusY = (ovalConfig.radiusY ?? 9.0) * hoverScale * (1 - progress * 0.2);

  return {
    x: (spriteState.x ?? 0) + (ovalConfig.offsetX ?? 0),
    y: (spriteState.y ?? 0) + (ovalConfig.offsetY ?? -3) + dropOffsetY,
    width: radiusX * 2,
    height: radiusY * 2,
    alpha: (ovalConfig.alpha ?? 0.38) * fadeFactor,
  };
}

/**
 * Manages shadow sprites paired with main map sprites (silhouette shadows for world props/buildings,
 * crisp flat oval contact shadows for characters/NPCs/player).
 */
export class ShadowSystem {
  constructor(scene, config = LIGHT_CONFIG) {
    this.scene = scene;
    this.config = config;
    this.pairs = new Map();
  }

  _ensureOvalTexture() {
    const key = 'shadow_oval_flat';
    if (this.scene.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#1e1812';
    ctx.beginPath();
    ctx.ellipse(128, 48, 120, 40, 0, 0, Math.PI * 2);
    ctx.fill();
    this.scene.textures.addCanvas(key, canvas);
    return key;
  }

  attachOvalShadow(sprite, layerDepth = 10, ovalConfig = {}) {
    if (!sprite) return null;
    const texKey = this._ensureOvalTexture();
    const shadow = this.scene.add.image(sprite.x, sprite.y, texKey);
    shadow.setOrigin(0.5, 0.5);
    shadow.setDepth(layerDepth);

    const meta = {
      shadow,
      mode: 'oval',
      ovalConfig: {
        radiusX: 31,
        radiusY: 9.0,
        offsetX: 0,
        offsetY: -3,
        alpha: 0.38,
        ...ovalConfig,
      },
    };
    this.pairs.set(sprite, meta);
    this.syncShadow(sprite, 0);
    return shadow;
  }

  attachShadow(sprite, layerDepth = 10) {
    if (!sprite || !sprite.texture) return null;
    const frameName = sprite.frame?.name;
    const shadow = this.scene.add.image(sprite.x, sprite.y, sprite.texture.key, frameName);
    shadow.setOrigin(0.5, 1);
    shadow.setTint(this.config.tint);
    shadow.setDepth(layerDepth);
    shadow.setDisplaySize(sprite.displayWidth, sprite.displayHeight);
    shadow.scaleY = shadow.scaleY * this.config.scaleY;

    const meta = {
      shadow,
      mode: 'silhouette',
      baseDisplayW: sprite.displayWidth,
      baseDisplayH: sprite.displayHeight,
    };
    this.pairs.set(sprite, meta);
    this.syncShadow(sprite, 0);
    return shadow;
  }

  syncShadow(sprite, climbProgress = 0) {
    const meta = this.pairs.get(sprite);
    if (!meta || !meta.shadow || !meta.shadow.active) return;

    const { shadow } = meta;
    if (meta.mode === 'oval') {
      const t = computeOvalShadowTransform(
        {
          x: sprite.x,
          y: sprite.y,
          hoverLiftPx: sprite.hoverLiftPx ?? 0,
        },
        meta.ovalConfig,
        climbProgress,
      );
      shadow.setPosition(t.x, t.y);
      shadow.setDisplaySize(t.width, t.height);
      shadow.setAlpha(t.alpha);
      return;
    }

    const frameName = sprite.frame?.name;
    const texKey = sprite.texture?.key ?? '';
    if (shadow.texture.key !== texKey || shadow.frame.name !== frameName) {
      shadow.setTexture(texKey, frameName);
    }

    const t = computeShadowTransform(
      {
        x: sprite.x,
        y: sprite.y,
        scaleX: sprite.scaleX,
        scaleY: sprite.scaleY,
        textureKey: texKey,
        frameName,
        hoverLiftPx: sprite.hoverLiftPx ?? 0,
      },
      this.config,
      climbProgress,
    );

    shadow.setPosition(t.x, t.y);
    shadow.setAlpha(t.alpha);
    shadow.setScale(t.scaleX, t.scaleY);
    if (typeof shadow.setFlipX === 'function') {
      shadow.setFlipX(Boolean(sprite.flipX));
    }

    // Horizontal shear effect via rotation/flip fallback if skew isn't exposed on Image
    if (typeof shadow.setSkew === 'function') {
      shadow.setSkew(t.skewX, 0);
    } else {
      shadow.setRotation(t.skewX * -0.18);
    }
  }

  destroy() {
    for (const { shadow } of this.pairs.values()) {
      shadow?.destroy();
    }
    this.pairs.clear();
  }
}
