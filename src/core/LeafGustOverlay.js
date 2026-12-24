export const LEAF_GUST_INTERVAL_MS = 60000;
export const LEAF_GUST_INITIAL_DELAY_MS = 3500;

/**
 * Generates a staggered breeze gust of small green leaves (kinds 0, 1) and
 * pink sakura petals (kinds 2, 3) drifting diagonally top-left -> bottom-right.
 */
export function createLeafGustParticles(viewportW = 1280, viewportH = 720, count = 22, rng = Math.random) {
  const w = Math.max(320, Number(viewportW) || 1280);
  const h = Math.max(320, Number(viewportH) || 720);
  const n = Math.max(1, Math.floor(Number(count) || 22));
  const scaleFactor = Math.max(0.75, Math.min(1.25, w / 1000));

  const leaves = [];
  for (let i = 0; i < n; i += 1) {
    // Balanced mix: ~55% green (0,1), ~45% pink (2,3)
    const mod = i % 11;
    const kind = mod < 3 ? 0 : mod < 6 ? 1 : mod < 9 ? 2 : 3;
    const fromLeft = rng() < 0.55;
    leaves.push({
      kind,
      delay: rng() * 2.0,
      dur: 2.8 + rng() * 1.1,
      x0: fromLeft ? -22 : -10 + rng() * w * 0.72,
      y0: fromLeft ? -10 + rng() * h * 0.65 : -22,
      vx: (240 + rng() * 120) * scaleFactor,
      vy: (120 + rng() * 85) * scaleFactor,
      size: 12 + rng() * 5,
      amp: 12 + rng() * 14,
      freq: 1.8 + rng() * 1.2,
      phase: rng() * Math.PI * 2,
      rot0: rng() * Math.PI * 2,
      rotSpeed: (rng() * 2 - 1) * 2.3,
      tumbleFreq: 1.3 + rng() * 1.1,
      tumblePhase: rng() * Math.PI * 2,
    });
  }
  return leaves;
}

/**
 * Evaluates a single leaf's position, tilt, tumble foreshortening, and fade alpha
 * at `elapsedSec` seconds after the gust started. Returns null when inactive.
 */
export function sampleLeafState(leaf, elapsedSec) {
  if (!leaf) return null;
  const age = elapsedSec - leaf.delay;
  if (age < 0 || age > leaf.dur) return null;

  const p = age / leaf.dur;
  let alpha = 1;
  if (p < 0.12) alpha = p / 0.12;
  else if (p > 0.85) alpha = (1 - p) / 0.15;
  alpha = Math.max(0, Math.min(1, alpha));

  const flutter = Math.sin(age * leaf.freq + leaf.phase) * leaf.amp;
  const x = leaf.x0 + leaf.vx * age + flutter * 0.35;
  const y = leaf.y0 + leaf.vy * age + flutter * 0.9;
  const scaleY = 0.55 + 0.45 * Math.abs(Math.cos(age * leaf.tumbleFreq + leaf.tumblePhase));
  const rotationRad = leaf.rot0 + leaf.rotSpeed * age;

  return { x, y, size: leaf.size, scaleY, rotationRad, alpha };
}

function drawPolygon(ctx, pts) {
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i += 1) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function buildLeafSpriteCanvas(kind) {
  const sz = 96;
  const canvas = document.createElement('canvas');
  canvas.width = sz;
  canvas.height = sz;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;
  const cx = sz / 2;
  const cy = sz / 2;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 0) {
    // Pointed green leaf
    const pts = [
      [cx - 34, cy + 4],
      [cx - 22, cy - 14],
      [cx - 2, cy - 20],
      [cx + 18, cy - 13],
      [cx + 34, cy - 2],
      [cx + 18, cy + 12],
      [cx - 2, cy + 18],
      [cx - 22, cy + 14],
    ];
    drawPolygon(ctx, pts);
    ctx.fillStyle = '#86ad56';
    ctx.fill();
    drawPolygon(ctx, [
      [cx - 30, cy + 4],
      [cx + 30, cy - 1],
      [cx + 16, cy + 11],
      [cx - 2, cy + 17],
      [cx - 22, cy + 13],
    ]);
    ctx.fillStyle = '#62873d';
    ctx.fill();
    drawPolygon(ctx, [
      [cx - 18, cy - 10],
      [cx + 2, cy - 16],
      [cx + 18, cy - 9],
      [cx - 2, cy - 4],
    ]);
    ctx.fillStyle = 'rgba(172, 206, 118, 0.66)';
    ctx.fill();
    drawPolygon(ctx, pts);
    ctx.strokeStyle = '#2c2014';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#4a3824';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy + 7);
    ctx.lineTo(cx - 32, cy + 4);
    ctx.stroke();
    ctx.strokeStyle = '#3e5926';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy + 3);
    ctx.lineTo(cx + 26, cy - 2);
    ctx.moveTo(cx - 6, cy + 1);
    ctx.lineTo(cx + 4, cy - 8);
    ctx.moveTo(cx - 4, cy + 2);
    ctx.lineTo(cx + 6, cy + 8);
    ctx.stroke();
  } else if (kind === 1) {
    // Oval olive leaf
    const pts = [
      [cx - 30, cy + 6],
      [cx - 24, cy - 14],
      [cx - 2, cy - 22],
      [cx + 20, cy - 14],
      [cx + 31, cy + 2],
      [cx + 18, cy + 18],
      [cx - 4, cy + 22],
      [cx - 24, cy + 16],
    ];
    drawPolygon(ctx, pts);
    ctx.fillStyle = '#789c4d';
    ctx.fill();
    drawPolygon(ctx, [
      [cx - 26, cy + 5],
      [cx + 26, cy + 1],
      [cx + 16, cy + 16],
      [cx - 4, cy + 20],
      [cx - 22, cy + 14],
    ]);
    ctx.fillStyle = '#587836';
    ctx.fill();
    ctx.fillStyle = 'rgba(162, 194, 108, 0.65)';
    ctx.beginPath();
    ctx.ellipse(cx - 3, cy - 8, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPolygon(ctx, pts);
    ctx.strokeStyle = '#2c2014';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#4a3824';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx - 40, cy + 10);
    ctx.lineTo(cx - 28, cy + 5);
    ctx.stroke();
    ctx.strokeStyle = '#385020';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy + 4);
    ctx.lineTo(cx + 22, cy + 1);
    ctx.stroke();
  } else if (kind === 2) {
    // Notched pink sakura petal
    const pts = [
      [cx - 30, cy + 8],
      [cx - 20, cy - 10],
      [cx - 4, cy - 18],
      [cx + 14, cy - 17],
      [cx + 28, cy - 10],
      [cx + 19, cy - 1],
      [cx + 29, cy + 8],
      [cx + 14, cy + 17],
      [cx - 6, cy + 18],
      [cx - 22, cy + 14],
    ];
    drawPolygon(ctx, pts);
    ctx.fillStyle = '#f7b8cc';
    ctx.fill();
    drawPolygon(ctx, [
      [cx - 26, cy + 8],
      [cx + 18, cy],
      [cx + 26, cy + 7],
      [cx + 12, cy + 15],
      [cx - 6, cy + 17],
      [cx - 22, cy + 13],
    ]);
    ctx.fillStyle = '#eb93b0';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 228, 237, 0.75)';
    ctx.beginPath();
    ctx.ellipse(cx - 1, cy - 6.5, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPolygon(ctx, pts);
    ctx.strokeStyle = '#6b3b4c';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#c86d8c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 6);
    ctx.lineTo(cx + 6, cy + 2);
    ctx.stroke();
  } else {
    // Curved blush sakura petal
    const pts = [
      [cx - 28, cy + 4],
      [cx - 16, cy - 14],
      [cx + 6, cy - 18],
      [cx + 26, cy - 8],
      [cx + 30, cy + 4],
      [cx + 16, cy + 16],
      [cx - 6, cy + 16],
      [cx - 22, cy + 12],
    ];
    drawPolygon(ctx, pts);
    ctx.fillStyle = '#fbd0de';
    ctx.fill();
    drawPolygon(ctx, [
      [cx - 24, cy + 5],
      [cx + 24, cy + 3],
      [cx + 14, cy + 15],
      [cx - 6, cy + 15],
      [cx - 20, cy + 10],
    ]);
    ctx.fillStyle = '#ee9fb9';
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 245, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy - 6.5, 13, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    drawPolygon(ctx, pts);
    ctx.strokeStyle = '#6b3b4c';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.strokeStyle = '#d47c99';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy + 4);
    ctx.lineTo(cx + 10, cy + 1);
    ctx.stroke();
  }

  return canvas;
}

/**
 * Lightweight, non-interactive canvas overlay that plays a gentle breeze of small
 * green & pink leaves across the viewport every 60 seconds (0% CPU between gusts).
 */
export class LeafGustOverlay {
  constructor(parentEl, { intervalMs = LEAF_GUST_INTERVAL_MS, initialDelayMs = LEAF_GUST_INITIAL_DELAY_MS } = {}) {
    this.parentEl = parentEl;
    this.intervalMs = intervalMs;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'hud-leaf-canvas';
    this.canvas.setAttribute('aria-hidden', 'true');
    this.ctx = this.canvas.getContext('2d');
    this.sprites = [0, 1, 2, 3].map((k) => buildLeafSpriteCanvas(k));

    this.particles = [];
    this.gustStartMs = 0;
    this.gustDurationSec = 0;
    this.rafId = null;
    this.viewW = 1280;
    this.viewH = 720;

    this._onResize = () => this._resize();
    this._resize();
    parentEl.appendChild(this.canvas);
    window.addEventListener('resize', this._onResize);

    this.initialTimer = setTimeout(() => {
      if (!document.hidden) this.triggerGust();
    }, initialDelayMs);
    this.intervalTimer = setInterval(() => {
      if (!document.hidden) this.triggerGust();
    }, this.intervalMs);
  }

  _resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    this.viewW = Math.max(320, window.innerWidth || 1280);
    this.viewH = Math.max(320, window.innerHeight || 720);
    this.canvas.width = Math.round(this.viewW * dpr);
    this.canvas.height = Math.round(this.viewH * dpr);
    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  triggerGust(count = 22) {
    this.particles = createLeafGustParticles(this.viewW, this.viewH, count);
    this.gustStartMs = performance.now();
    this.gustDurationSec = Math.max(...this.particles.map((p) => p.delay + p.dur)) + 0.1;
    if (!this.rafId) {
      this.rafId = requestAnimationFrame((now) => this._tick(now));
    }
  }

  _tick(now) {
    this.rafId = null;
    const ctx = this.ctx;
    if (!ctx) return;

    const elapsedSec = (now - this.gustStartMs) / 1000;
    ctx.clearRect(0, 0, this.viewW, this.viewH);

    for (let i = 0; i < this.particles.length; i += 1) {
      const leaf = this.particles[i];
      const st = sampleLeafState(leaf, elapsedSec);
      if (!st || st.alpha <= 0.01) continue;
      if (st.x < -40 || st.x > this.viewW + 40 || st.y < -40 || st.y > this.viewH + 40) continue;

      const sp = this.sprites[leaf.kind];
      ctx.save();
      ctx.globalAlpha = st.alpha;
      ctx.translate(st.x, st.y);
      ctx.rotate(st.rotationRad);
      ctx.scale(1, st.scaleY);
      ctx.drawImage(sp, -st.size / 2, -st.size / 2, st.size, st.size);
      ctx.restore();
    }

    if (elapsedSec < this.gustDurationSec) {
      this.rafId = requestAnimationFrame((t) => this._tick(t));
    } else {
      ctx.clearRect(0, 0, this.viewW, this.viewH);
      this.particles = [];
    }
  }

  destroy() {
    if (this.initialTimer) {
      clearTimeout(this.initialTimer);
      this.initialTimer = null;
    }
    if (this.intervalTimer) {
      clearInterval(this.intervalTimer);
      this.intervalTimer = null;
    }
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('resize', this._onResize);
    this.canvas?.remove();
  }
}
