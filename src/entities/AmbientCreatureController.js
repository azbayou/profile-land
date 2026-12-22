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
    let altitude = 0;
    if (this.config.type === 'spirit') {
      const wave = Math.sin(this.elapsed * 2.5);
      this.sprite.y = this.baseY + wave * 8;
      altitude = 0.15 + (1 - wave) * 0.12;
    }
    this.sprite.setDepth?.(this.baseY + (this.config.depthOffset || 0));
    this.shadowSystem?.syncShadow(this.sprite, altitude);
  }
}
