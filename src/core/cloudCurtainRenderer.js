import { computeCloudCurtainLayout } from './cloudTransition.js';

function clamp01(v) {
  return Math.max(0, Math.min(1, Number(v) || 0));
}

function easeInOutCubic(t) {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutCubic(t) {
  const x = clamp01(t);
  return 1 - Math.pow(1 - x, 3);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function createSeededRandom(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Generates a soft volumetric multi-lobe cumulus cloud sprite onto an offscreen canvas.
 */
export function buildVolumetricCloudCanvas(theme = 'light', variant = 0) {
  const W = 560;
  const H = 340;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  const isDark = theme === 'dark';
  const rand = createSeededRandom(101 + variant * 97 + (isDark ? 500 : 0));

  const lobeSets = [
    // Variant 0: Wide plush cumulus pillow (for sea-of-clouds ridges)
    [
      [0.16, 0.62, 0.18, 0.24],
      [0.3, 0.42, 0.21, 0.28],
      [0.48, 0.3, 0.23, 0.31],
      [0.65, 0.4, 0.21, 0.28],
      [0.82, 0.58, 0.19, 0.25],
      [0.28, 0.68, 0.25, 0.24],
      [0.52, 0.69, 0.28, 0.24],
      [0.74, 0.68, 0.24, 0.23],
    ],
    // Variant 1: Tall buoyant cauliflower peak
    [
      [0.18, 0.62, 0.19, 0.24],
      [0.33, 0.46, 0.2, 0.27],
      [0.46, 0.28, 0.21, 0.32],
      [0.61, 0.34, 0.21, 0.3],
      [0.76, 0.52, 0.2, 0.26],
      [0.3, 0.7, 0.26, 0.23],
      [0.52, 0.7, 0.27, 0.23],
      [0.72, 0.69, 0.24, 0.23],
    ],
    // Variant 2: Dense rolling cloud bank
    [
      [0.15, 0.58, 0.19, 0.25],
      [0.3, 0.42, 0.21, 0.28],
      [0.47, 0.38, 0.24, 0.3],
      [0.65, 0.44, 0.22, 0.28],
      [0.83, 0.58, 0.2, 0.25],
      [0.29, 0.7, 0.26, 0.23],
      [0.52, 0.71, 0.28, 0.23],
      [0.73, 0.7, 0.24, 0.22],
    ],
  ];

  const lobes = lobeSets[variant % lobeSets.length];

  const drawRadialEllipse = (cx, cy, rx, ry, stops) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    const grad = ctx.createRadialGradient(0, -rx * 0.08, rx * 0.06, 0, 0, rx);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // 1. Soft atmospheric underside / belly shading
  for (const [nx, ny, nrx, nry] of lobes) {
    const cx = nx * W + (rand() - 0.5) * 14;
    const cy = (ny + 0.07) * H + (rand() - 0.5) * 6;
    const rx = nrx * W * 1.1;
    const ry = nry * H * 1.06;
    drawRadialEllipse(
      cx,
      cy,
      rx,
      ry,
      isDark
        ? [
            [0, 'rgba(4, 8, 18, 0.98)'],
            [0.56, 'rgba(9, 15, 30, 0.8)'],
            [1, 'rgba(7, 11, 20, 0)'],
          ]
        : [
            [0, 'rgba(78, 104, 158, 0.92)'],
            [0.56, 'rgba(116, 142, 192, 0.56)'],
            [1, 'rgba(142, 168, 212, 0)'],
          ],
    );
  }

  // 2. Main dense volumetric cloud body
  for (const [nx, ny, nrx, nry] of lobes) {
    const cx = nx * W + (rand() - 0.5) * 10;
    const cy = ny * H + (rand() - 0.5) * 6;
    const rx = nrx * W;
    const ry = nry * H;
    drawRadialEllipse(
      cx,
      cy,
      rx,
      ry,
      isDark
        ? [
            [0, 'rgba(36, 52, 82, 0.96)'],
            [0.62, 'rgba(22, 34, 58, 0.85)'],
            [0.86, 'rgba(14, 22, 42, 0.36)'],
            [1, 'rgba(14, 22, 42, 0)'],
          ]
        : [
            [0, 'rgba(240, 245, 255, 0.98)'],
            [0.58, 'rgba(198, 214, 242, 0.86)'],
            [0.86, 'rgba(128, 152, 202, 0.44)'],
            [1, 'rgba(128, 152, 202, 0)'],
          ],
    );
  }

  // 3. Upper sunlit / moonlight crown rim highlight
  for (let i = 0; i < lobes.length; i += 1) {
    const [nx, ny, nrx, nry] = lobes[i];
    if (ny > 0.56) continue;
    const cx = (nx + 0.03) * W;
    const cy = (ny - 0.085) * H;
    const rx = nrx * W * 0.78;
    const ry = nry * H * 0.64;
    drawRadialEllipse(
      cx,
      cy,
      rx,
      ry,
      isDark
        ? [
            [0, 'rgba(154, 186, 224, 0.66)'],
            [0.48, 'rgba(100, 138, 184, 0.3)'],
            [1, 'rgba(71, 85, 105, 0)'],
          ]
        : [
            [0, 'rgba(255, 254, 245, 0.99)'],
            [0.48, 'rgba(255, 245, 208, 0.62)'],
            [1, 'rgba(255, 244, 214, 0)'],
          ],
    );
  }

  return canvas;
}

/**
 * Generates a midpoint-displacement lightning bolt polyline with delicate branches.
 */
export function generateLightningBolt(startX, startY, endX, endY, seed = 1) {
  const rand = createSeededRandom(seed);
  const subdivide = (points, spread, depth) => {
    if (depth <= 0) return points;
    const out = [points[0]];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const mx = (a.x + b.x) / 2 + (rand() - 0.5) * spread;
      const my = (a.y + b.y) / 2 + (rand() - 0.5) * spread * 0.35;
      out.push({ x: mx, y: my }, b);
    }
    return subdivide(out, spread * 0.52, depth - 1);
  };

  const main = subdivide(
    [
      { x: startX, y: startY },
      { x: endX, y: endY },
    ],
    Math.max(40, Math.abs(endY - startY) * 0.28),
    5,
  );

  const branches = [];
  const branchCount = 2 + Math.floor(rand() * 2);
  for (let i = 0; i < branchCount; i += 1) {
    const idx = Math.floor(main.length * (0.25 + rand() * 0.45));
    const origin = main[Math.min(main.length - 2, Math.max(1, idx))];
    const dir = rand() > 0.5 ? 1 : -1;
    const bEndX = origin.x + dir * (40 + rand() * 95);
    const bEndY = origin.y + 45 + rand() * 110;
    branches.push(subdivide([origin, { x: bEndX, y: bEndY }], 38, 3));
  }

  return { main, branches };
}

export function drawLightningBolt(ctx, bolt, alpha = 1) {
  if (!bolt || alpha <= 0.01) return;
  const strokePath = (pts, width, color) => {
    if (pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  };

  ctx.save();
  // Soft cyan outer glow
  ctx.globalAlpha = alpha * 0.55;
  strokePath(bolt.main, 9, '#38bdf8');
  for (const b of bolt.branches) {
    strokePath(b, 5, '#38bdf8');
  }
  // Crisp white-blue core
  ctx.globalAlpha = alpha;
  strokePath(bolt.main, 2.4, '#f0f9ff');
  for (const b of bolt.branches) {
    strokePath(b, 1.3, '#e0f2fe');
  }
  ctx.restore();
}

export class CloudCurtainController {
  constructor({ container = null, canvas = null } = {}) {
    this.ownsDom = false;
    this.container = container;
    this.canvas = canvas;
    this.ctx = null;
    this.sprites = { light: null, dark: null };
    this.photoSprites = { light: [], dark: [] };
    this.photoLoaded = { light: [false, false, false], dark: [false, false, false] };
    this.boltSprites = { fork: null, arc: null };
    this.boltLoaded = { fork: false, arc: false };
    this.preloadStarted = { light: false, dark: false };
    this.isVisible = false;
    this.activeBoltKind = 'fork';
    this.width = 1280;
    this.height = 720;
    this.dpr = 1;
    this.layout = [];
    this.rafId = null;
    this.currentTheme = 'light';
    this.lastProgress = 0;
    this.activeBolt = null;
    this.boltStartAt = 0;
    this.boltDurationMs = 340;
    this.firedThresholds = new Set();
    this.reducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    this._onResize = () => {
      if (!this.container || this.container.style.display === 'none') return;
      this._resize();
      if (this.rafId === null) {
        this._renderFrame(this.currentTheme, this.lastProgress, 0);
      }
    };
  }

  _ensureDom() {
    if (!this.container) {
      const root = document.createElement('div');
      root.className = 'cloud-curtain-root';
      root.setAttribute('aria-hidden', 'true');
      Object.assign(root.style, {
        position: 'fixed',
        inset: '0',
        width: '100vw',
        height: '100dvh',
        zIndex: '9999',
        pointerEvents: 'none',
        display: 'none',
        overflow: 'hidden',
      });
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, {
        display: 'block',
        width: '100%',
        height: '100%',
      });
      root.appendChild(canvas);
      document.body.appendChild(root);
      this.container = root;
      this.canvas = canvas;
      this.ownsDom = true;
    } else if (!this.canvas) {
      this.canvas = this.container.querySelector('canvas');
      if (!this.canvas) {
        this.canvas = document.createElement('canvas');
        Object.assign(this.canvas.style, { display: 'block', width: '100%', height: '100%' });
        this.container.appendChild(this.canvas);
      }
    }
    if (!this.ctx) {
      this.ctx = this.canvas.getContext('2d');
      window.addEventListener('resize', this._onResize);
    }
    this._resize();
  }

  _resize() {
    if (!this.canvas) return;
    this.width = Math.max(320, window.innerWidth || 1280);
    this.height = Math.max(320, window.innerHeight || 720);
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.layout = computeCloudCurtainLayout(this.width, this.height);
  }

  preload(theme = 'light') {
    if (typeof Image === 'undefined') return Promise.resolve();
    const key = theme === 'dark' ? 'dark' : 'light';
    const pending = [];

    if (!this.preloadStarted[key]) {
      this.preloadStarted[key] = true;
      for (let i = 0; i < 3; i += 1) {
        const img = new Image();
        img.decoding = 'async';
        this.photoSprites[key][i] = img;
        pending.push(
          new Promise((resolve) => {
            img.onload = () => {
              this.photoLoaded[key][i] = true;
              if (this.isVisible && this.rafId === null && this.currentTheme === key) {
                this._renderFrame(this.currentTheme, this.lastProgress, 0);
              }
              resolve();
            };
            img.onerror = () => resolve();
          }),
        );
        img.src = `./assets/profile/curtain-cloud-${key}-${i}.webp`;
      }
    }

    if (key === 'dark') {
      for (const kind of ['fork', 'arc']) {
        if (this.boltSprites[kind]) continue;
        const img = new Image();
        img.decoding = 'async';
        this.boltSprites[kind] = img;
        pending.push(
          new Promise((resolve) => {
            img.onload = () => {
              this.boltLoaded[kind] = true;
              resolve();
            };
            img.onerror = () => resolve();
          }),
        );
        img.src = `./assets/profile/lightning-${kind}.webp`;
      }
    }

    return pending.length ? Promise.all(pending) : Promise.resolve();
  }

  _getCloudSprites(theme) {
    const key = theme === 'dark' ? 'dark' : 'light';
    const loaded = this.photoLoaded[key];
    const photos = this.photoSprites[key];
    if (loaded[0] && loaded[1] && loaded[2]) {
      return photos;
    }
    if (!this.sprites[key]) {
      this.sprites[key] = [0, 1, 2].map((variant) => buildVolumetricCloudCanvas(key, variant));
    }
    return [0, 1, 2].map((i) => (loaded[i] && photos[i] ? photos[i] : this.sprites[key][i]));
  }

  _cancelAnim() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  _showOverlay() {
    this._ensureDom();
    this.isVisible = true;
    this.container.style.display = 'block';
    this.container.style.opacity = '1';
    this.container.style.pointerEvents = 'auto';
  }

  _hideOverlay() {
    if (!this.container) return;
    this.isVisible = false;
    this.container.style.display = 'none';
    this.container.style.pointerEvents = 'none';
    this.activeBolt = null;
  }

  _triggerBolt(seedOffset = 1) {
    this.activeBoltKind = seedOffset % 2 === 0 ? 'arc' : 'fork';
    const startX = this.width * (0.28 + ((seedOffset * 0.23) % 0.44));
    const endX = startX + (seedOffset % 2 === 0 ? 55 : -65);
    this.activeBolt = generateLightningBolt(
      startX,
      -20,
      endX,
      this.height * 0.62,
      Math.floor(performance.now()) + seedOffset * 13,
    );
    this.boltStartAt = performance.now();
  }

  _renderBacking(ctx, theme, alpha) {
    if (alpha <= 0.005) return;
    const isDark = theme === 'dark';
    ctx.save();
    ctx.globalAlpha = clamp01(alpha);
    const bg = ctx.createLinearGradient(0, 0, 0, this.height);
    if (isDark) {
      bg.addColorStop(0, '#141b26');
      bg.addColorStop(0.55, '#1e2736');
      bg.addColorStop(1, '#273142');
    } else {
      bg.addColorStop(0, '#e3edf9');
      bg.addColorStop(0.55, '#f4f8fd');
      bg.addColorStop(1, '#ffffff');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, this.width, this.height);
    ctx.restore();
  }

  _renderAccentGlow(ctx, theme, closedness, flashAlpha) {
    if (theme === 'dark') {
      if (flashAlpha > 0.01) {
        const bx = this.activeBolt?.main?.[0]?.x ?? this.width * 0.55;
        const glow = ctx.createRadialGradient(
          bx,
          this.height * 0.16,
          20,
          bx,
          this.height * 0.25,
          Math.max(this.width, this.height) * 0.65,
        );
        glow.addColorStop(0, `rgba(224, 242, 254, ${flashAlpha * 0.42})`);
        glow.addColorStop(0.45, `rgba(148, 197, 253, ${flashAlpha * 0.18})`);
        glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, this.width, this.height);

        const kind = this.activeBoltKind || 'fork';
        const boltImg = this.boltLoaded[kind] ? this.boltSprites[kind] : null;
        if (boltImg && boltImg.naturalWidth > 0) {
          ctx.save();
          ctx.globalCompositeOperation = 'screen';
          ctx.globalAlpha = clamp01(flashAlpha * 0.95);
          const drawW = this.width * (kind === 'arc' ? 0.68 : 0.56);
          const drawH = drawW * (boltImg.naturalHeight / boltImg.naturalWidth);
          const drawX = Math.max(-drawW * 0.18, Math.min(this.width - drawW * 0.82, bx - drawW * 0.5));
          const drawY = kind === 'arc' ? this.height * 0.08 : -this.height * 0.04;
          ctx.drawImage(boltImg, drawX, drawY, drawW, drawH);
          ctx.restore();
        } else {
          drawLightningBolt(ctx, this.activeBolt, flashAlpha);
        }
      }
      return;
    }

    // Soft, organic diffused atmospheric sunlight blooms (zero hard-edged ray lines)
    const strength = Math.max(0.2, clamp01(closedness)) * 0.56;
    const sunX = this.width * 0.55;
    const sunY = this.height * 0.56;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const blooms = [
      { cx: sunX, cy: sunY, rx: Math.max(this.width, this.height) * 0.58, ry: Math.max(this.width, this.height) * 0.52, a: strength * 0.9, c0: 'rgba(255, 253, 240, ', c1: 'rgba(232, 240, 255, ' },
      { cx: sunX + this.width * 0.08, cy: sunY - this.height * 0.22, rx: this.width * 0.36, ry: this.height * 0.55, a: strength * 0.55, c0: 'rgba(255, 250, 232, ', c1: 'rgba(220, 234, 255, ' },
      { cx: sunX - this.width * 0.14, cy: sunY - this.height * 0.16, rx: this.width * 0.3, ry: this.height * 0.48, a: strength * 0.42, c0: 'rgba(248, 251, 255, ', c1: 'rgba(216, 230, 255, ' },
    ];
    for (const b of blooms) {
      ctx.save();
      ctx.translate(b.cx, b.cy);
      ctx.scale(1, b.ry / Math.max(1, b.rx));
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, b.rx);
      g.addColorStop(0, `${b.c0}${b.a})`);
      g.addColorStop(0.42, `${b.c1}${b.a * 0.42})`);
      g.addColorStop(1, `${b.c1}0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, b.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  _computeBoltAlpha(now) {
    if (!this.activeBolt) return 0;
    const elapsed = now - this.boltStartAt;
    if (elapsed >= this.boltDurationMs) {
      this.activeBolt = null;
      return 0;
    }
    const t = elapsed / this.boltDurationMs;
    // Double-pulse crisp lightning decay
    const primary = Math.pow(1 - t, 2.2);
    const flicker = t > 0.18 && t < 0.34 ? 0.85 : 1;
    return clamp01(primary * flicker);
  }

  /**
   * Draws all cloud banks at a given closedness (0 = fully parted open, 1 = fully closed).
   * Optional perCloudT overrides individual cloud openness (0 = closed, 1 = open).
   */
  _renderFrame(theme, closedness, flashAlpha = 0, perCloudOpenT = null) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const key = theme === 'dark' ? 'dark' : 'light';
    const sprites = this._getCloudSprites(key);

    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.width, this.height);

    // Backing mist guarantees zero gaps when closed and fades away cleanly while parting
    const backingAlpha = perCloudOpenT
      ? clamp01(Math.pow(closedness, 1.35) * 1.05)
      : clamp01((closedness - 0.12) / 0.72) * 0.96;
    this._renderBacking(ctx, key, backingAlpha);

    // Draw layer 0 -> 1 -> 2 back to front
    for (let layer = 0; layer <= 2; layer += 1) {
      for (let i = 0; i < this.layout.length; i += 1) {
        const spec = this.layout[i];
        if (spec.layer !== layer) continue;

        const openT = perCloudOpenT ? perCloudOpenT(spec) : 1 - closedness;
        const x = lerp(spec.closedX, spec.openX, openT);
        const y = lerp(spec.closedY, spec.openY, openT);
        const scale = lerp(spec.closedScale, spec.openScale, openT);
        const alpha = lerp(spec.closedAlpha, spec.openAlpha, openT);
        if (alpha <= 0.01) continue;

        const sprite = sprites[spec.variant % sprites.length];
        const drawW = spec.widthPx * scale * 1.32;
        const drawH = spec.heightPx * scale * 1.32;
        const flip = i % 2 === 1 ? -1 : 1;
        const tilt = ((i % 5) - 2) * 0.045;

        ctx.save();
        ctx.globalAlpha = clamp01(alpha);
        ctx.translate(x, y);
        ctx.rotate(tilt);
        ctx.scale(flip, 1);
        ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
        ctx.restore();
      }

      // Render lightning / sunlight accents tucked between mid and front clouds
      if (layer === 1) {
        ctx.globalAlpha = 1;
        this._renderAccentGlow(ctx, key, closedness, flashAlpha);
      }
    }

    ctx.restore();
  }

  paintClosed(theme = 'light') {
    this._cancelAnim();
    this.currentTheme = theme === 'dark' ? 'dark' : 'light';
    this.preload(this.currentTheme);
    this.lastProgress = 1;
    this.firedThresholds.clear();
    this._showOverlay();
    this._renderFrame(this.currentTheme, 1, 0);
  }

  setAscentProgress(progress, theme = 'light') {
    this._cancelAnim();
    this.currentTheme = theme === 'dark' ? 'dark' : 'light';
    this.preload(this.currentTheme);
    const raw = clamp01(progress);
    const eased = easeInOutCubic(raw);
    this.lastProgress = eased;
    this._showOverlay();

    if (this.currentTheme === 'dark') {
      if (raw >= 0.5 && !this.firedThresholds.has('mid')) {
        this.firedThresholds.add('mid');
        this._triggerBolt(2);
      }
      if (raw >= 0.86 && !this.firedThresholds.has('seal')) {
        this.firedThresholds.add('seal');
        this._triggerBolt(5);
      }
    }

    const flashAlpha = this._computeBoltAlpha(performance.now());
    this._renderFrame(this.currentTheme, eased, flashAlpha);
  }

  finishAscent(theme = 'light', onCovered = null) {
    this._cancelAnim();
    this.currentTheme = theme === 'dark' ? 'dark' : 'light';
    this._showOverlay();

    if (this.reducedMotion) {
      this._renderFrame(this.currentTheme, 1, 0);
      setTimeout(() => onCovered?.(), 160);
      return;
    }

    const startProgress = this.lastProgress;
    const durationMs = 320;
    const holdMs = 120;
    const startAt = performance.now();

    if (this.currentTheme === 'dark' && !this.firedThresholds.has('seal')) {
      this.firedThresholds.add('seal');
      this._triggerBolt(7);
    }

    const tick = (now) => {
      const elapsed = now - startAt;
      const t = clamp01(elapsed / durationMs);
      const closedness = lerp(startProgress, 1, easeOutCubic(t));
      this.lastProgress = closedness;
      const flashAlpha = this._computeBoltAlpha(now);
      this._renderFrame(this.currentTheme, closedness, flashAlpha);

      if (elapsed < durationMs + holdMs) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this._renderFrame(this.currentTheme, 1, 0);
        onCovered?.();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  playClose(theme = 'light', onCovered = null, durationMs = 820) {
    this._cancelAnim();
    this.currentTheme = theme === 'dark' ? 'dark' : 'light';
    this.preload(this.currentTheme);
    this.firedThresholds.clear();
    this._showOverlay();

    if (this.reducedMotion) {
      this.container.style.transition = 'opacity 220ms ease';
      this.container.style.opacity = '0';
      this._renderFrame(this.currentTheme, 1, 0);
      requestAnimationFrame(() => {
        this.container.style.opacity = '1';
      });
      setTimeout(() => {
        this.container.style.transition = '';
        onCovered?.();
      }, 240);
      return;
    }

    const startAt = performance.now();
    const tick = (now) => {
      const elapsed = now - startAt;
      const t = clamp01(elapsed / durationMs);
      const closedness = easeInOutCubic(t);
      this.lastProgress = closedness;

      if (this.currentTheme === 'dark' && t >= 0.72 && !this.firedThresholds.has('close')) {
        this.firedThresholds.add('close');
        this._triggerBolt(3);
      }

      const flashAlpha = this._computeBoltAlpha(now);
      this._renderFrame(this.currentTheme, closedness, flashAlpha);

      if (t < 1) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this._renderFrame(this.currentTheme, 1, 0);
        onCovered?.();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  playOpen(theme = 'light', onOpened = null, durationMs = 1280) {
    this._cancelAnim();
    this.currentTheme = theme === 'dark' ? 'dark' : 'light';
    this.preload(this.currentTheme);
    this._showOverlay();

    if (this.reducedMotion) {
      this._renderFrame(this.currentTheme, 1, 0);
      this.container.style.transition = 'opacity 260ms ease';
      requestAnimationFrame(() => {
        this.container.style.opacity = '0';
      });
      setTimeout(() => {
        this.container.style.transition = '';
        this.container.style.opacity = '1';
        this._hideOverlay();
        onOpened?.();
      }, 280);
      return;
    }

    if (this.currentTheme === 'dark') {
      this._triggerBolt(9);
    }

    const maxDelay = this.layout.reduce((m, s) => Math.max(m, s.delayMs), 0);
    const maxFinish = this.layout.reduce((m, s) => Math.max(m, s.delayMs + s.durationMs), durationMs);
    const totalMs = Math.max(durationMs, maxFinish);
    const scaleFactor = durationMs > 0 ? durationMs / Math.max(1, totalMs) : 1;
    const effectiveTotal = Math.max(totalMs, maxDelay + 400);
    const startAt = performance.now();

    const tick = (now) => {
      const elapsed = now - startAt;
      const globalT = clamp01(elapsed / effectiveTotal);
      const closedness = 1 - easeOutCubic(Math.min(1, globalT * 1.18));
      this.lastProgress = closedness;

      const flashAlpha = this._computeBoltAlpha(now);
      this._renderFrame(this.currentTheme, closedness, flashAlpha, (spec) => {
        const localT = clamp01((elapsed - spec.delayMs * Math.min(1, scaleFactor * 1.1)) / spec.durationMs);
        return easeInOutCubic(localT);
      });

      if (elapsed < effectiveTotal) {
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.rafId = null;
        this.lastProgress = 0;
        this._hideOverlay();
        onOpened?.();
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  destroy() {
    this._cancelAnim();
    window.removeEventListener('resize', this._onResize);
    if (this.ownsDom && this.container) {
      this.container.remove();
      this.container = null;
      this.canvas = null;
      this.ctx = null;
    }
  }
}
