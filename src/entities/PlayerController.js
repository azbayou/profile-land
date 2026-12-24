import { tileToWorldCenter, worldToTile } from '../core/BlueprintLoader.js';

export function computeHoverState(elapsed = 0, moving = false, config = {}) {
  const baseLiftPx = config.baseLiftPx ?? 20;
  const idleBobPx = config.idleBobPx ?? 3.5;
  const moveBobPx = config.moveBobPx ?? 9.0;
  const idlePitchDeg = config.idlePitchDeg ?? 1.0;
  const movePitchDeg = config.movePitchDeg ?? 2.6;
  const bobAmp = moving ? moveBobPx : idleBobPx;
  const pitchAmp = moving ? movePitchDeg : idlePitchDeg;
  return {
    liftPx: baseLiftPx + Math.sin(elapsed) * bobAmp,
    pitchDeg: Math.cos(elapsed) * pitchAmp,
  };
}

export class PlayerController {
  constructor({
    sprite,
    spriteKey,
    walkableGrid,
    tileSize = 120,
    speed = 260,
    audioManager = null,
    shadowSystem = null,
    onAutoWalkCancel = null,
    hoverConfig = null,
  }) {
    this.sprite = sprite;
    this.spriteKey = spriteKey;
    this.walkableGrid = walkableGrid;
    this.tileSize = tileSize;
    this.speed = speed;
    this.audioManager = audioManager;
    this.shadowSystem = shadowSystem;
    this.onAutoWalkCancel = onAutoWalkCancel;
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

    this.facing = 'front';
    this.waypoints = [];
    this.onArrive = null;
    this.footstepTimer = 0;

    this.baseScaleX = sprite?.scaleX ?? 1;
    this.baseScaleY = sprite?.scaleY ?? 1;
    this.targetDisplayHeight =
      sprite?.displayHeight || (sprite?.height ? sprite.height * this.baseScaleY : 0) || 0;
    this.walkBobElapsed = 0;
    this.playingDirSheetAnim = false;
    const animMgr = sprite?.scene?.anims;
    const hasAnim = (k) =>
      Boolean(animMgr?.exists?.(k) || sprite?.anims?.exists?.(k));
    this.hasSheetAnims = Boolean(
      hasAnim(`${spriteKey}_walk_front`) && hasAnim(`${spriteKey}_idle_front`),
    );

    // Optional dedicated 4-directional static image textures (e.g. player_2_back/left/right)
    const texMgr = sprite?.scene?.textures;
    const hasTex = (key) => Boolean(texMgr && typeof texMgr.exists === 'function' && texMgr.exists(key));
    this.dirTextures = {
      front: hasTex(spriteKey) ? spriteKey : null,
      back: hasTex(`${spriteKey}_back`) ? `${spriteKey}_back` : null,
      left: hasTex(`${spriteKey}_left`) ? `${spriteKey}_left` : null,
      right: hasTex(`${spriteKey}_right`) ? `${spriteKey}_right` : null,
    };
    this.dirTextures.climb = hasTex(`${spriteKey}_climb`)
      ? `${spriteKey}_climb`
      : this.dirTextures.back;

    this.dirWalkAnims = {
      front: hasAnim(`${spriteKey}_walk_front`) ? `${spriteKey}_walk_front` : null,
      back: hasAnim(`${spriteKey}_walk_back`) ? `${spriteKey}_walk_back` : null,
      left: hasAnim(`${spriteKey}_walk_left`) ? `${spriteKey}_walk_left` : null,
      right: hasAnim(`${spriteKey}_walk_right`) ? `${spriteKey}_walk_right` : null,
      climb: hasAnim(`${spriteKey}_walk_climb`) ? `${spriteKey}_walk_climb` : null,
    };

    this.climbing = false;
    this.climbStartY = 0;
    this.climbTargetY = 0;
    this.climbProgress = 0;
    this.climbDepth = null;
    this.onClimbComplete = null;

    this._playAnim('idle', this.facing);
  }

  setAutoWalkPath(waypoints, onArrive = null) {
    if (this.climbing) return;
    this.waypoints = Array.isArray(waypoints) ? waypoints.slice() : [];
    this.onArrive = onArrive;
    if (this.waypoints.length === 0 && typeof onArrive === 'function') {
      this.onArrive = null;
      onArrive();
    }
  }

  cancelAutoWalk(notify = false) {
    const hadPath = this.waypoints.length > 0;
    this.waypoints = [];
    this.onArrive = null;
    if (hadPath && notify && typeof this.onAutoWalkCancel === 'function') {
      this.onAutoWalkCancel();
    }
  }

  isAutoWalking() {
    return this.waypoints.length > 0;
  }

  startClimbExit(targetX, targetY, onComplete = null, climbDepth = null) {
    this.cancelAutoWalk(false);
    this.climbing = true;
    this.sprite.x = targetX;
    this.climbStartY = this.sprite.y;
    this.climbTargetY = targetY;
    this.climbProgress = 0;
    this.climbDepth = Number.isFinite(climbDepth) ? climbDepth : null;
    this.onClimbComplete = onComplete;
    this.facing = 'climb';
    this._playAnim('walk', 'climb');
    if (this.climbDepth !== null) {
      this.sprite.setDepth?.(this.climbDepth);
    }
  }

  _canWalkAt(x, y) {
    const { tileX, tileY } = worldToTile(x, y, this.tileSize);
    if (tileY < 0 || tileX < 0 || tileY >= this.walkableGrid.length || tileX >= this.walkableGrid[0].length) {
      return false;
    }
    return this.walkableGrid[tileY][tileX] === 0;
  }

  _directionFromVector(dx, dy) {
    if (Math.abs(dx) > Math.abs(dy)) {
      return dx >= 0 ? 'right' : 'left';
    }
    return dy >= 0 ? 'front' : 'back';
  }

  _syncDisplayScale() {
    if (!this.targetDisplayHeight || !this.sprite) return;
    const frameH = this.sprite.frame?.height || this.sprite.height || 0;
    if (frameH > 0) {
      const s = this.targetDisplayHeight / frameH;
      this.baseScaleX = s;
      this.baseScaleY = s;
      if (typeof this.sprite.setScale === 'function') {
        this.sprite.setScale(s, s);
      }
    }
  }

  _playAnim(mode, dir) {
    if (!this.sprite) return;
    if (this.hasSheetAnims && this.sprite.anims) {
      const key = `${this.spriteKey}_${mode}_${dir}`;
      if (this.sprite.anims.currentAnim?.key !== key) {
        this.sprite.anims.play(key, true);
      }
      this._syncDisplayScale();
      if (typeof this.sprite.setFlipX === 'function') {
        this.sprite.setFlipX(false);
      }
      this.playingDirSheetAnim = true;
      return;
    }

    // Per-direction animated walk spritesheet (e.g. player_1_walk_front, player_2_walk_front)
    const walkAnimKey = mode === 'walk' ? this.dirWalkAnims?.[dir] : null;
    if (walkAnimKey && this.sprite.anims?.play) {
      if (this.sprite.anims.currentAnim?.key !== walkAnimKey || !this.sprite.anims.isPlaying) {
        this.sprite.anims.play(walkAnimKey, true);
      }
      if (typeof this.sprite.setFlipX === 'function') {
        this.sprite.setFlipX(false);
      }
      if (typeof this.sprite.setAngle === 'function') {
        this.sprite.setAngle(0);
      }
      this.playingDirSheetAnim = true;
      this._syncDisplayScale();
      return;
    }

    if (this.playingDirSheetAnim) {
      this.sprite.anims?.stop?.();
      this.playingDirSheetAnim = false;
    }

    // Dedicated directional static images (front/back/left/right/climb) — never mirror them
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

    // Single-frame .webp fallback: flip horizontally on left/right
    if (dir === 'left' && typeof this.sprite.setFlipX === 'function') {
      this.sprite.setFlipX(true);
    } else if (dir === 'right' && typeof this.sprite.setFlipX === 'function') {
      this.sprite.setFlipX(false);
    }
  }

  _applyHoverMotion(dtSeconds, moving, climbing = false) {
    if (!this.hoverConfig || !this.sprite) return;
    const cfg = this.hoverConfig;
    const active = moving || climbing;
    this.hoverPhase += dtSeconds * (active ? cfg.moveBobSpeed : cfg.idleBobSpeed);
    const blend = Math.min(1, Math.max(0, dtSeconds * 8));
    const targetAmp = active ? cfg.moveBobPx : cfg.idleBobPx;
    const targetPitch = active ? cfg.movePitchDeg : cfg.idlePitchDeg;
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

  _applySingleFrameMotion(dtSeconds, moving, climbing = false) {
    if (this.hasSheetAnims || this.playingDirSheetAnim || !this.sprite) return;
    if (!moving && !climbing) {
      this.walkBobElapsed = 0;
      if (typeof this.sprite.setAngle === 'function') this.sprite.setAngle(0);
      if (typeof this.sprite.setScale === 'function') {
        this.sprite.setScale(this.baseScaleX, this.baseScaleY);
      }
      return;
    }

    this.walkBobElapsed += dtSeconds * (climbing ? 10 : 12);
    const sway = Math.sin(this.walkBobElapsed);
    const hop = Math.abs(sway);
    if (typeof this.sprite.setAngle === 'function') {
      this.sprite.setAngle(sway * (climbing ? 5.5 : 3.5));
    }
    if (typeof this.sprite.setScale === 'function') {
      this.sprite.setScale(this.baseScaleX * (1 - hop * 0.03), this.baseScaleY * (1 + hop * 0.045));
    }
  }

  update(dtSeconds, inputVector = { x: 0, y: 0 }, isPaused = false) {
    if (!this.sprite) return;

    if (this.climbing) {
      const climbSpeed = 135;
      this.sprite.y -= climbSpeed * dtSeconds;
      const totalDist = Math.max(1, this.climbStartY - this.climbTargetY);
      this.climbProgress = Math.max(0, Math.min(1, (this.climbStartY - this.sprite.y) / totalDist));
      this._applySingleFrameMotion(dtSeconds, false, true);
      this._applyHoverMotion(dtSeconds, false, true);
      this.sprite.setDepth?.(this.climbDepth !== null ? this.climbDepth : this.sprite.y);
      this.shadowSystem?.syncShadow(this.sprite, this.climbProgress);

      if (this.sprite.y <= this.climbTargetY) {
        const done = this.onClimbComplete;
        this.onClimbComplete = null;
        this.climbing = false;
        this._applySingleFrameMotion(dtSeconds, false, false);
        this._applyHoverMotion(dtSeconds, false, false);
        if (typeof done === 'function') done();
      }
      return;
    }

    if (isPaused) {
      this._playAnim('idle', this.facing);
      this._applySingleFrameMotion(dtSeconds, false, false);
      this._applyHoverMotion(dtSeconds, false, false);
      this.shadowSystem?.syncShadow(this.sprite, 0);
      return;
    }

    const inputMag = Math.hypot(inputVector.x || 0, inputVector.y || 0);
    let isMoving = false;
    if (inputMag > 0.08) {
      isMoving = true;
      // Manual input immediately cancels auto-walk
      if (this.isAutoWalking()) {
        this.cancelAutoWalk(true);
      }
      const nx = (inputVector.x || 0) / Math.max(1, inputMag);
      const ny = (inputVector.y || 0) / Math.max(1, inputMag);
      const nextX = this.sprite.x + nx * this.speed * dtSeconds;
      const nextY = this.sprite.y + ny * this.speed * dtSeconds;

      // Axis-separated sliding collision
      if (this._canWalkAt(nextX, this.sprite.y)) {
        this.sprite.x = nextX;
      }
      if (this._canWalkAt(this.sprite.x, nextY)) {
        this.sprite.y = nextY;
      }

      this.facing = this._directionFromVector(nx, ny);
      this._playAnim('walk', this.facing);
      this._applySingleFrameMotion(dtSeconds, true, false);
      this.footstepTimer -= dtSeconds;
      if (this.footstepTimer <= 0) {
        this.audioManager?.playSfx('footstep');
        this.footstepTimer = 0.28;
      }
    } else if (this.isAutoWalking()) {
      const targetTile = this.waypoints[0];
      const target = tileToWorldCenter(targetTile.tileX, targetTile.tileY, this.tileSize);
      const dx = target.x - this.sprite.x;
      const dy = target.y - this.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 10) {
        this.sprite.x = target.x;
        this.sprite.y = target.y;
        this.waypoints.shift();
        if (this.waypoints.length === 0) {
          const cb = this.onArrive;
          this.onArrive = null;
          this._playAnim('idle', this.facing);
          this._applySingleFrameMotion(dtSeconds, false, false);
          if (typeof cb === 'function') cb();
        }
      } else {
        isMoving = true;
        const step = Math.min(dist, this.speed * dtSeconds);
        const vx = dx / dist;
        const vy = dy / dist;
        this.sprite.x += vx * step;
        this.sprite.y += vy * step;
        this.facing = this._directionFromVector(vx, vy);
        this._playAnim('walk', this.facing);
        this._applySingleFrameMotion(dtSeconds, true, false);

        this.footstepTimer -= dtSeconds;
        if (this.footstepTimer <= 0) {
          this.audioManager?.playSfx('footstep');
          this.footstepTimer = 0.28;
        }
      }
    } else {
      this._playAnim('idle', this.facing);
      this._applySingleFrameMotion(dtSeconds, false, false);
      this.footstepTimer = 0;
    }

    this._applyHoverMotion(dtSeconds, isMoving, false);
    this.sprite.setDepth?.(this.sprite.y);
    this.shadowSystem?.syncShadow(this.sprite, 0);
  }
}
