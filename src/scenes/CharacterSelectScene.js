import Phaser from 'phaser';
import { sanitizePlayerName } from '../core/viewport.js';

const CHARACTER_OPTIONS = [
  { key: 'player_1', name: 'Knight', desc: 'Forest Swordsman' },
  { key: 'player_2', name: 'Mage', desc: 'Ruby Staff Traveler' },
];

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super('CharacterSelectScene');
    this.selectedKey = 'player_1';
    this.playerNameDraft = '';
  }

  create() {
    this.elements = [];
    this.nameBox = null;
    this.nameInput = null;

    this.playerNameDraft = this.registry.get('playerName') || '';
    this._mountNameInput();
    this._buildLayout();

    this.onResize = () => {
      this._clearLayout();
      this._buildLayout();
    };
    this.scale.on('resize', this.onResize);
    this.events.once('shutdown', () => {
      this.scale.off('resize', this.onResize);
      this._unmountNameInput();
    });
  }

  _mountNameInput() {
    this._unmountNameInput();
    const overlay = document.getElementById('ui-overlay');
    if (!overlay) return;

    const wrap = document.createElement('div');
    wrap.className = 'char-name-wrap rpg-interactive';

    const label = document.createElement('label');
    label.className = 'char-name-label';
    label.setAttribute('for', 'player-name-input');
    label.textContent = 'Character Name';

    const input = document.createElement('input');
    input.id = 'player-name-input';
    input.type = 'text';
    input.className = 'char-name-input';
    input.placeholder = 'Enter your name...';
    input.maxLength = 20;
    input.autocomplete = 'off';
    input.value = this.playerNameDraft;

    input.addEventListener('input', () => {
      this.playerNameDraft = input.value;
    });
    input.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') {
        e.preventDefault();
        this._confirmSelection();
      }
    });

    wrap.append(label, input);
    overlay.appendChild(wrap);
    this.nameBox = wrap;
    this.nameInput = input;
  }

  _unmountNameInput() {
    if (this.nameBox) {
      this.nameBox.remove();
      this.nameBox = null;
      this.nameInput = null;
    }
  }

  _clearLayout() {
    for (const el of this.elements) {
      el?.destroy();
    }
    this.elements = [];
  }

  _confirmSelection() {
    const rawName = this.nameInput ? this.nameInput.value : this.playerNameDraft;
    const playerName = sanitizePlayerName(rawName, 'Adventurer', 20);
    this.registry.set('playerName', playerName);
    this.registry.get('audioManager')?.playSfx('buildingClick');

    const selectedCharacterKey = this.selectedKey;
    this._unmountNameInput();

    // Launch curtain closed on top, then VillageScene + HudScene underneath
    this.scene.launch('VineCurtainScene');
    this.scene.launch('VillageScene', { selectedCharacterKey, playerName });
    this.scene.launch('HudScene');
    this.scene.bringToTop('VineCurtainScene');
    this.scene.stop('CharacterSelectScene');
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
      .text(cx, cy - 196, 'Choose Your Explorer', {
        fontFamily: 'Georgia, Cambria, serif',
        fontSize: isNarrow ? '25px' : '32px',
        fontStyle: 'bold',
        color: '#2b2d42',
      })
      .setOrigin(0.5);

    const sub = this.add
      .text(cx, cy - 160, 'Pick your hero and give them a name before entering the village.', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '13px',
        color: '#4a4d62',
        align: 'center',
        wordWrap: { width: Math.min(460, width - 32) },
      })
      .setOrigin(0.5);

    this.elements.push(heading, sub);

    const cardW = isNarrow ? 150 : 196;
    const cardH = isNarrow ? 196 : 216;
    const gap = isNarrow ? 18 : 34;

    CHARACTER_OPTIONS.forEach((opt, i) => {
      const offsetX = i === 0 ? -(cardW / 2 + gap / 2) : cardW / 2 + gap / 2;
      const cardX = cx + offsetX;
      const cardY = cy - 36;
      const isSelected = this.selectedKey === opt.key;

      const card = this.add
        .rectangle(cardX, cardY, cardW, cardH, isSelected ? 0xfff8e7 : 0xe8dfc8)
        .setStrokeStyle(isSelected ? 5 : 3, isSelected ? 0x6aa87c : 0x2b2d42)
        .setInteractive({ useHandCursor: true });

      const sprite = this.add.sprite(cardX, cardY + 26, opt.key, 0).setOrigin(0.5, 1);
      const targetPreviewH = isNarrow ? 104 : 118;
      if (sprite.height > 0) {
        sprite.setScale(targetPreviewH / sprite.height);
      }
      const walkKey = `${opt.key}_walk_front`;
      if (this.anims.exists(walkKey)) {
        sprite.play(walkKey);
      }

      const nameText = this.add
        .text(cardX, cardY + 48, opt.name, {
          fontFamily: 'system-ui, -apple-system, sans-serif',
          fontSize: '18px',
          fontStyle: 'bold',
          color: '#2b2d42',
        })
        .setOrigin(0.5);

      const descText = this.add
        .text(cardX, cardY + 72, opt.desc, {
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

    // Position the HTML character name input neatly between the cards and Enter Village button
    if (this.nameBox) {
      this.nameBox.style.top = `${Math.round(cy + 88)}px`;
    }

    const enterBtn = this.add
      .rectangle(cx, cy + 190, 224, 52, 0x88d498)
      .setStrokeStyle(3.5, 0x2b2d42)
      .setInteractive({ useHandCursor: true });
    const enterText = this.add
      .text(cx, cy + 190, 'Enter Village', {
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: '19px',
        fontStyle: 'bold',
        color: '#2b2d42',
      })
      .setOrigin(0.5);

    enterBtn.on('pointerover', () => enterBtn.setFillStyle(0xa8e6cf));
    enterBtn.on('pointerout', () => enterBtn.setFillStyle(0x88d498));
    enterBtn.on('pointerdown', () => {
      this._confirmSelection();
    });

    this.elements.push(enterBtn, enterText);
  }
}
