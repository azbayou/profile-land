import Phaser from 'phaser';

export class VineCurtainScene extends Phaser.Scene {
  constructor() {
    super('VineCurtainScene');
  }

  create() {
    const { width, height } = this.scale;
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

    this.hasOpened = false;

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
    });
  }

  _openCurtains() {
    if (this.hasOpened) return;
    this.hasOpened = true;

    const { width } = this.scale;
    const halfW = Math.ceil(width / 2) + 40;

    // Start nature-themed BGM as the hanging vines part
    this.registry.get('audioManager')?.startBgm();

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
  }
}
