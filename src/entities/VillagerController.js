import { tileToWorldCenter, worldToTile } from '../core/BlueprintLoader.js';

/**
 * Computes scale multiplier and ground-baseline originY so animated walk frames
 * (which include stride-bobbing padding) render at the exact same visible height
 * and foot baseline as tight-cropped static idle sprites.
 */
export function computeWalkVisualCorrection(frameHeight, meanVisibleHeight, meanBottomY) {
  const fh = Number(frameHeight) || 0;
  const vh = Number(meanVisibleHeight) || 0;
  const by = Number(meanBottomY) || fh;
  if (fh <= 0 || vh <= 0) {
    return { heightScale: 1, originY: 1 };
  }
  const heightScale = Math.max(1.0, Math.min(1.25, fh / vh));
  const originY = Math.max(0.85, Math.min(1.0, by / fh));
  return { heightScale, originY };
}

/**
 * Measures mean visible character height and foot baseline across every frame
 * of a loaded spritesheet image using an offscreen canvas.
 */
export function measureSpritesheetVisualMetrics(sourceImage, frameW, frameH) {
  if (!sourceImage || !frameW || !frameH || typeof document === 'undefined') {
    return { heightScale: 1, originY: 1 };
  }
  const w = sourceImage.width || sourceImage.naturalWidth || 0;
  const h = sourceImage.height || sourceImage.naturalHeight || 0;
  if (w < frameW || h < frameH) {
    return { heightScale: 1, originY: 1 };
  }
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return { heightScale: 1, originY: 1 };
  ctx.drawImage(sourceImage, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);

  const cols = Math.floor(w / frameW);
  const rows = Math.floor(h / frameH);
  let sumVisH = 0;
  let sumBotY = 0;
  let count = 0;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      let minY = frameH;
      let maxY = -1;
      const x0 = c * frameW;
      const y0 = r * frameH;
      for (let fy = 0; fy < frameH; fy += 1) {
        const rowOff = ((y0 + fy) * w + x0) * 4;
        for (let fx = 0; fx < frameW; fx += 1) {
          if (data[rowOff + fx * 4 + 3] > 24) {
            if (fy < minY) minY = fy;
            if (fy > maxY) maxY = fy;
            break;
          }
        }
      }
      if (maxY >= minY) {
        sumVisH += maxY - minY + 1;
        sumBotY += maxY + 1;
        count += 1;
      }
    }
  }

  if (count === 0) return { heightScale: 1, originY: 1 };
  return computeWalkVisualCorrection(frameH, sumVisH / count, sumBotY / count);
}

export class VillagerController {
  constructor({
    config,
    sprite,
    tileSize = 120,
    speed = 92,
    shadowSystem = null,
    rng = Math.random,
    horizontalOnly = false,
    lockedFacing = null,
    hoverConfig = null,
    walkVisualMetrics = null,
  }) {
    this.config = config;
    this.sprite = sprite;
    this.tileSize = tileSize;
    this.speed = speed;
    this.shadowSystem = shadowSystem;
    this.rng = rng;

    this.horizontalOnly = Boolean(horizontalOnly);
    this.lockedFacing = lockedFacing || null;
    this.lockedY = this.horizontalOnly && Number.isFinite(sprite?.y) ? sprite.y : null;

    this.state = 'IDLE';
    this.facing = this.lockedFacing || (this.horizontalOnly ? 'right' : 'front');
    this.talking = false;
    this.idleTimer = 1.5 + rng() * 2.5;
    this.targetWorld = null;
    this.targetTile = null;

    this.baseScaleX = sprite?.scaleX ?? 1;
    this.baseScaleY = sprite?.scaleY ?? 1;
    this.targetDisplayHeight =
      sprite?.displayHeight || (sprite?.height ? sprite.height * this.baseScaleY : 0) || 0;
    this.walkVisualMetrics = walkVisualMetrics || null;
    this.walkBobElapsed = 0;

    this.hoverConfig = hoverConfig
      ? {
          baseLiftPx: hoverConfig.baseLiftPx ?? 20,
          idleBobPx: hoverConfig.idleBobPx ?? 3.5,
          moveBobPx: hoverConfig.moveBobPx ?? 9.0,
          idleBobSpeed: hoverConfig.idleBobSpeed ?? 2.6,
          moveBobSpeed: hoverConfig.moveBobSpeed ?? 7.5,
          idlePitchDeg: hoverConfig.idlePitchDeg ?? 1.0,
          movePitchDeg: hoverConfig.movePitchDeg ?? 2.6,
        }
      : null;
    this.hoverPhase = 0;
    this.hoverLiftPx = this.hoverConfig?.baseLiftPx ?? 0;
    this._hoverAmp = this.hoverConfig?.idleBobPx ?? 0;
    this._hoverPitchAmp = this.hoverConfig?.idlePitchDeg ?? 0;
    if (this.hoverConfig && this.sprite) {
      this.sprite.hoverLiftPx = this.hoverLiftPx;
    }

    const sk = config?.spriteKey || '';
    const animMgr = sprite?.scene?.anims;
    const hasAnim = (k) => Boolean(animMgr?.exists?.(k) || sprite?.anims?.exists?.(k));
    this.hasSheetAnims = Boolean(
      (hasAnim(`${sk}_walk_front`) && hasAnim(`${sk}_idle_front`)) ||
        (hasAnim(`${sk}_walk_left`) && hasAnim(`${sk}_idle_left`)) ||
        (this.lockedFacing && hasAnim(`${sk}_idle_${this.lockedFacing}`)),
    );
    this.dirWalkAnims = {
      front: hasAnim(`${sk}_walk_front`) ? `${sk}_walk_front` : null,
      back: hasAnim(`${sk}_walk_back`) ? `${sk}_walk_back` : null,
      left: hasAnim(`${sk}_walk_left`) ? `${sk}_walk_left` : null,
      right: hasAnim(`${sk}_walk_right`) ? `${sk}_walk_right` : null,
    };
    this.playingDirSheetAnim = false;

    const texMgr = sprite?.scene?.textures;
    const hasTex = (key) => Boolean(texMgr && typeof texMgr.exists === 'function' && texMgr.exists(key));
    this.dirTextures = {
      front: hasTex(sk) ? sk : null,
      back: hasTex(`${sk}_back`) ? `${sk}_back` : null,
      left: hasTex(`${sk}_left`) ? `${sk}_left` : null,
      right: hasTex(`${sk}_right`) ? `${sk}_right` : null,
    };

    this._playAnim('idle', this.facing);
    if (this.hoverConfig) {
      this._applyHoverMotion(0, false);
    }
  }

  setTalking(talking) {
    this.talking = Boolean(talking);
    if (this.talking) {
      this._playAnim('idle', this.facing);
      if (this.hoverConfig) {
        this._applyHoverMotion(0, false);
      } else {
        this._applyMotion(0, false);
      }
    }
  }

  faceToward(targetX, targetY) {
    if (this.lockedFacing) {
      this.facing = this.lockedFacing;
      this._playAnim(this.state === 'WALK' && !this.talking ? 'walk' : 'idle', this.facing);
      return;
    }
    const dx = targetX - this.sprite.x;
    const dy = targetY - this.sprite.y;
    if (this.horizontalOnly) {
      this.facing = dx >= 0 ? 'right' : 'left';
    } else if (Math.abs(dx) > Math.abs(dy)) {
      this.facing = dx >= 0 ? 'right' : 'left';
    } else {
      this.facing = dy >= 0 ? 'front' : 'back';
    }
    this._playAnim(this.state === 'WALK' && !this.talking ? 'walk' : 'idle', this.facing);
  }

  _pickPatrolTarget() {
    const bounds = this.config.patrolBounds;
    if (!bounds) return null;

    const current = worldToTile(this.sprite.x, this.sprite.y, this.tileSize);
    const spanX = Math.max(0, bounds.maxX - bounds.minX);
    const spanY = Math.max(0, bounds.maxY - bounds.minY);
    if (spanX === 0 && spanY === 0) return null;

    const rawX = bounds.minX + Math.floor(this.rng() * (spanX + 1));
    const rawY = bounds.minY + Math.floor(this.rng() * (spanY + 1));
    const tileX = Math.max(bounds.minX, Math.min(bounds.maxX, rawX));
    const tileY = Math.max(bounds.minY, Math.min(bounds.maxY, rawY));

    if (tileX === current.tileX && tileY === current.tileY) {
      return {
        tileX: tileX < bounds.maxX ? tileX + 1 : Math.max(bounds.minX, tileX - 1),
        tileY,
      };
    }
    return { tileX, tileY };
  }

  _syncDisplayScale() {
    if (!this.targetDisplayHeight || !this.sprite) return;
    const frameH = this.sprite.frame?.height || this.sprite.height || 0;
    if (frameH > 0) {
      const useWalkMetrics = Boolean(this.playingDirSheetAnim && this.walkVisualMetrics);
      const heightScale = useWalkMetrics ? (this.walkVisualMetrics.heightScale ?? 1) : 1;
      const s = (this.targetDisplayHeight * heightScale) / frameH;
      this.baseScaleX = s;
      this.baseScaleY = s;
      if (typeof this.sprite.setScale === 'function') {
        this.sprite.setScale(s, s);
      }
      if (!this.hoverConfig && typeof this.sprite.setOrigin === 'function') {
        this.sprite.setOrigin(0.5, useWalkMetrics ? (this.walkVisualMetrics.originY ?? 1) : 1);
      }
    }
  }

  _applyHoverMotion(dtSeconds, moving) {
    if (!this.hoverConfig || !this.sprite) return;
    const cfg = this.hoverConfig;
    this.hoverPhase += dtSeconds * (moving ? cfg.moveBobSpeed : cfg.idleBobSpeed);
    const blend = Math.min(1, Math.max(0, dtSeconds * 8));
    const targetAmp = moving ? cfg.moveBobPx : cfg.idleBobPx;
    const targetPitch = moving ? cfg.movePitchDeg : cfg.idlePitchDeg;
    this._hoverAmp += (targetAmp - this._hoverAmp) * blend;
    this._hoverPitchAmp += (targetPitch - this._hoverPitchAmp) * blend;

    const liftPx = cfg.baseLiftPx + Math.sin(this.hoverPhase) * this._hoverAmp;
    const dirSign = this.facing === 'right' ? -1 : 1;
    const pitchDeg = Math.cos(this.hoverPhase) * this._hoverPitchAmp * dirSign;

    this.hoverLiftPx = liftPx;
    this.sprite.hoverLiftPx = liftPx;

    const dispH = this.targetDisplayHeight || this.sprite.displayHeight || 160;
    if (typeof this.sprite.setOrigin === 'function') {
      this.sprite.setOrigin(0.5, 1 + liftPx / dispH);
    }
    if (typeof this.sprite.setAngle === 'function') {
      this.sprite.setAngle(pitchDeg);
    }
  }

  _applyMotion(dtSeconds, moving) {
    if (this.hasSheetAnims || this.playingDirSheetAnim || !this.sprite) return;
    if (!moving) {
      this.walkBobElapsed = 0;
      if (typeof this.sprite.setAngle === 'function') this.sprite.setAngle(0);
      if (typeof this.sprite.setScale === 'function') {
        this.sprite.setScale(this.baseScaleX, this.baseScaleY);
      }
      return;
    }
    this.walkBobElapsed += dtSeconds * 9.5;
    const sway = Math.sin(this.walkBobElapsed);
    const hop = Math.abs(sway);
    if (typeof this.sprite.setAngle === 'function') {
      this.sprite.setAngle(sway * 3.0);
    }
    if (typeof this.sprite.setScale === 'function') {
      this.sprite.setScale(this.baseScaleX * (1 - hop * 0.025), this.baseScaleY * (1 + hop * 0.038));
    }
  }

  stepState(dtSeconds) {
    const applyStepMotion = (moving) => {
      if (this.hoverConfig) {
        this._applyHoverMotion(dtSeconds, moving);
      } else {
        this._applyMotion(dtSeconds, moving);
      }
    };

    if (this.talking) {
      this._playAnim('idle', this.facing);
      applyStepMotion(false);
      this.shadowSystem?.syncShadow(this.sprite, 0);
      return this.state;
    }

    if (this.state === 'IDLE') {
      this.idleTimer -= dtSeconds;
      if (this.idleTimer <= 0) {
        const nextTile = this._pickPatrolTarget();
        if (nextTile) {
          this.targetTile = nextTile;
          this.targetWorld = tileToWorldCenter(nextTile.tileX, nextTile.tileY, this.tileSize);
          if (this.horizontalOnly && this.lockedY !== null) {
            this.targetWorld.y = this.lockedY;
          }
          this.state = 'WALK';
        } else {
          this.idleTimer = 2 + this.rng() * 3;
        }
      }
      this._playAnim('idle', this.facing);
      applyStepMotion(false);
    } else if (this.state === 'WALK' && this.targetWorld) {
      const dx = this.targetWorld.x - this.sprite.x;
      const dy = this.horizontalOnly ? 0 : this.targetWorld.y - this.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 6) {
        this.sprite.x = this.targetWorld.x;
        this.sprite.y = this.horizontalOnly && this.lockedY !== null ? this.lockedY : this.targetWorld.y;
        this.targetWorld = null;
        this.targetTile = null;
        this.state = 'IDLE';
        this.idleTimer = 2 + this.rng() * 3;
        this._playAnim('idle', this.facing);
        applyStepMotion(false);
      } else {
        const step = Math.min(dist, this.speed * dtSeconds);
        const vx = dx / dist;
        const vy = this.horizontalOnly ? 0 : dy / dist;
        this.sprite.x += vx * step;
        if (this.horizontalOnly) {
          if (this.lockedY !== null) this.sprite.y = this.lockedY;
          this.facing = dx >= 0 ? 'right' : 'left';
        } else {
          this.sprite.y += vy * step;
          this.facing = Math.abs(vx) > Math.abs(vy) ? (vx >= 0 ? 'right' : 'left') : vy >= 0 ? 'front' : 'back';
        }
        this._playAnim('walk', this.facing);
        applyStepMotion(true);
      }
    }

    this.sprite.setDepth?.(this.sprite.y);
    this.shadowSystem?.syncShadow(this.sprite, 0);
    return this.state;
  }

  _playAnim(mode, dir) {
    if (!this.sprite) return;
    if (this.hasSheetAnims && this.sprite.anims) {
      const key = `${this.config.spriteKey}_${mode}_${dir}`;
      if (this.sprite.anims.currentAnim?.key !== key) {
        this.sprite.anims.play(key, true);
      }
      this._syncDisplayScale();
      if (typeof this.sprite.setFlipX === 'function') {
        this.sprite.setFlipX(false);
      }
      return;
    }

    const dirWalkKey = mode === 'walk' ? this.dirWalkAnims?.[dir] : null;
    if (dirWalkKey && this.sprite.anims) {
      if (this.sprite.anims.currentAnim?.key !== dirWalkKey || !this.playingDirSheetAnim) {
        this.sprite.anims.play(dirWalkKey, true);
      }
      this.playingDirSheetAnim = true;
      if (typeof this.sprite.setAngle === 'function') {
        this.sprite.setAngle(0);
      }
      this._syncDisplayScale();
      if (typeof this.sprite.setFlipX === 'function') {
        this.sprite.setFlipX(false);
      }
      return;
    }

    if (this.playingDirSheetAnim) {
      this.sprite.anims?.stop?.();
      this.playingDirSheetAnim = false;
    }

    const dirKey = this.dirTextures?.[dir];
    if (dirKey && typeof this.sprite.setTexture === 'function') {
      if (this.sprite.texture?.key !== dirKey) {
        this.sprite.setTexture(dirKey);
      }
      this._syncDisplayScale();
      if (typeof this.sprite.setFlipX === 'function') {
        this.sprite.setFlipX(false);
      }
      return;
    }

    if (dir === 'left' && typeof this.sprite.setFlipX === 'function') {
      this.sprite.setFlipX(true);
    } else if (dir === 'right' && typeof this.sprite.setFlipX === 'function') {
      this.sprite.setFlipX(false);
    }
  }
}
