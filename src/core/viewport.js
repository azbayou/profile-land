import { tileDistance } from './BlueprintLoader.js';

/**
 * Adaptive zoom curve: ~0.9–1.0 on desktop (>= 1024px) and ~0.55–0.78 on narrower mobile screens.
 */
export function computeResponsiveZoom(viewportWidth, viewportHeight = 800) {
  const w = Math.max(320, Number(viewportWidth) || 320);
  const h = Math.max(320, Number(viewportHeight) || 320);
  const limiting = Math.min(w, h * 1.35);

  if (w >= 1024) {
    const t = Math.min(1, (limiting - 720) / 720);
    return Number((0.9 + t * 0.1).toFixed(2));
  }

  const t = Math.max(0, Math.min(1, (w - 360) / (1023 - 360)));
  return Number((0.58 + t * 0.2).toFixed(2));
}

/**
 * Checks whether a clicked building is within the allowed Euclidean tile distance.
 */
export function evaluateBuildingClick(playerTile, building, maxTiles = 20) {
  if (!playerTile || !building?.entranceTile) {
    return { allowed: false, distanceTiles: Infinity, message: 'Cannot reach that building.' };
  }

  const dist = tileDistance(playerTile, building.entranceTile);
  if (dist > maxTiles) {
    return {
      allowed: false,
      distanceTiles: dist,
      message: `Too far away! Walk closer to visit ${building.label}.`,
    };
  }

  return {
    allowed: true,
    distanceTiles: dist,
    message: null,
  };
}

/**
 * Sanitizes player-entered character name for safe display across HUD, nameplate, and dialogues.
 */
export function sanitizePlayerName(raw, fallback = 'Adventurer', maxLength = 20) {
  const cleaned = String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
  return cleaned || fallback;
}

/**
 * Replaces `{playerName}` tokens inside NPC dialogue lines with the sanitized player name.
 */
export function formatDialogueLines(lines, playerName) {
  const safeName = sanitizePlayerName(playerName);
  if (!Array.isArray(lines)) return [];
  return lines.map((line) => String(line ?? '').replaceAll('{playerName}', safeName));
}

/**
 * Isolates world clicks when the user interacts with HTML overlay controls.
 */
export function isPointerOverUI(target) {
  if (!target || typeof target.closest !== 'function') return false;
  return Boolean(target.closest('#ui-overlay button, #ui-overlay a, #ui-overlay .rpg-interactive, #ui-overlay .rpg-modal-backdrop'));
}
