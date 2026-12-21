import Phaser from 'phaser';
import { SOCIAL_LINKS } from '../core/PortfolioDataService.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super('TitleScene');
  }

  create() {
    this.elements = [];
    this._buildLayout();

    this.onResize = () => {
      this._clearLayout();
      this._buildLayout();
    };
    this.scale.on('resize', this.onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize);
    });
  }

  _clearLayout() {
    for (const el of this.elements) {
      el?.destroy();
    }
    this.elements = [];
  }

  _buildLayout() {
    const { width, height } = this.scale;
    const cx = width / 2;
    const cy = height / 2;

    // Seamless warm parchment backdrop matching the illustrated frame
    const bg = this.add.rectangle(cx, cy, width, height, 0xfbf3de);
    this.elements.push(bg);

    if (this.textures.exists('ui_title_screen')) {
      const img = this.add.image(cx, cy, 'ui_title_screen').setOrigin(0.5);
      const fitScale = Math.min(width / img.width, height / img.height);
      img.setScale(fitScale);
      const imgW = img.width * fitScale;
      const imgH = img.height * fitScale;
      const imgX = cx - imgW / 2;
      const imgY = cy - imgH / 2;
      this.elements.push(img);

      // Interactive hit zone over the illustrated Start button
      const bx0 = imgX + imgW * 0.316;
      const bx1 = imgX + imgW * 0.691;
      const by0 = imgY + imgH * 0.686;
      const by1 = imgY + imgH * 0.879;
      const bw = bx1 - bx0;
      const bh = by1 - by0;
      const bcx = (bx0 + bx1) / 2;
      const bcy = (by0 + by1) / 2;

      const hoverGlow = this.add
        .rectangle(bcx, bcy, bw * 0.92, bh * 0.82, 0xfff5d6, 0)
        .setStrokeStyle(0, 0x7b5736, 0);

      const startZone = this.add
        .zone(bcx, bcy, bw, bh)
        .setInteractive({ useHandCursor: true });

      startZone.on('pointerover', () => {
        hoverGlow.setFillStyle(0xffe9a8, 0.22);
        hoverGlow.setStrokeStyle(3, 0x8b6946, 0.65);
      });
      startZone.on('pointerout', () => {
        hoverGlow.setFillStyle(0xfff5d6, 0);
        hoverGlow.setStrokeStyle(0, 0x7b5736, 0);
      });
      startZone.on('pointerdown', () => {
        const audioManager = this.registry.get('audioManager');
        audioManager?.unlock();
        audioManager?.playSfx('buildingClick');
        this.scene.start('CharacterSelectScene');
      });

      this.elements.push(hoverGlow, startZone);
    } else {
      // Minimal fallback if title artwork is missing
      const btn = this.add
        .rectangle(cx, cy + 60, 200, 56, 0xe8d4ae)
        .setStrokeStyle(4, 0x5c3f24)
        .setInteractive({ useHandCursor: true });
      const label = this.add
        .text(cx, cy + 60, 'Start', {
          fontFamily: 'Georgia, Cambria, serif',
          fontSize: '22px',
          fontStyle: 'bold',
          color: '#4a2f1a',
        })
        .setOrigin(0.5);
      btn.on('pointerdown', () => {
        const audioManager = this.registry.get('audioManager');
        audioManager?.unlock();
        audioManager?.playSfx('buildingClick');
        this.scene.start('CharacterSelectScene');
      });
      this.elements.push(btn, label);
    }

    // Subtle classic portfolio link styled in matching parchment/timber tone
    const classicLink = this.add
      .text(cx, height - 18, 'Classic Portfolio (bay.is-a.dev) ↗', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#6b4d31',
        backgroundColor: '#f5e8ca',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true });
    classicLink.on('pointerdown', () => {
      window.open(SOCIAL_LINKS.portfolio, '_self');
    });
    this.elements.push(classicLink);
  }
}
