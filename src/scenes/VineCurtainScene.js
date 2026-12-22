import Phaser from 'phaser';
import { computeFrondCurtainLayout } from '../core/viewport.js';

const FROND_KEYS = ['curtain_frond_1', 'curtain_frond_2', 'curtain_frond_3'];

export class VineCurtainScene extends Phaser.Scene {
  constructor() {
    super('VineCurtainScene');
  }

  create() {
    const { width, height } = this.scale;
    this.hasOpened = false;
    this.usingFronds = FROND_KEYS.every((k) => this.textures.exists(k));
    this.fronds = [];
    this.idleTweens = [];

    if (this.usingFronds) {
      this._ensureLeafParticleTexture();
      // Deep canopy backing so zero village gaps peek through at t = 0
      this.backing = this.add
        .rectangle(width / 2, height / 2, width + 40, height + 40, 0x2b4425, 0.94)
        .setDepth(90);

      const layout = computeFrondCurtainLayout(width, height);
      for (const spec of layout) {
        const img = this.add
          .image(spec.startX, spec.startY, spec.textureKey)
          .setOrigin(spec.originX, spec.originY)
          .setFlipX(Boolean(spec.flipX))
          .setAngle(spec.startAngle)
          .setTint(spec.tint)
          .setDepth(spec.depth);

        const maxSide = Math.max(img.width || 1, img.height || 1);
        const fitScale = spec.targetPx / maxSide;
        img.setScale(fitScale * spec.startScale);

        // Subtle organic rustle while waiting for village:ready
        const breath = this.tweens.add({
          targets: img,
          angle: spec.startAngle + (spec.flipX ? -1.4 : 1.4),
          duration: 620,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
        this.idleTweens.push(breath);
        this.fronds.push({ img, spec, fitScale });
      }
    } else {
      // Fallback to split hanging curtain if frond sprites are missing
      const halfW = Math.ceil(width / 2) + 8;
      this.leftHalf = this.add
        .image(0, 0, 'vine_curtain_left')
        .setOrigin(0, 0)
        .setDisplaySize(halfW, height)
        .setDepth(100);
      this.rightHalf = this.add
        .image(width, 0, 'vine_curtain_right')
        .setOrigin(1, 0)
        .setDisplaySize(halfW, height)
        .setDepth(100);
    }

    this.onVillageReady = () => {
      this._openCurtains();
    };
    this.game.events.once('village:ready', this.onVillageReady);

    // Safety fallback in case ready fired right before listener attached
    this.time.delayedCall(250, () => {
      if (!this.hasOpened && this.scene.isActive('VillageScene')) {
        this._openCurtains();
      }
    });

    this.events.once('shutdown', () => {
      this.game.events.off('village:ready', this.onVillageReady);
      for (const tw of this.idleTweens) {
        tw?.stop();
      }
      this.idleTweens = [];
    });
  }

  _ensureLeafParticleTexture() {
    if (this.textures.exists('curtain_leaf_particle')) return;
    const canvas = document.createElement('canvas');
    canvas.width = 24;
    canvas.height = 24;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.translate(12, 12);
    ctx.rotate(-0.4);
    ctx.fillStyle = '#89b457';
    ctx.strokeStyle = '#2f2014';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 8, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(6, 0);
    ctx.stroke();
    ctx.restore();
    this.textures.addCanvas('curtain_leaf_particle', canvas);
  }

  _spawnDriftingLeaves(width, height) {
    if (!this.textures.exists('curtain_leaf_particle')) return;
    const cx = width / 2;
    const cy = height / 2;
    const count = 8;
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + (i % 2 === 0 ? 0.25 : -0.18);
      const dist = Math.hypot(width, height) * 0.42 + (i % 3) * 60;
      const leaf = this.add
        .image(cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 40, 'curtain_leaf_particle')
        .setDepth(104)
        .setScale(0.9 + (i % 3) * 0.32)
        .setAngle((i * 47) % 360)
        .setAlpha(0.95);

      this.tweens.add({
        targets: leaf,
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist + 40,
        angle: leaf.angle + (i % 2 === 0 ? 190 : -190),
        alpha: 0,
        delay: 60 + i * 35,
        duration: 850 + (i % 3) * 110,
        ease: 'Sine.easeOut',
        onComplete: () => leaf.destroy(),
      });
    }
  }

  _openCurtains() {
    if (this.hasOpened) return;
    this.hasOpened = true;

    const { width, height } = this.scale;
    // Start nature-themed BGM as the bushes part
    this.registry.get('audioManager')?.startBgm();

    if (!this.usingFronds) {
      const halfW = Math.ceil(width / 2) + 40;
      this.tweens.add({
        targets: this.leftHalf,
        x: -halfW,
        duration: 1050,
        ease: 'Cubic.easeInOut',
      });
      this.tweens.add({
        targets: this.rightHalf,
        x: width + halfW,
        duration: 1050,
        ease: 'Cubic.easeInOut',
        onComplete: () => {
          this.scene.stop('VineCurtainScene');
        },
      });
      return;
    }

    // Stop closed-state rustle before sweeping outward
    for (const tw of this.idleTweens) {
      tw?.stop();
    }
    this.idleTweens = [];

    // Brief anticipation beat, then sweep all fronds outward in staggered waves
    this.time.delayedCall(100, () => {
      if (this.backing) {
        this.tweens.add({
          targets: this.backing,
          alpha: 0,
          delay: 60,
          duration: 360,
          ease: 'Sine.easeOut',
        });
      }

      this._spawnDriftingLeaves(width, height);

      let maxFinishMs = 0;
      for (const { img, spec, fitScale } of this.fronds) {
        maxFinishMs = Math.max(maxFinishMs, spec.delayMs + spec.durationMs);
        this.tweens.add({
          targets: img,
          x: spec.endX,
          y: spec.endY,
          angle: spec.endAngle,
          scale: fitScale * spec.endScale,
          delay: spec.delayMs,
          duration: spec.durationMs,
          ease: 'Cubic.easeInOut',
        });
      }

      this.time.delayedCall(maxFinishMs + 60, () => {
        this.scene.stop('VineCurtainScene');
      });
    });
  }
}
