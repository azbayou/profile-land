import { LIGHT_CONFIG } from '../config/lightConfig.js';

/**
 * Computes consistent bottom-right silhouette shadow transform from an entity's sprite state.
 */
export function computeShadowTransform(spriteState, config = LIGHT_CONFIG, climbProgress = 0) {
  const progress = Math.max(0, Math.min(1, Number(climbProgress) || 0));
  const dropOffsetY = progress * 48;
  const fadeFactor = Math.max(0.15, 1 - progress * 0.78);
  const scaleX = spriteState.scaleX ?? 1;
  const baseScaleY = spriteState.scaleY ?? 1;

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
 * Manages shape-following silhouette shadow sprites paired with main map sprites.
 * Uses ground-baseline origin (0.5, 1) and renders on a dedicated layer below Y-sorted entities.
 */
export class ShadowSystem {
  constructor(scene, config = LIGHT_CONFIG) {
    this.scene = scene;
    this.config = config;
    this.pairs = new Map();
  }

  attachShadow(sprite, layerDepth = 10) {
    if (!sprite || !sprite.texture) return null;
    const frameName = sprite.frame?.name;
    const shadow = this.scene.add.image(sprite.x, sprite.y, sprite.texture.key, frameName);
    shadow.setOrigin(sprite.originX ?? 0.5, sprite.originY ?? 1);
    shadow.setTint(this.config.tint);
    shadow.setDepth(layerDepth);
    shadow.setDisplaySize(sprite.displayWidth, sprite.displayHeight);
    shadow.scaleY = shadow.scaleY * this.config.scaleY;

    const meta = {
      shadow,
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
