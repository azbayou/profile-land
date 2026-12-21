import Phaser from 'phaser';
import { SOCIAL_LINKS } from '../core/PortfolioDataService.js';
import { computeNearCharacterAnchor } from '../core/viewport.js';

export class HudScene extends Phaser.Scene {
  constructor() {
    super('HudScene');
  }

  create() {
    this.overlay = document.getElementById('ui-overlay');
    this.audioManager = this.registry.get('audioManager');
    this.uiHooks = this.registry.get('uiHooks') || {};

    this.root = document.createElement('div');
    this.root.className = 'hud-layer';
    this.overlay.appendChild(this.root);

    // Top-left compact title pill
    const playerName = this.registry.get('playerName');
    this.titlePill = document.createElement('div');
    this.titlePill.className = 'hud-title-pill rpg-interactive';
    this.titlePill.textContent = playerName
      ? `${playerName} · Bayu's profile land`
      : "Bayu's profile land";
    this.root.appendChild(this.titlePill);

    // Top-right persistent controls: Mute toggle + Close button
    this.topRight = document.createElement('div');
    this.topRight.className = 'hud-top-right rpg-interactive';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'hud-icon-btn';
    this.muteBtn.setAttribute('aria-label', 'Toggle sound');
    this._syncMuteIcon();
    this.muteBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioManager?.toggleMute();
      this._syncMuteIcon();
    });

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'hud-icon-btn hud-close-btn';
    this.closeBtn.setAttribute('aria-label', 'Return to classic portfolio');
    this.closeBtn.title = 'Return to bay.is-a.dev';
    this.closeBtn.textContent = '✕';
    this.closeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioManager?.playSfx('buildingClick');
      this.uiHooks.openExitConfirm?.({
        onConfirmExit: () => {
          window.location.href = SOCIAL_LINKS.portfolio;
        },
      });
    });

    this.topRight.append(this.muteBtn, this.closeBtn);
    this.root.appendChild(this.topRight);

    // Near-character floating contextual prompts (Talk / Enter / Exit ↑)
    this.nearPlayerBar = document.createElement('div');
    this.nearPlayerBar.className = 'hud-near-player rpg-interactive';

    this.talkBtn = this._makeActionButton('Talk', 'hud-btn-talk', () => {
      this.scene.get('VillageScene')?.events.emit('hud:talk');
    });
    this.enterBtn = this._makeActionButton('Enter', 'hud-btn-enter', () => {
      this.scene.get('VillageScene')?.events.emit('hud:enterBuilding');
    });
    this.exitBtn = this._makeActionButton('Exit ↑', 'hud-btn-exit', () => {
      this.scene.get('VillageScene')?.events.emit('hud:exitTree');
    });
    this.nearPlayerBar.append(this.talkBtn, this.enterBtn, this.exitBtn);
    this.root.appendChild(this.nearPlayerBar);

    // Bottom-center Cancel button while auto-walking
    this.cancelBar = document.createElement('div');
    this.cancelBar.className = 'hud-cancel-bar rpg-interactive';
    this.cancelBtn = this._makeActionButton('Cancel', 'hud-btn-cancel', () => {
      this.scene.get('VillageScene')?.events.emit('hud:cancelAutoWalk');
    });
    this.cancelBar.appendChild(this.cancelBtn);
    this.root.appendChild(this.cancelBar);

    // Mobile virtual joystick (only shown on coarse-pointer / touch viewports)
    this._setupJoystick();

    this.onContextUpdate = (state) => {
      this.cancelBtn.hidden = !state.autoWalking;
      this.talkBtn.hidden = !state.showTalk;
      if (state.talkLabel) this.talkBtn.textContent = state.talkLabel;
      this.enterBtn.hidden = !state.showEnter;
      if (state.enterLabel) this.enterBtn.textContent = state.enterLabel;
      this.exitBtn.hidden = !state.showExit;

      const hasNearPrompt = Boolean(state.showTalk || state.showEnter || state.showExit);
      this.nearPlayerBar.style.display = hasNearPrompt ? 'flex' : 'none';
      if (hasNearPrompt && state.anchor) {
        const boxW = Math.max(150, this.nearPlayerBar.offsetWidth || 190);
        const boxH = Math.max(44, this.nearPlayerBar.offsetHeight || 92);
        const pos = computeNearCharacterAnchor(
          state.anchor.x,
          state.anchor.y,
          boxW,
          boxH,
          window.innerWidth,
          window.innerHeight,
        );
        this.nearPlayerBar.style.left = `${pos.left}px`;
        this.nearPlayerBar.style.top = `${pos.top}px`;
      }
    };

    this.onAutoWalkState = (walking) => {
      this.cancelBtn.hidden = !walking;
    };

    this.game.events.on('hud:contextUpdate', this.onContextUpdate);
    this.game.events.on('hud:autoWalkState', this.onAutoWalkState);

    this.events.once('shutdown', () => {
      this.game.events.off('hud:contextUpdate', this.onContextUpdate);
      this.game.events.off('hud:autoWalkState', this.onAutoWalkState);
      this.root?.remove();
    });
  }

  _makeActionButton(label, extraClass, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `hud-action-btn ${extraClass}`;
    btn.textContent = label;
    btn.hidden = true;
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      onClick();
    });
    return btn;
  }

  _syncMuteIcon() {
    const muted = Boolean(this.audioManager?.isMuted());
    this.muteBtn.textContent = muted ? '🔇' : '🔊';
    this.muteBtn.title = muted ? 'Unmute audio' : 'Mute audio';
  }

  _setupJoystick() {
    const isTouch =
      window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;
    if (!isTouch) return;

    const base = document.createElement('div');
    base.className = 'hud-joystick rpg-interactive';
    const knob = document.createElement('div');
    knob.className = 'hud-joystick-knob';
    base.appendChild(knob);
    this.root.appendChild(base);

    const maxRadius = 38;
    let activePointerId = null;

    const emitVec = (x, y) => {
      this.scene.get('VillageScene')?.events.emit('hud:joystick', { x, y });
    };

    const updateKnob = (clientX, clientY) => {
      const rect = base.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      emitVec(dx / maxRadius, dy / maxRadius);
    };

    base.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      e.preventDefault();
      activePointerId = e.pointerId;
      base.setPointerCapture?.(e.pointerId);
      updateKnob(e.clientX, e.clientY);
    });

    base.addEventListener('pointermove', (e) => {
      if (e.pointerId !== activePointerId) return;
      e.stopPropagation();
      e.preventDefault();
      updateKnob(e.clientX, e.clientY);
    });

    const reset = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      knob.style.transform = 'translate(0px, 0px)';
      emitVec(0, 0);
    };

    base.addEventListener('pointerup', reset);
    base.addEventListener('pointercancel', reset);
  }
}
