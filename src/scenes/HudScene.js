import Phaser from 'phaser';
import { buildProfileExitUrl, resolveSavedTheme } from '../core/cloudTransition.js';
import { LeafGustOverlay } from '../core/LeafGustOverlay.js';
import {
  clampFloatingJoystickOrigin,
  computeMinimapIconRect,
  computeNearCharacterAnchor,
  findMinimapLandmarkAt,
  isPointInJoystickZone,
  isPointerOverUI,
  shouldDefaultMinimapOpen,
  worldToMinimap,
} from '../core/viewport.js';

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

    // Subtle drifting green & pink leaves breeze once every 60 seconds
    this.leafGustOverlay = new LeafGustOverlay(this.root);

    // Top-left compact title pill
    const playerName = this.registry.get('playerName');
    this.titlePill = document.createElement('div');
    this.titlePill.className = 'hud-title-pill rpg-interactive';
    this.titlePill.textContent = playerName
      ? `${playerName} · Bayu's profile land`
      : "Bayu's profile land";
    this.root.appendChild(this.titlePill);

    // Top-right persistent controls: Map toggle + Mute toggle + Close button
    this.topRight = document.createElement('div');
    this.topRight.className = 'hud-top-right rpg-interactive';

    this.mapToggleBtn = document.createElement('button');
    this.mapToggleBtn.type = 'button';
    this.mapToggleBtn.className = 'hud-icon-btn hud-map-btn';
    this.mapToggleBtn.setAttribute('aria-label', 'Toggle minimap');
    this.mapToggleBtn.title = 'Toggle map (M)';
    this.mapToggleBtn.textContent = '🗺';
    this.mapToggleBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioManager?.playSfx('buildingClick');
      this._setMinimapOpen(!this.isMinimapOpen);
    });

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
          const theme = resolveSavedTheme({
            storage: window.localStorage,
            prefersDark: window.matchMedia?.('(prefers-color-scheme: dark)')?.matches,
          });
          const exitUrl = buildProfileExitUrl({ theme });
          if (this.uiHooks.startCloudAscent) {
            this.uiHooks.startCloudAscent({
              theme,
              mode: 'quick',
              onCovered: () => {
                window.location.href = exitUrl;
              },
            });
          } else {
            window.location.href = exitUrl;
          }
        },
      });
    });

    this.topRight.append(this.mapToggleBtn, this.muteBtn, this.closeBtn);
    this.root.appendChild(this.topRight);

    // Collapsible top-right minimap
    this._setupMinimap();

    // Near-character floating contextual prompts (Talk / Enter / Back to Classic Profile)
    this.nearPlayerBar = document.createElement('div');
    this.nearPlayerBar.className = 'hud-near-player rpg-interactive';

    this.talkBtn = this._makeActionButton('Talk', 'hud-btn-talk', () => {
      this.scene.get('VillageScene')?.events.emit('hud:talk');
    });
    this.enterBtn = this._makeActionButton('Enter', 'hud-btn-enter', () => {
      this.scene.get('VillageScene')?.events.emit('hud:enterBuilding');
    });
    this.exitBtn = this._makeActionButton('Back to Classic Profile', 'hud-btn-exit', () => {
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

    // Bottom-right compact zoom controls (+ / −)
    this.zoomControls = document.createElement('div');
    this.zoomControls.className = 'hud-zoom-controls rpg-interactive';

    const zoomInBtn = document.createElement('button');
    zoomInBtn.type = 'button';
    zoomInBtn.className = 'hud-icon-btn hud-zoom-btn';
    zoomInBtn.setAttribute('aria-label', 'Zoom in');
    zoomInBtn.title = 'Zoom in (+)';
    zoomInBtn.textContent = '+';
    zoomInBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioManager?.playSfx('buildingClick');
      this.scene.get('VillageScene')?.events.emit('hud:zoomStep', 0.15);
    });

    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.type = 'button';
    zoomOutBtn.className = 'hud-icon-btn hud-zoom-btn';
    zoomOutBtn.setAttribute('aria-label', 'Zoom out');
    zoomOutBtn.title = 'Zoom out (-)';
    zoomOutBtn.textContent = '−';
    zoomOutBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.audioManager?.playSfx('buildingClick');
      this.scene.get('VillageScene')?.events.emit('hud:zoomStep', -0.15);
    });

    this.zoomControls.append(zoomInBtn, zoomOutBtn);
    this.root.appendChild(this.zoomControls);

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

    this.onPlayerPos = (pos) => {
      if (!pos) return;
      this.latestPlayerPos = pos;
      this._drawMinimap();
    };

    this.onKeyDown = (e) => {
      if (e.key !== 'm' && e.key !== 'M') return;
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || e.target?.isContentEditable) return;
      if (this.uiHooks.isPortfolioOpen?.() || this.uiHooks.isDialogueOpen?.() || this.uiHooks.isExitConfirmOpen?.()) {
        return;
      }
      this._setMinimapOpen(!this.isMinimapOpen);
    };

    this.game.events.on('hud:contextUpdate', this.onContextUpdate);
    this.game.events.on('hud:autoWalkState', this.onAutoWalkState);
    this.game.events.on('hud:playerPos', this.onPlayerPos);
    window.addEventListener('keydown', this.onKeyDown);

    this.events.once('shutdown', () => {
      this.game.events.off('hud:contextUpdate', this.onContextUpdate);
      this.game.events.off('hud:autoWalkState', this.onAutoWalkState);
      this.game.events.off('hud:playerPos', this.onPlayerPos);
      window.removeEventListener('keydown', this.onKeyDown);
      if (this.minimapRafId) {
        cancelAnimationFrame(this.minimapRafId);
        this.minimapRafId = null;
      }
      if (this.minimapIcons) {
        for (const entry of Object.values(this.minimapIcons)) {
          if (entry?.img) {
            entry.img.onload = null;
            entry.img.onerror = null;
          }
        }
        this.minimapIcons = null;
      }
      this._destroyJoystick?.();
      this.leafGustOverlay?.destroy();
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

  _setupMinimap() {
    this.blueprint = this.registry.get('blueprint');
    const worldW = this.blueprint?.meta?.worldWidth ?? 3480;
    const worldH = this.blueprint?.meta?.worldHeight ?? 3480;
    const tileSize = this.blueprint?.meta?.tileSize ?? 120;
    const spawn = this.blueprint?.playerSpawn ?? { tileX: 26, tileY: 8 };
    this.latestPlayerPos = {
      x: spawn.tileX * tileSize + tileSize / 2,
      y: spawn.tileY * tileSize + tileSize / 2,
      worldW,
      worldH,
    };

    const panel = document.createElement('div');
    panel.className = 'hud-minimap-panel rpg-interactive';

    const header = document.createElement('div');
    header.className = 'hud-minimap-header';

    const title = document.createElement('span');
    title.className = 'hud-minimap-title';
    title.textContent = 'Map';

    const hideBtn = document.createElement('button');
    hideBtn.type = 'button';
    hideBtn.className = 'hud-minimap-close';
    hideBtn.setAttribute('aria-label', 'Hide minimap');
    hideBtn.title = 'Hide map';
    hideBtn.textContent = '−';
    hideBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this._setMinimapOpen(false);
    });

    header.append(title, hideBtn);

    const canvas = document.createElement('canvas');
    canvas.className = 'hud-minimap-canvas';
    canvas.width = 352;
    canvas.height = 352;
    this.minimapCanvas = canvas;
    this.minimapCtx = canvas.getContext('2d');
    this.hoveredLandmark = null;

    const tooltip = document.createElement('div');
    tooltip.className = 'hud-minimap-tooltip';
    tooltip.hidden = true;
    this.minimapTooltip = tooltip;

    const getCanvasPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return {
        mx: (e.clientX - rect.left) * (canvas.width / rect.width),
        my: (e.clientY - rect.top) * (canvas.height / rect.height),
        lx: e.clientX - rect.left,
        ly: e.clientY - rect.top,
        rectW: rect.width,
        rectH: rect.height,
      };
    };

    canvas.addEventListener('pointermove', (e) => {
      const pos = getCanvasPos(e);
      if (!pos) return;
      const hit = findMinimapLandmarkAt(pos.mx, pos.my, this._getMinimapLandmarks(canvas.width), 22);
      this.hoveredLandmark = hit;
      canvas.style.cursor = hit ? 'pointer' : 'default';
      if (hit) {
        tooltip.textContent = hit.label;
        tooltip.hidden = false;
        const leftCss = (hit.x / canvas.width) * pos.rectW + 5;
        const topCss = (hit.y / canvas.height) * pos.rectH + 28;
        tooltip.style.right = `${Math.max(4, Math.min(pos.rectW - 20, pos.rectW - leftCss - 12))}px`;
        tooltip.style.top = `${Math.max(2, topCss - 32)}px`;
      } else {
        tooltip.hidden = true;
      }
      this._drawMinimap();
    });

    canvas.addEventListener('pointerleave', () => {
      this.hoveredLandmark = null;
      canvas.style.cursor = 'default';
      tooltip.hidden = true;
      this._drawMinimap();
    });

    canvas.addEventListener('click', (e) => {
      const pos = getCanvasPos(e);
      if (!pos) return;
      const hit = findMinimapLandmarkAt(pos.mx, pos.my, this._getMinimapLandmarks(canvas.width), 22);
      if (!hit) return;
      e.stopPropagation();
      this.scene.get('VillageScene')?.events.emit('hud:minimapLandmarkClick', {
        id: hit.id,
        kind: hit.kind,
      });
    });

    panel.append(header, canvas, tooltip);
    this.root.appendChild(panel);
    this.minimapPanel = panel;

    this.minimapImg = new Image();
    this.minimapImgLoaded = false;
    this.minimapImg.onload = () => {
      this.minimapImgLoaded = true;
      this._drawMinimap();
    };
    this.minimapImg.src = './assets/map/base-map.webp';

    const iconPaths = {
      education: './assets/ui/minimap-academy.webp',
      experience: './assets/ui/minimap-townhall.webp',
      projects: './assets/ui/minimap-workshop.webp',
      contact: './assets/ui/minimap-watchtower.webp',
      exit_tree: './assets/ui/minimap-giant-tree.webp',
    };
    this.minimapIcons = {};
    for (const [id, src] of Object.entries(iconPaths)) {
      const img = new Image();
      const entry = { img, loaded: false };
      img.onload = () => {
        entry.loaded = true;
        this._drawMinimap();
      };
      img.onerror = () => {
        entry.loaded = false;
      };
      img.src = src;
      this.minimapIcons[id] = entry;
    }

    // Open by default on full desktop, collapsed on phones (portrait & landscape)
    this.isMinimapOpen = shouldDefaultMinimapOpen(window.innerWidth, window.innerHeight);
    this._setMinimapOpen(this.isMinimapOpen);

    // Gentle pulse loop for the player marker when visible
    const tick = () => {
      if (this.isMinimapOpen) {
        this._drawMinimap();
      }
      this.minimapRafId = requestAnimationFrame(tick);
    };
    this.minimapRafId = requestAnimationFrame(tick);
  }

  _setMinimapOpen(open) {
    this.isMinimapOpen = Boolean(open);
    if (this.minimapPanel) {
      this.minimapPanel.hidden = !this.isMinimapOpen;
    }
    if (this.mapToggleBtn) {
      this.mapToggleBtn.setAttribute('aria-expanded', String(this.isMinimapOpen));
      this.mapToggleBtn.classList.toggle('is-active', this.isMinimapOpen);
    }
    if (this.isMinimapOpen) {
      this._drawMinimap();
    }
  }

  _getMinimapLandmarks(size) {
    const bp = this.blueprint;
    const worldW = this.latestPlayerPos?.worldW ?? bp?.meta?.worldWidth ?? 3480;
    const worldH = this.latestPlayerPos?.worldH ?? bp?.meta?.worldHeight ?? 3480;
    const tileSize = bp?.meta?.tileSize ?? 120;
    const friendly = {
      education: 'Academy · Education',
      experience: 'Townhall · Experience',
      projects: 'Workshop · Projects',
      contact: 'Watchtower · Contact',
    };
    const bColors = {
      education: '#6c9fd4',
      experience: '#e3b24f',
      projects: '#b27ed4',
      contact: '#df7d6a',
    };

    const minExt = 66 * (size / 352);
    const maxExt = 90 * (size / 352);
    const resolveIconPlacement = (id, rawX, rawY, r) => {
      const rawMax = Math.max((r.w / worldW) * size, (r.h / worldH) * size);
      const targetExtent = Math.max(minExt, Math.min(maxExt, rawMax * 1.18));
      const iconEntry = this.minimapIcons?.[id];
      if (iconEntry?.loaded && iconEntry.img.naturalWidth > 0 && iconEntry.img.naturalHeight > 0) {
        const rect = computeMinimapIconRect(
          rawX,
          rawY,
          iconEntry.img.naturalWidth,
          iconEntry.img.naturalHeight,
          targetExtent,
          size,
          3,
        );
        return { x: rect.cx, y: rect.cy, rect };
      }
      return { x: rawX, y: rawY, rect: null };
    };

    const items = [];
    for (const b of bp?.buildings ?? []) {
      const r = b.renderRect || {
        x: b.tileX * tileSize,
        y: b.tileY * tileSize,
        w: (b.footprint?.w ?? 3) * tileSize,
        h: (b.footprint?.h ?? 3) * tileSize,
      };
      const m = worldToMinimap(r.x + r.w / 2, r.y + r.h / 2, worldW, worldH, size);
      const placement = resolveIconPlacement(b.id, m.x, m.y, r);
      items.push({
        id: b.id,
        kind: 'building',
        label: friendly[b.id] || b.label,
        color: bColors[b.id] || '#f5e6c8',
        radius: 11,
        x: placement.x,
        y: placement.y,
        rect: placement.rect,
      });
    }

    if (bp?.exitTree) {
      const t = bp.exitTree;
      const r = t.renderRect || {
        x: t.tileX * tileSize,
        y: t.tileY * tileSize,
        w: (t.footprint?.w ?? 4) * tileSize,
        h: (t.footprint?.h ?? 7) * tileSize,
      };
      const m = worldToMinimap(r.x + r.w / 2, r.y + r.h * 0.52, worldW, worldH, size);
      const placement = resolveIconPlacement('exit_tree', m.x, m.y, r);
      items.push({
        id: 'exit_tree',
        kind: 'exit',
        label: 'Giant Tree · Exit',
        color: '#7ad4cf',
        radius: 10,
        x: placement.x,
        y: placement.y,
        rect: placement.rect,
      });
    }
    return items;
  }

  _drawMinimap() {
    const ctx = this.minimapCtx;
    const canvas = this.minimapCanvas;
    if (!ctx || !canvas) return;

    const size = canvas.width;
    const bp = this.blueprint;
    const worldW = this.latestPlayerPos?.worldW ?? bp?.meta?.worldWidth ?? 3480;
    const worldH = this.latestPlayerPos?.worldH ?? bp?.meta?.worldHeight ?? 3480;

    ctx.clearRect(0, 0, size, size);

    if (this.minimapImgLoaded) {
      ctx.drawImage(this.minimapImg, 0, 0, size, size);
    } else {
      ctx.fillStyle = '#88aa62';
      ctx.fillRect(0, 0, size, size);
    }

    // Draw subtle forest canopy & boulder markers for bottom forest props
    for (const p of bp?.props ?? []) {
      if (!p.spriteKey?.startsWith('prop_tree_') && !p.spriteKey?.startsWith('prop_rock_')) continue;
      const r = p.renderRect;
      if (!r) continue;
      const m = worldToMinimap(r.x + r.w / 2, r.y + r.h / 2, worldW, worldH, size);
      const rad = Math.max(4, (Math.max(r.w, r.h) / worldW) * size * 0.48);
      ctx.fillStyle = p.spriteKey.startsWith('prop_rock_') ? '#8b8378' : '#3d6338';
      ctx.beginPath();
      ctx.arc(m.x, m.y, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Portfolio building & Exit Tree miniature icons (hovered drawn last, dot fallback while loading)
    const landmarks = this._getMinimapLandmarks(size);
    const hoveredId = this.hoveredLandmark?.id;
    const orderedLandmarks = hoveredId
      ? [
          ...landmarks.filter((item) => item.id !== hoveredId),
          ...landmarks.filter((item) => item.id === hoveredId),
        ]
      : landmarks;

    for (const item of orderedLandmarks) {
      const isHovered = hoveredId === item.id;
      const iconEntry = this.minimapIcons?.[item.id];
      if (iconEntry?.loaded && item.rect) {
        const { x, y, w, h, cx, cy } = item.rect;
        ctx.save();
        if (isHovered) {
          ctx.fillStyle = 'rgba(255, 224, 120, 0.48)';
          ctx.beginPath();
          ctx.ellipse(cx, cy + h * 0.28, w * 0.56, h * 0.26, 0, 0, Math.PI * 2);
          ctx.fill();

          const scale = 1.12;
          const drawW = w * scale;
          const drawH = h * scale;
          const drawX = cx - drawW / 2;
          const drawY = cy - drawH / 2;

          ctx.shadowColor = 'rgba(255, 224, 110, 0.95)';
          ctx.shadowBlur = 14;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 0;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(iconEntry.img, drawX, drawY, drawW, drawH);
        } else {
          ctx.fillStyle = 'rgba(35, 24, 14, 0.28)';
          ctx.beginPath();
          ctx.ellipse(cx, y + h * 0.88, w * 0.42, Math.max(4, h * 0.13), 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowColor = 'rgba(35, 24, 14, 0.35)';
          ctx.shadowBlur = 4;
          ctx.shadowOffsetX = 0;
          ctx.shadowOffsetY = 2;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(iconEntry.img, x, y, w, h);
        }
        ctx.restore();
      } else {
        if (isHovered) {
          ctx.fillStyle = 'rgba(255, 224, 120, 0.45)';
          ctx.beginPath();
          ctx.arc(item.x, item.y, item.radius + 9, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = item.color;
        ctx.strokeStyle = isHovered ? '#fff6cc' : '#2f2014';
        ctx.lineWidth = isHovered ? 5 : 4;
        ctx.beginPath();
        ctx.arc(item.x, item.y, isHovered ? item.radius + 2 : item.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    // Live pulsing player marker
    if (this.latestPlayerPos) {
      const pm = worldToMinimap(this.latestPlayerPos.x, this.latestPlayerPos.y, worldW, worldH, size);
      const pulse = (Math.sin(performance.now() * 0.006) + 1) / 2;

      ctx.fillStyle = `rgba(224, 65, 55, ${0.22 + (1 - pulse) * 0.25})`;
      ctx.beginPath();
      ctx.arc(pm.x, pm.y, 15 + pulse * 11, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fffaf0';
      ctx.strokeStyle = '#2f2014';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(pm.x, pm.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e04137';
      ctx.beginPath();
      ctx.arc(pm.x, pm.y, 7.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _setupJoystick() {
    const isTouchDevice =
      window.matchMedia?.('(pointer: coarse)').matches || 'ontouchstart' in window;

    const base = document.createElement('div');
    base.className = 'hud-joystick-floating';
    base.setAttribute('aria-hidden', 'true');

    for (const dir of ['up', 'down', 'left', 'right']) {
      const tick = document.createElement('span');
      tick.className = `hud-joy-tick hud-joy-tick-${dir}`;
      base.appendChild(tick);
    }

    const knob = document.createElement('div');
    knob.className = 'hud-joystick-knob';
    base.appendChild(knob);
    this.root.appendChild(base);

    const maxRadius = 38;
    const dragThreshold = 6;
    let activePointerId = null;
    let originX = 0;
    let originY = 0;
    let hasDragged = false;

    const emitVec = (x, y) => {
      this.scene.get('VillageScene')?.events.emit('hud:joystick', { x, y });
    };

    const isUiBlocked = () =>
      Boolean(
        this.uiHooks.isPortfolioOpen?.() ||
          this.uiHooks.isDialogueOpen?.() ||
          this.uiHooks.isExitConfirmOpen?.(),
      );

    const onPointerDown = (e) => {
      if (activePointerId !== null) return;
      const isTouchPointer = e.pointerType === 'touch' || e.pointerType === 'pen';
      if (!isTouchPointer && !isTouchDevice) return;
      if (isUiBlocked() || isPointerOverUI(e.target)) return;
      if (!isPointInJoystickZone(e.clientX, e.clientY, window.innerWidth, window.innerHeight)) {
        return;
      }

      const origin = clampFloatingJoystickOrigin(
        e.clientX,
        e.clientY,
        window.innerWidth,
        window.innerHeight,
        56,
      );
      activePointerId = e.pointerId;
      originX = origin.x;
      originY = origin.y;
      hasDragged = false;

      base.style.left = `${originX}px`;
      base.style.top = `${originY}px`;
      knob.style.transform = 'translate(0px, 0px)';
      base.classList.add('is-visible');
    };

    const onPointerMove = (e) => {
      if (e.pointerId !== activePointerId) return;
      let dx = e.clientX - originX;
      let dy = e.clientY - originY;
      const dist = Math.hypot(dx, dy);
      if (dist >= dragThreshold) {
        hasDragged = true;
      }
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      if (hasDragged) {
        emitVec(dx / maxRadius, dy / maxRadius);
      }
    };

    const onPointerEnd = (e) => {
      if (e.pointerId !== activePointerId) return;
      activePointerId = null;
      hasDragged = false;
      base.classList.remove('is-visible');
      knob.style.transform = 'translate(0px, 0px)';
      emitVec(0, 0);
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerEnd, { passive: true });

    this._destroyJoystick = () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      base.remove();
      this._destroyJoystick = null;
    };
  }
}
