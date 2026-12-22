export class AmbientCreatureController {
  constructor({ config, sprite, shadowSystem = null, phaseOffset = 0 }) {
    this.config = config;
    this.sprite = sprite;
    this.shadowSystem = shadowSystem;
    this.baseY = sprite.y;
    this.baseScaleX = sprite.scaleX ?? 1;
    this.baseScaleY = sprite.scaleY ?? 1;
    this.elapsed = phaseOffset;

    const idleKey = `${config.spriteKey}_idle`;
    const hasAnim = Boolean(
      sprite.scene?.anims?.exists?.(idleKey) || sprite.anims?.exists?.(idleKey),
    );
    this.hasIdleAnim = hasAnim;
    if (hasAnim && sprite.anims?.play) {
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
    } else if (this.config.type === 'monster' && this.config.flies) {
      const wave = Math.sin(this.elapsed * 2.1);
      this.sprite.y = this.baseY + wave * 10;
      altitude = 0.18 + (1 - wave) * 0.14;
    } else if (this.config.type === 'monster' && !this.hasIdleAnim) {
      const breath = Math.sin(this.elapsed * 2.1);
      this.sprite.setScale?.(
        this.baseScaleX * (1 + breath * 0.025),
        this.baseScaleY * (1 - breath * 0.03),
      );
    }
    this.sprite.setDepth?.(this.baseY + (this.config.depthOffset || 0));
    this.shadowSystem?.syncShadow(this.sprite, altitude);
  }
}
