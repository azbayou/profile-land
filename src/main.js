import Phaser from 'phaser';
import './style.css';
import { AudioManager } from './core/AudioManager.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { CharacterSelectScene } from './scenes/CharacterSelectScene.js';
import { VineCurtainScene } from './scenes/VineCurtainScene.js';
import { VillageScene } from './scenes/VillageScene.js';
import { HudScene } from './scenes/HudScene.js';
import { DialogueBox } from './ui/DialogueBox.js';
import { PortfolioModal } from './ui/PortfolioModal.js';
import { ExitConfirmModal } from './ui/ExitConfirmModal.js';
import { CloudCurtainController } from './core/cloudCurtainRenderer.js';

const overlay = document.getElementById('ui-overlay');
const audioManager = new AudioManager();

let toastTimer = null;
function showToast(message) {
  if (!overlay || !message) return;
  overlay.querySelectorAll('.rpg-toast').forEach((el) => el.remove());
  if (toastTimer) clearTimeout(toastTimer);

  const el = document.createElement('div');
  el.className = 'rpg-toast';
  el.textContent = message;
  overlay.appendChild(el);

  toastTimer = setTimeout(() => {
    el.remove();
    toastTimer = null;
  }, 2800);
}

const dialogueBox = new DialogueBox({ overlay, audioManager });
const portfolioModal = new PortfolioModal({ overlay, showToast });
const exitConfirmModal = new ExitConfirmModal({ overlay });
const cloudCurtain = new CloudCurtainController();

function fadeOutHudLayer() {
  overlay?.querySelectorAll('.hud-layer').forEach((el) => el.classList.add('hud-fading-out'));
}

const uiHooks = {
  openPortfolioModal: (sectionId, data) => portfolioModal.open(sectionId, data),
  openDialogue: (opts) => dialogueBox.open(opts),
  openExitConfirm: (opts) => exitConfirmModal.open(opts),
  closeAllModals: () => {
    portfolioModal.close();
    dialogueBox.close();
    exitConfirmModal.close();
  },
  isPortfolioOpen: () => portfolioModal.isOpen(),
  isDialogueOpen: () => dialogueBox.isOpen(),
  isExitConfirmOpen: () => exitConfirmModal.isOpen(),
  startCloudAscent: ({ theme = 'light', mode = 'ascent', onCovered = null } = {}) => {
    fadeOutHudLayer();
    if (mode === 'quick') {
      cloudCurtain.playClose(theme, onCovered);
    } else {
      cloudCurtain.setAscentProgress(0, theme);
    }
  },
  updateCloudAscent: (progress, theme = 'light') => {
    cloudCurtain.setAscentProgress(progress, theme);
  },
  completeCloudAscent: (theme = 'light', onCovered = null) => {
    cloudCurtain.finishAscent(theme, onCovered);
  },
  showToast,
};

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  backgroundColor: '#dff2e1',
  scale: {
    mode: Phaser.Scale.RESIZE,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: '100%',
    height: '100%',
  },
  scene: [BootScene, TitleScene, CharacterSelectScene, VineCurtainScene, VillageScene, HudScene],
});

game.registry.set('audioManager', audioManager);
game.registry.set('uiHooks', uiHooks);

game.events.on('portfolio:updated', (freshData) => {
  if (portfolioModal.isOpen()) {
    portfolioModal.refresh(freshData);
  }
});

// Landscape fullscreen lock helper & responsive orientation refresh
async function tryLockLandscapeFullscreen() {
  try {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
  } catch {
    // Fullscreen may be unavailable or denied on some browsers (e.g. iOS Safari).
  }
  try {
    await screen.orientation?.lock?.('landscape');
  } catch {
    // Orientation lock is optional; CSS rotate overlay handles unsupported devices.
  }
  game.scale.refresh();
}

document.getElementById('force-landscape-btn')?.addEventListener('click', tryLockLandscapeFullscreen);

const onOrientationResize = () => {
  setTimeout(() => game.scale.refresh(), 120);
};
window.addEventListener('orientationchange', onOrientationResize);
window.addEventListener('resize', onOrientationResize);
