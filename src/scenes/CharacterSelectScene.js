import Phaser from 'phaser';
import { sanitizePlayerName } from '../core/viewport.js';

const CHARACTER_SLOTS = [
  {
    key: 'player_1',
    frame: { x0: 0.1085, y0: 0.268, x1: 0.5054, y1: 0.7295 },
    inner: { x0: 0.148, y0: 0.305, x1: 0.466, y1: 0.692 },
  },
  {
    key: 'player_2',
    frame: { x0: 0.5197, y0: 0.268, x1: 0.9166, y1: 0.7295 },
    inner: { x0: 0.559, y0: 0.305, x1: 0.877, y1: 0.692 },
  },
];

export class CharacterSelectScene extends Phaser.Scene {
  constructor() {
    super('CharacterSelectScene');
    this.selectedKey = 'player_1';
    this.playerNameDraft = '';
  }

  create() {
    this.elements = [];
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

    const input = document.createElement('input');
    input.id = 'player-name-input';
    input.type = 'text';
    input.className = 'char-name-input-embedded rpg-interactive';
    input.placeholder = 'Enter your name...';
    input.maxLength = 20;
    input.autocomplete = 'off';
    input.setAttribute('aria-label', 'Character name');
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

    overlay.appendChild(input);
    this.nameInput = input;
  }

  _unmountNameInput() {
    if (this.nameInput) {
      this.nameInput.remove();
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

    const hasArt = this.textures.exists('ui_character_select');
    let imgW = isDesktop ? Math.max(320, Math.min(width * 0.34, 480)) : width * 0.9;
    let imgH = isDesktop ? height * 0.54 : height * 0.78;
    let imgX = cx - imgW / 2;
    let imgY = cy - imgH / 2;

    if (hasArt) {
      const img = this.add.image(cx, cy, 'ui_character_select').setOrigin(0.5);
      const maxW = isDesktop ? Math.max(320, Math.min(width * 0.34, 480)) : width * 0.9;
      const maxH = isDesktop ? height * 0.54 : height * 0.78;
      const fitScale = Math.min(maxW / img.width, maxH / img.height);
      img.setScale(fitScale);

      imgW = img.width * fitScale;
      imgH = img.height * fitScale;
      imgX = cx - imgW / 2;
      imgY = cy - imgH / 2;

      this.elements.push(img);
    }

    // Character previews filling the two illustrated wooden frames (no text labels, no green border)
    const slotViews = [];
    const pulseOnce = (view) => {
      this.tweens.killTweensOf(view.sprite);
      view.sprite.setScale(view.baseScale);
      this.tweens.add({
        targets: view.sprite,
        scale: view.baseScale * 1.08,
        duration: 150,
        yoyo: true,
        repeat: 0,
        ease: 'Sine.easeOut',
      });
    };

    const syncSelectionAlpha = () => {
      for (const v of slotViews) {
        v.sprite.setAlpha(this.selectedKey === v.key ? 1 : 0.72);
      }
    };

    CHARACTER_SLOTS.forEach((slot) => {
      const fx0 = imgX + imgW * slot.frame.x0;
      const fy0 = imgY + imgH * slot.frame.y0;
      const fw = imgW * (slot.frame.x1 - slot.frame.x0);
      const fh = imgH * (slot.frame.y1 - slot.frame.y0);
      const fcx = fx0 + fw / 2;
      const fcy = fy0 + fh / 2;

      const ix0 = imgX + imgW * slot.inner.x0;
      const iy0 = imgY + imgH * slot.inner.y0;
      const iw = imgW * (slot.inner.x1 - slot.inner.x0);
      const ih = imgH * (slot.inner.y1 - slot.inner.y0);
      const icx = ix0 + iw / 2;
      const icy = iy0 + ih / 2;

      const sprite = this.add.sprite(icx, icy, slot.key, 0).setOrigin(0.5, 0.5);
      let baseScale = 1;
      if (sprite.width > 0 && sprite.height > 0) {
        baseScale = Math.min((iw * 0.94) / sprite.width, (ih * 0.94) / sprite.height);
        sprite.setScale(baseScale);
      }

      const walkKey = `${slot.key}_walk_front`;
      if (this.anims.exists(walkKey)) {
        sprite.play(walkKey);
      }

      const view = { key: slot.key, sprite, baseScale };
      slotViews.push(view);

      const zone = this.add
        .zone(fcx, fcy, fw, fh)
        .setInteractive({ useHandCursor: true });

      zone.on('pointerover', () => {
        pulseOnce(view);
      });

      zone.on('pointerdown', () => {
        if (this.selectedKey !== slot.key) {
          this.selectedKey = slot.key;
          syncSelectionAlpha();
          this.registry.get('audioManager')?.playSfx('buildingClick');
        }
        pulseOnce(view);
      });

      this.elements.push(sprite, zone);
    });

    syncSelectionAlpha();

    // Embedded HTML name input cleanly aligned inside the wooden bar
    if (this.nameInput) {
      const nx = imgX + imgW * 0.275;
      const ny = imgY + imgH * 0.783;
      const nw = imgW * 0.51;
      const nh = imgH * 0.062;
      this.nameInput.style.left = `${Math.round(nx)}px`;
      this.nameInput.style.top = `${Math.round(ny)}px`;
      this.nameInput.style.width = `${Math.round(nw)}px`;
      this.nameInput.style.height = `${Math.round(nh)}px`;
      this.nameInput.style.fontSize = `${Math.max(11, Math.min(18, Math.round(imgH * 0.033)))}px`;
    }

    // Interactive hit zone over the illustrated Enter Village button
    const bx0 = imgX + imgW * 0.2789;
    const bx1 = imgX + imgW * 0.7187;
    const by0 = imgY + imgH * 0.8647;
    const by1 = imgY + imgH * 0.9861;
    const bw = bx1 - bx0;
    const bh = by1 - by0;
    const bcx = (bx0 + bx1) / 2;
    const bcy = (by0 + by1) / 2;

    const btnGlow = this.add
      .rectangle(bcx, bcy, bw * 0.92, bh * 0.8, 0xfff5d6, 0)
      .setStrokeStyle(0, 0x7b5736, 0);

    const enterZone = this.add
      .zone(bcx, bcy, bw, bh)
      .setInteractive({ useHandCursor: true });

    enterZone.on('pointerover', () => {
      btnGlow.setFillStyle(0xffe9a8, 0.24);
      btnGlow.setStrokeStyle(3, 0x8b6946, 0.72);
    });
    enterZone.on('pointerout', () => {
      btnGlow.setFillStyle(0xfff5d6, 0);
      btnGlow.setStrokeStyle(0, 0x7b5736, 0);
    });
    enterZone.on('pointerdown', () => {
      this._confirmSelection();
    });

    this.elements.push(btnGlow, enterZone);
  }
}
