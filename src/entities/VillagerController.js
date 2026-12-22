import { tileToWorldCenter, worldToTile } from '../core/BlueprintLoader.js';

export class VillagerController {
  constructor({
    config,
    sprite,
    tileSize = 120,
    speed = 92,
    shadowSystem = null,
    rng = Math.random,
  }) {
    this.config = config;
    this.sprite = sprite;
    this.tileSize = tileSize;
    this.speed = speed;
    this.shadowSystem = shadowSystem;
    this.rng = rng;

    this.state = 'IDLE';
    this.facing = 'front';
    this.talking = false;
    this.idleTimer = 1.5 + rng() * 2.5;
    this.targetWorld = null;
    this.targetTile = null;

    this.baseScaleX = sprite?.scaleX ?? 1;
    this.baseScaleY = sprite?.scaleY ?? 1;
    this.walkBobElapsed = 0;

    const sk = config?.spriteKey || '';
    this.hasSheetAnims = Boolean(
      sprite?.anims &&
        typeof sprite.anims.exists === 'function' &&
        sprite.anims.exists(`${sk}_walk_front`),
    );

    const texMgr = sprite?.scene?.textures;
    const hasTex = (key) => Boolean(texMgr && typeof texMgr.exists === 'function' && texMgr.exists(key));
    this.dirTextures = {
      front: hasTex(sk) ? sk : null,
      back: hasTex(`${sk}_back`) ? `${sk}_back` : null,
      left: hasTex(`${sk}_left`) ? `${sk}_left` : null,
      right: hasTex(`${sk}_right`) ? `${sk}_right` : null,
    };

    this._playAnim('idle', this.facing);
  }

  setTalking(talking) {
    this.talking = Boolean(talking);
    if (this.talking) {
      this._playAnim('idle', this.facing);
      this._applyMotion(0, false);
    }
  }

  faceToward(targetX, targetY) {
    const dx = targetX - this.sprite.x;
    const dy = targetY - this.sprite.y;
    if (Math.abs(dx) > Math.abs(dy)) {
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

  _applyMotion(dtSeconds, moving) {
    if (this.hasSheetAnims || !this.sprite) return;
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
    if (this.talking) {
      this._playAnim('idle', this.facing);
      this._applyMotion(dtSeconds, false);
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
          this.state = 'WALK';
        } else {
          this.idleTimer = 2 + this.rng() * 3;
        }
      }
      this._playAnim('idle', this.facing);
      this._applyMotion(dtSeconds, false);
    } else if (this.state === 'WALK' && this.targetWorld) {
      const dx = this.targetWorld.x - this.sprite.x;
      const dy = this.targetWorld.y - this.sprite.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= 6) {
        this.sprite.x = this.targetWorld.x;
        this.sprite.y = this.targetWorld.y;
        this.targetWorld = null;
        this.targetTile = null;
        this.state = 'IDLE';
        this.idleTimer = 2 + this.rng() * 3;
        this._playAnim('idle', this.facing);
        this._applyMotion(dtSeconds, false);
      } else {
        const step = Math.min(dist, this.speed * dtSeconds);
        const vx = dx / dist;
        const vy = dy / dist;
        this.sprite.x += vx * step;
        this.sprite.y += vy * step;
        this.facing = Math.abs(vx) > Math.abs(vy) ? (vx >= 0 ? 'right' : 'left') : vy >= 0 ? 'front' : 'back';
        this._playAnim('walk', this.facing);
        this._applyMotion(dtSeconds, true);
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
      return;
    }

    const dirKey = this.dirTextures?.[dir];
    if (dirKey && typeof this.sprite.setTexture === 'function') {
      if (this.sprite.texture?.key !== dirKey) {
        this.sprite.setTexture(dirKey);
      }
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
