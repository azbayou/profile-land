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
