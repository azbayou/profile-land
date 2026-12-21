import Phaser from 'phaser';

const CHARACTER_OPTIONS = [
  { key: 'player_1', name: 'Sprout', desc: 'Forest Explorer' },
  { key: 'player_2', name: 'Ember', desc: 'Village Traveler' },
];

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super('CharacterSelectScene');
    this.selectedKey = 'player_1';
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
    const isNarrow = width < 520;

    const bg = this.add.rectangle(cx, cy, width, height, 0xdff2e1);
    this.elements.push(bg);

    if (this.textures.exists('map_base')) {
      const preview = this.add.image(cx, cy, 'map_base');
      const coverScale = Math.max(width / preview.width, height / preview.height);
      preview.setScale(coverScale * 1.05).setAlpha(0.25);
      this.elements.push(preview);
    }

    const heading = this.add
      .text(cx, cy - 165, 'Choose Your Explorer', {
        fontFamily: 'Georgia, Cambria, serif',
        fontSize: isNarrow ? '26px' : '32px',
        fontStyle: 'bold',
        color: '#2b2d42',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(cx, cy - 128, 'Purely cosmetic — both share the same speed & interactions.', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        color: '#4a4d62',
      })
      .setOrigin(0.5);

    this.elements.push(heading, sub);

    const cardW = isNarrow ? 150 : 190;
    const cardH = isNarrow ? 196 : 216;
    const gap = isNarrow ? 18 : 34;

    CHARACTER_OPTIONS.forEach((opt, i) => {
      const offsetX = i === 0 ? -(cardW / 2 + gap / 2) : cardW / 2 + gap / 2;
      const cardX = cx + offsetX;
      const cardY = cy - 6;
      const isSelected = this.selectedKey === opt.key;

      const card = this.add
        .rectangle(cardX, cardY, cardW, cardH, isSelected ? 0xfff8e7 : 0xe8dfc8)
        .setStrokeStyle(isSelected ? 5 : 3, isSelected ? 0x6aa87c : 0x2b2d42)
        .setInteractive({ useHandCursor: true });

      const sprite = this.add.sprite(cardX, cardY + 26, opt.key, 0).setOrigin(0.5, 1);
      sprite.setScale(isNarrow ? 1.1 : 1.25);
      const walkKey = `${opt.key}_walk_front`;
      if (this.anims.exists(walkKey)) {
        sprite.play(walkKey);
      }

      const nameText = this.add
        .text(cardX, cardY + 46, opt.name, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#2b2d42',
        })
        .setOrigin(0.5);

      const descText = this.add
        .text(cardX, cardY + 70, opt.desc, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '12px',
          color: '#4a4d62',
        })
        .setOrigin(0.5);

      card.on('pointerdown', () => {
        this.selectedKey = opt.key;
        this.registry.get('audioManager')?.playSfx('buildingClick');
        this._clearLayout();
        this._buildLayout();
      });

      this.elements.push(card, sprite, nameText, descText);
    });

    const enterBtn = this.add
      .rectangle(cx, cy + 150, 220, 52, 0x88d498)
      .setStrokeStyle(3.5, 0x2b2d42)
      .setInteractive({ useHandCursor: true });
    const enterText = this.add
      .text(cx, cy + 150, 'Enter Village', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#2b2d42',
      })
      .setOrigin(0.5);

    enterBtn.on('pointerover', () => enterBtn.setFillStyle(0xa8e6cf));
    enterBtn.on('pointerout', () => enterBtn.setFillStyle(0x88d498));
    enterBtn.on('pointerdown', () => {
      this.registry.get('audioManager')?.playSfx('buildingClick');
      const selectedCharacterKey = this.selectedKey;
      // Launch curtain closed on top, then VillageScene + HudScene underneath
      this.scene.launch('VineCurtainScene');
      this.scene.launch('VillageScene', { selectedCharacterKey });
      this.scene.launch('HudScene');
      this.scene.bringToTop('VineCurtainScene');
      this.scene.stop('CharacterSelectScene');
    });

    this.elements.push(enterBtn, enterText);
  }
}
