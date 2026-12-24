export const THEME_STORAGE_KEY = 'theme';
export const PROFILE_PROTOTYPE_PATH = 'https://bay.is-a.dev/';
export const GAME_ENTRY_PATH = './index.html';

function normalizeTheme(raw) {
  const value = String(raw ?? '').trim().toLowerCase();
  if (value === 'dark' || value === 'light') return value;
  return null;
}

/**
 * Resolves active weather theme ('light' | 'dark').
 * Precedence: ?theme= query param -> localStorage('theme') -> prefersDark -> 'light'.
 */
export function resolveSavedTheme({ search = '', storage = null, prefersDark = false } = {}) {
  try {
    const params = new URLSearchParams(search || '');
    const fromQuery = normalizeTheme(params.get('theme'));
    if (fromQuery) return fromQuery;
  } catch {
    // Ignore malformed search strings.
  }

  if (storage && typeof storage.getItem === 'function') {
    try {
      const fromStorage = normalizeTheme(storage.getItem(THEME_STORAGE_KEY));
      if (fromStorage) return fromStorage;
    } catch {
      // Ignore storage access errors.
    }
  }

  return prefersDark ? 'dark' : 'light';
}

/**
 * Returns true when the page URL requests the cloud-parting entrance animation.
 */
export function shouldPlayCloudEntry(search = '') {
  try {
    const params = new URLSearchParams(search || '');
    return params.get('from') === 'game' || params.get('reveal') === '1';
  } catch {
    return false;
  }
}

/**
 * Builds the exit URL from the game to the cloud-themed web profile.
 */
export function buildProfileExitUrl({
  theme = 'light',
  basePath = PROFILE_PROTOTYPE_PATH,
  hash = '',
} = {}) {
  const safeTheme = normalizeTheme(theme) || 'light';
  const rawHash = String(hash ?? '').trim();
  const safeHash = rawHash ? (rawHash.startsWith('#') ? rawHash : `#${rawHash}`) : '';
  const sep = basePath.includes('?') ? '&' : '?';
  return `${basePath}${sep}from=game&theme=${safeTheme}${safeHash}`;
}

/**
 * Computes a 14-bank volumetric cloud curtain layout across 3 depth layers.
 * Layer 2 (front center sealers) parts first, Layer 1 (mid banks) follows,
 * and Layer 0 (outer horizon banks) sweeps clear last.
 */
export function computeCloudCurtainLayout(width = 1280, height = 720) {
  const w = Math.max(320, Number(width) || 1280);
  const h = Math.max(320, Number(height) || 720);
  const cx = w / 2;
  const cy = h / 2;
  const baseW = Math.max(w, h * 1.15);
  const baseH = Math.max(h, w * 0.56);

  // Normalized coordinates relative to viewport center:
  // cxOff/cyOff = closed position multiplier of (w, h)
  // oxOff/oyOff = open position multiplier of (w, h)
  const defs = [
    // Layer 0: Back outer banks (4 clouds sealing corners & full perimeter)
    { id: 'l0_tl', layer: 0, variant: 0, cxOff: -0.26, cyOff: -0.24, oxOff: -1.16, oyOff: -0.96, wMul: 0.96, hMul: 0.92, cScale: 1.05, oScale: 1.24, cAlpha: 0.96, oAlpha: 0.2, delayMs: 190, durationMs: 1020 },
    { id: 'l0_tr', layer: 0, variant: 1, cxOff: 0.26, cyOff: -0.24, oxOff: 1.16, oyOff: -0.96, wMul: 0.96, hMul: 0.92, cScale: 1.05, oScale: 1.24, cAlpha: 0.96, oAlpha: 0.2, delayMs: 210, durationMs: 1040 },
    { id: 'l0_bl', layer: 0, variant: 2, cxOff: -0.28, cyOff: 0.26, oxOff: -1.18, oyOff: 0.98, wMul: 0.98, hMul: 0.94, cScale: 1.08, oScale: 1.26, cAlpha: 0.98, oAlpha: 0.2, delayMs: 180, durationMs: 980 },
    { id: 'l0_br', layer: 0, variant: 0, cxOff: 0.28, cyOff: 0.26, oxOff: 1.18, oyOff: 0.98, wMul: 0.98, hMul: 0.94, cScale: 1.08, oScale: 1.26, cAlpha: 0.98, oAlpha: 0.2, delayMs: 235, durationMs: 1060 },

    // Layer 1: Mid side & horizon banks (6 clouds)
    { id: 'l1_left', layer: 1, variant: 1, cxOff: -0.28, cyOff: 0.0, oxOff: -1.18, oyOff: 0.06, wMul: 0.88, hMul: 0.86, cScale: 1.02, oScale: 1.22, cAlpha: 0.97, oAlpha: 0.14, delayMs: 105, durationMs: 930 },
    { id: 'l1_right', layer: 1, variant: 2, cxOff: 0.28, cyOff: 0.02, oxOff: 1.18, oyOff: 0.08, wMul: 0.88, hMul: 0.86, cScale: 1.02, oScale: 1.22, cAlpha: 0.97, oAlpha: 0.14, delayMs: 115, durationMs: 940 },
    { id: 'l1_top_l', layer: 1, variant: 2, cxOff: -0.14, cyOff: -0.32, oxOff: -0.52, oyOff: -1.18, wMul: 0.86, hMul: 0.78, cScale: 1.0, oScale: 1.2, cAlpha: 0.96, oAlpha: 0.12, delayMs: 135, durationMs: 960 },
    { id: 'l1_top_r', layer: 1, variant: 0, cxOff: 0.15, cyOff: -0.31, oxOff: 0.56, oyOff: -1.18, wMul: 0.86, hMul: 0.78, cScale: 1.0, oScale: 1.2, cAlpha: 0.96, oAlpha: 0.12, delayMs: 155, durationMs: 975 },
    { id: 'l1_bot_l', layer: 1, variant: 0, cxOff: -0.16, cyOff: 0.34, oxOff: -0.58, oyOff: 1.16, wMul: 0.9, hMul: 0.8, cScale: 1.04, oScale: 1.22, cAlpha: 0.98, oAlpha: 0.15, delayMs: 92, durationMs: 905 },
    { id: 'l1_bot_r', layer: 1, variant: 1, cxOff: 0.16, cyOff: 0.33, oxOff: 0.58, oyOff: 1.16, wMul: 0.9, hMul: 0.8, cScale: 1.04, oScale: 1.22, cAlpha: 0.98, oAlpha: 0.15, delayMs: 120, durationMs: 925 },

    // Layer 2: Front center sealers (4 overlapping clouds parting first)
    { id: 'l2_cl', layer: 2, variant: 0, cxOff: -0.13, cyOff: 0.01, oxOff: -1.04, oyOff: -0.18, wMul: 0.78, hMul: 0.76, cScale: 1.0, oScale: 1.26, cAlpha: 0.99, oAlpha: 0.0, delayMs: 0, durationMs: 840 },
    { id: 'l2_cr', layer: 2, variant: 1, cxOff: 0.13, cyOff: -0.01, oxOff: 1.04, oyOff: 0.16, wMul: 0.78, hMul: 0.76, cScale: 1.0, oScale: 1.26, cAlpha: 0.99, oAlpha: 0.0, delayMs: 20, durationMs: 855 },
    { id: 'l2_ct', layer: 2, variant: 2, cxOff: 0.0, cyOff: -0.14, oxOff: -0.14, oyOff: -1.08, wMul: 0.84, hMul: 0.74, cScale: 1.02, oScale: 1.25, cAlpha: 0.98, oAlpha: 0.0, delayMs: 42, durationMs: 880 },
    { id: 'l2_cb', layer: 2, variant: 1, cxOff: 0.01, cyOff: 0.15, oxOff: 0.14, oyOff: 1.08, wMul: 0.86, hMul: 0.76, cScale: 1.02, oScale: 1.25, cAlpha: 0.99, oAlpha: 0.0, delayMs: 65, durationMs: 895 },
  ];

  return defs.map((d) => ({
    id: d.id,
    layer: d.layer,
    variant: d.variant,
    closedX: Math.round(cx + d.cxOff * w),
    closedY: Math.round(cy + d.cyOff * h),
    openX: Math.round(cx + d.oxOff * w),
    openY: Math.round(cy + d.oyOff * h),
    widthPx: Math.round(baseW * d.wMul),
    heightPx: Math.round(baseH * d.hMul),
    closedScale: d.cScale,
    openScale: d.oScale,
    closedAlpha: d.cAlpha,
    openAlpha: d.oAlpha,
    delayMs: d.delayMs,
    durationMs: d.durationMs,
  }));
}

const AI_KEYWORD_RE = /\b(?:ai|llm|rag|agent|agentic|ml|machine learning|nlp|chatbot|gpt|gemini|openai|langchain)\b/i;
const DATA_KEYWORD_RE = /\b(?:kafka|airflow|bigquery|dbt|etl|elt|pipeline|spark|warehouse|sql|data engineer|postgres|postgresql|docker|snowflake|pubsub)\b/i;

/**
 * Categorizes a portfolio project into 'ai', 'data', or 'analytics'.
 */
export function classifyProjectCategory(project) {
  const haystack = [project?.title, project?.tools, project?.overview]
    .map((part) => String(part ?? ''))
    .join(' ');
  if (AI_KEYWORD_RE.test(haystack)) return 'ai';
  if (DATA_KEYWORD_RE.test(haystack)) return 'data';
  return 'analytics';
}

/**
 * Resolves project image URLs, handling Sheets =IMAGE("...") formulas and Drive sharing links.
 */
export function resolveProjectImageUrl(rawInput) {
  if (typeof rawInput !== 'string') {
    return { primary: '', fallback: '' };
  }
  let url = rawInput.trim();
  if (!url || url === '#') {
    return { primary: '', fallback: '' };
  }

  const formulaMatch = url.match(/^=IMAGE\s*\(\s*["']([^"']+)["']/i);
  if (formulaMatch && formulaMatch[1]) {
    url = formulaMatch[1].trim();
  }
  if (!url || url === '#') {
    return { primary: '', fallback: '' };
  }

  if (/^(?:javascript|data|vbscript)\s*:/i.test(url)) {
    return { primary: '', fallback: '' };
  }

  const driveMatch =
    url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    url.match(/drive\.google\.com\/(?:open|uc|thumbnail)\?(?:[^#]*&)?id=([a-zA-Z0-9_-]+)/i) ||
    url.match(/lh3\.googleusercontent\.com\/d\/([a-zA-Z0-9_-]+)/i);

  if (driveMatch && driveMatch[1]) {
    const fileId = driveMatch[1];
    return {
      primary: `https://lh3.googleusercontent.com/d/${fileId}=w1200`,
      fallback: `https://drive.google.com/thumbnail?id=${fileId}&sz=w1200`,
    };
  }

  if (!/^(?:https?:\/\/|mailto:)/i.test(url) && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(url)) {
    return { primary: '', fallback: '' };
  }

  return { primary: url, fallback: '' };
}

/**
 * Validates CV URLs and produces Drive direct-download links when applicable.
 */
export function resolveDriveCvLinks(rawUrl) {
  const trimmed = String(rawUrl ?? '').trim();
  if (!trimmed || trimmed === '#') {
    return { viewUrl: '', downloadUrl: '' };
  }
  if (/^(?:javascript|data|vbscript)\s*:/i.test(trimmed)) {
    return { viewUrl: '', downloadUrl: '' };
  }
  if (!/^(?:https?:\/\/|mailto:)/i.test(trimmed) && /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return { viewUrl: '', downloadUrl: '' };
  }
  const driveMatch =
    trimmed.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i) ||
    trimmed.match(/drive\.google\.com\/[^\s#]*[?&]id=([a-zA-Z0-9_-]+)/i);

  const downloadUrl =
    driveMatch && driveMatch[1]
      ? `https://drive.google.com/uc?export=download&id=${driveMatch[1]}`
      : trimmed;

  return { viewUrl: trimmed, downloadUrl };
}
