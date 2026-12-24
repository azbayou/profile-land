export function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h, s, l };
}

function hueToRgb(p, q, t) {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

export function hslToRgb(h, s, l) {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s === 0) {
    const v = Math.round(l * 255);
    return { r: v, g: v, b: v };
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return {
    r: Math.round(hueToRgb(p, q, hn + 1 / 3) * 255),
    g: Math.round(hueToRgb(p, q, hn) * 255),
    b: Math.round(hueToRgb(p, q, hn - 1 / 3) * 255),
  };
}

function parseHexColor(hex) {
  if (typeof hex !== 'string') return null;
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return null;
  const r = Number.parseInt(clean.slice(0, 2), 16);
  const g = Number.parseInt(clean.slice(2, 4), 16);
  const b = Number.parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return null;
  return { r, g, b };
}

function isSkinTone(h, s, l) {
  return h >= 12 && h <= 42 && s >= 0.2 && s <= 0.65 && l >= 0.58 && l <= 0.9;
}

/**
 * Recolors saturated outfit pixels while preserving transparency, dark-ink outlines, and skin tones.
 */
export function shiftOutfitPixels(rgbaData, { outfitHueShift = 0, paletteSwap = null } = {}) {
  const out = new Uint8ClampedArray(rgbaData);
  const swaps = [];
  if (paletteSwap && typeof paletteSwap === 'object') {
    for (const [fromHex, toHex] of Object.entries(paletteSwap)) {
      const from = parseHexColor(fromHex);
      const to = parseHexColor(toHex);
      if (from && to) swaps.push({ from, to });
    }
  }

  for (let i = 0; i < out.length; i += 4) {
    const a = out[i + 3];
    if (a === 0) continue;

    const r = out[i];
    const g = out[i + 1];
    const b = out[i + 2];

    const { h, s, l } = rgbToHsl(r, g, b);

    // Protect dark-ink outlines and near-black/near-white shading
    if (l < 0.28 || l > 0.94) continue;

    // Exact/near palette swap first
    let swapped = false;
    for (const { from, to } of swaps) {
      const dist = Math.abs(r - from.r) + Math.abs(g - from.g) + Math.abs(b - from.b);
      if (dist <= 36) {
        out[i] = to.r;
        out[i + 1] = to.g;
        out[i + 2] = to.b;
        swapped = true;
        break;
      }
    }
    if (swapped) continue;

    // Skip skin-like tones and low-saturation grays
    if (s < 0.16 || isSkinTone(h, s, l)) continue;

    if (outfitHueShift !== 0) {
      const shifted = hslToRgb(h + outfitHueShift, s, l);
      out[i] = shifted.r;
      out[i + 1] = shifted.g;
      out[i + 2] = shifted.b;
    }
  }

  return out;
}

function drawAccessory(ctx, frameX, frameY, w, h, accessory) {
  const cx = frameX + w / 2;
  ctx.save();
  ctx.strokeStyle = '#2b2d42';
  ctx.lineWidth = Math.max(2, Math.round(w * 0.032));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (accessory === 'hat') {
    // Cozy rounded leaf-beret hat
    const topY = frameY + h * 0.22;
    ctx.fillStyle = '#e07a8a';
    ctx.beginPath();
    ctx.ellipse(cx, topY + 6, w * 0.22, h * 0.085, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#88d498';
    ctx.beginPath();
    ctx.ellipse(cx + w * 0.07, topY - 1, w * 0.06, h * 0.032, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'scarf') {
    const neckY = frameY + h * 0.56;
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.roundRect(cx - w * 0.14, neckY, w * 0.28, h * 0.07, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#7a5195';
    ctx.beginPath();
    ctx.roundRect(cx + w * 0.04, neckY + h * 0.05, w * 0.08, h * 0.12, 3);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'ribbon') {
    const sc = Math.max(1, w / 101);
    const ry = frameY + h * 0.215;
    ctx.lineWidth = Math.max(2, Math.round(w * 0.015));
    ctx.fillStyle = '#d4a373';
    ctx.beginPath();
    ctx.ellipse(cx - 6 * sc, ry, 6 * sc, 4 * sc, -0.2, 0, Math.PI * 2);
    ctx.ellipse(cx + 6 * sc, ry, 6 * sc, 4 * sc, 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff8e7';
    ctx.beginPath();
    ctx.arc(cx, ry, 3.2 * sc, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (accessory === 'bag') {
    ctx.fillStyle = '#b57c58';
    ctx.beginPath();
    ctx.roundRect(cx + w * 0.11, frameY + h * 0.62, w * 0.11, h * 0.12, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

/**
 * Creates a new Canvas spritesheet for a villager variant using outfit palette-swap + accessory overlay.
 */
export function generateVillagerVariantCanvas(sourceImage, variantConfig = {}, frameSize = { w: 96, h: 112 }) {
  const width = sourceImage.width || sourceImage.naturalWidth || frameSize.w;
  const height = sourceImage.height || sourceImage.naturalHeight || frameSize.h;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(sourceImage, 0, 0, width, height);

  const imgData = ctx.getImageData(0, 0, width, height);
  const shifted = shiftOutfitPixels(imgData.data, variantConfig);
  imgData.data.set(shifted);
  ctx.putImageData(imgData, 0, 0);

  if (variantConfig.accessory) {
    const cols = Math.max(1, Math.floor(width / frameSize.w));
    const rows = Math.max(1, Math.floor(height / frameSize.h));
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        drawAccessory(ctx, c * frameSize.w, r * frameSize.h, frameSize.w, frameSize.h, variantConfig.accessory);
      }
    }
  }

  return canvas;
}
