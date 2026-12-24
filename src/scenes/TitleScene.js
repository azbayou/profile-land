import Phaser from 'phaser';
import { SOCIAL_LINKS } from '../core/PortfolioDataService.js';
import { computeMenuCardLayout } from '../core/viewport.js';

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
    const isPortrait = height > width;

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
      const layout = computeMenuCardLayout(width, height, img.width, img.height, 'title');
      img.setPosition(layout.cx, layout.cy);
      img.setScale(layout.scale);

      const imgW = layout.width;
      const imgH = layout.height;
      const imgX = layout.x;
      const imgY = layout.y;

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

      const startZone = this.add
        .zone(bcx, bcy, bw, bh)
        .setInteractive({ useHandCursor: true });

      startZone.on('pointerdown', () => {
        const audioManager = this.registry.get('audioManager');
        audioManager?.unlock();
        audioManager?.playSfx('buildingClick');
        audioManager?.startBgm();
        this.scene.start('CharacterSelectScene');
      });

      this.elements.push(startZone);
    }

    // Subtle classic portfolio link at bottom edge
    const classicLink = this.add
      .text(cx, height - (isPortrait ? 26 : 12), 'Classic Portfolio (bay.is-a.dev) ↗', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        fontStyle: 'bold',
        color: '#4a2f1a',
        backgroundColor: '#f7ebd1',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5, 1)
      .setInteractive({ useHandCursor: true });
    classicLink.on('pointerdown', () => {
      window.open(SOCIAL_LINKS.portfolio, '_self');
    });
    this.elements.push(classicLink);
  }
}
