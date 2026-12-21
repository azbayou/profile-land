export class GuardController {
  constructor({ config, sprite, shadowSystem = null, phaseOffset = 0 }) {
    this.config = config;
    this.sprite = sprite;
    this.shadowSystem = shadowSystem;
    this.baseY = sprite.y;
    this.baseScaleX = sprite.scaleX ?? 1;
    this.baseScaleY = sprite.scaleY ?? 1;
    this.elapsed = phaseOffset;
    this.talking = false;
  }

  setTalking(talking) {
    this.talking = Boolean(talking);
  }

  faceToward() {
    // Guards use front-facing static sprites; keep facing forward while breathing gently.
  }

  update(dtSeconds) {
    this.elapsed += dtSeconds;
    const breath = Math.sin(this.elapsed * 2.4);
    const scaleYFactor = 1 + breath * 0.032;
    const scaleXFactor = 1 - breath * 0.015;
    const bobOffset = breath * 1.5;

    this.sprite.y = this.baseY + bobOffset;
    if (typeof this.sprite.setScale === 'function') {
      this.sprite.setScale(this.baseScaleX * scaleXFactor, this.baseScaleY * scaleYFactor);
    }
    this.sprite.setDepth?.(this.baseY);
    this.shadowSystem?.syncShadow(this.sprite, 0);
  }
}
