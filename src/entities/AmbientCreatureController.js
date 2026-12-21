export class AmbientCreatureController {
  constructor({ config, sprite, shadowSystem = null, phaseOffset = 0 }) {
    this.config = config;
    this.sprite = sprite;
    this.shadowSystem = shadowSystem;
    this.baseY = sprite.y;
    this.elapsed = phaseOffset;

    const idleKey = `${config.spriteKey}_idle`;
    if (sprite.anims && sprite.anims.exists?.(idleKey)) {
      sprite.anims.play(idleKey, true);
    } else if (sprite.anims?.play) {
      sprite.anims.play(idleKey, true);
    }
  }

  update(dtSeconds) {
    this.elapsed += dtSeconds;
    if (this.config.type === 'spirit') {
      this.sprite.y = this.baseY + Math.sin(this.elapsed * 2.2) * 5;
    }
    this.sprite.setDepth?.(this.baseY);
    this.shadowSystem?.syncShadow(this.sprite, 0);
  }
}
