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
    const isDesktop = width >= 820;

    // Blurred village backdrop filling 100% of the viewport
    if (this.textures.exists('ui_menu_backdrop')) {
      const bg = this.add.image(cx, cy, 'ui_menu_backdrop').setOrigin(0.5);
      const coverScale = Math.max(width / bg.width, height / bg.height);
      bg.setScale(coverScale);
      this.elements.push(bg);
    } else {
      const bgRect = this.add.rectangle(cx, cy, width, height, 0x8ea66b);
      this.elements.push(bgRect);
    }

    if (this.textures.exists('ui_title_screen')) {
      const img = this.add.image(cx, cy, 'ui_title_screen').setOrigin(0.5);
      const maxW = isDesktop ? Math.max(320, Math.min(width * 0.34, 480)) : width * 0.88;
      const maxH = isDesktop ? height * 0.36 : height * 0.56;
      const fitScale = Math.min(maxW / img.width, maxH / img.height);
      img.setScale(fitScale);

      const imgW = img.width * fitScale;
      const imgH = img.height * fitScale;
      const imgX = cx - imgW / 2;
      const imgY = cy - imgH / 2;

      const panelShadow = this.add.rectangle(cx + 4, cy + 10, imgW, imgH, 0x1e140a, 0.34);
      this.elements.push(panelShadow, img);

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
        hoverGlow.setFillStyle(0xffe9a8, 0.24);
        hoverGlow.setStrokeStyle(3, 0x8b6946, 0.72);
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
    }

    // Subtle classic portfolio link at bottom edge
    const classicLink = this.add
      .text(cx, height - 16, 'Classic Portfolio (bay.is-a.dev) ↗', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#4a2f1a',
        backgroundColor: '#f7ebd1',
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
