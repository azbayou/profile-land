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
    const isNarrow = width < 560;

    // Soft pastel nature backdrop with subtle map preview tint
    const bg = this.add.rectangle(cx, cy, width, height, 0xdff2e1);
    this.elements.push(bg);

    if (this.textures.exists('map_base')) {
      const preview = this.add.image(cx, cy, 'map_base');
      const coverScale = Math.max(width / preview.width, height / preview.height);
      preview.setScale(coverScale * 1.05).setAlpha(0.32);
      this.elements.push(preview);
    }

    // Soft cream vignette card
    const cardW = Math.min(540, width - 36);
    const cardH = isNarrow ? 300 : 320;
    const shadowCard = this.add
      .rectangle(cx + 6, cy + 8, cardW, cardH, 0x2b2438, 0.18)
      .setOrigin(0.5);
    const card = this.add
      .rectangle(cx, cy, cardW, cardH, 0xfff8e7)
      .setStrokeStyle(4, 0x2b2d42);
    this.elements.push(shadowCard, card);

    const badge = this.add
      .text(cx, cy - cardH / 2 + 42, '2D PORTFOLIO ADVENTURE', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#2b2d42',
        backgroundColor: '#a8e6cf',
        padding: { x: 12, y: 5 },
      })
      .setOrigin(0.5);

    const title = this.add
      .text(cx, cy - 38, "Bayu's profile land:\nA Dungeon Adventure", {
        fontFamily: 'Georgia, Cambria, serif',
        fontSize: isNarrow ? '28px' : '36px',
        fontStyle: 'bold',
        color: '#2b2d42',
        align: 'center',
        lineSpacing: 6,
      })
      .setOrigin(0.5);

    const subtitle = this.add
      .text(cx, cy + 28, 'Stroll through the cozy village, chat with guards &\nvillagers, and explore Contact, Experience, Education & Projects.', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: isNarrow ? '13px' : '15px',
        color: '#4a4d62',
        align: 'center',
        wordWrap: { width: cardW - 48 },
        lineSpacing: 4,
      })
      .setOrigin(0.5);

    // Prominent Start button (unlocks Web Audio context on gesture)
    const btnBg = this.add
      .rectangle(cx, cy + 92, 196, 52, 0x88d498)
      .setStrokeStyle(3.5, 0x2b2d42)
      .setInteractive({ useHandCursor: true });
    const btnText = this.add
      .text(cx, cy + 92, 'Start', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#2b2d42',
      })
      .setOrigin(0.5);

    btnBg.on('pointerover', () => btnBg.setFillStyle(0xa8e6cf));
    btnBg.on('pointerout', () => btnBg.setFillStyle(0x88d498));
    btnBg.on('pointerdown', () => {
      const audioManager = this.registry.get('audioManager');
      audioManager?.unlock();
      audioManager?.playSfx('buildingClick');
      this.scene.start('CharacterSelectScene');
    });

    // Subtle secondary link back to classic portfolio
    const classicLink = this.add
      .text(cx, cy + cardH / 2 + 24, 'Classic Portfolio (bay.is-a.dev) ↗', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '14px',
        fontStyle: 'bold',
        color: '#2b2d42',
        backgroundColor: '#fff8e7',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });
    classicLink.on('pointerdown', () => {
      window.open(SOCIAL_LINKS.portfolio, '_self');
    });

    this.elements.push(badge, title, subtitle, btnBg, btnText, classicLink);
  }
}
