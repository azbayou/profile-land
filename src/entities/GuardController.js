export class GuardController {
  constructor({ config, sprite, shadowSystem = null }) {
    this.config = config;
    this.sprite = sprite;
    this.shadowSystem = shadowSystem;
    this.baseX = sprite.x;
    this.baseY = sprite.y;
    this.baseScaleX = sprite.scaleX ?? 1;
    this.baseScaleY = sprite.scaleY ?? 1;
    this.talking = false;

    this.sprite.setDepth?.(this.baseY);
    this.shadowSystem?.syncShadow(this.sprite, 0);
  }

  setTalking(talking) {
    this.talking = Boolean(talking);
  }

  faceToward() {
    // Guards remain completely stationary in idle pose.
  }

  update() {
    // Stationary guard: keep exact position, scale, and shadow fixed (no bobbing or movement).
  }
}
