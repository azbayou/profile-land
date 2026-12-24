export class ExitConfirmModal {
  constructor({ overlay }) {
    this.overlay = overlay;
    this.backdrop = null;
  }

  isOpen() {
    return Boolean(this.backdrop);
  }

  open({ onStay = null, onConfirmExit = null } = {}) {
    this.close();

    const backdrop = document.createElement('div');
    backdrop.className = 'rpg-modal-backdrop rpg-interactive';
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) {
        this.close();
        onStay?.();
      }
    });

    const card = document.createElement('div');
    card.className = 'rpg-confirm-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'Return to classic portfolio');

    const title = document.createElement('h3');
    title.className = 'rpg-confirm-title';
    title.textContent = 'Leave the village?';

    const desc = document.createElement('p');
    desc.className = 'rpg-body';
    desc.textContent = 'Ascend through the clouds to Bayu’s web profile?';

    const actions = document.createElement('div');
    actions.className = 'rpg-confirm-actions';

    const stayBtn = document.createElement('button');
    stayBtn.type = 'button';
    stayBtn.className = 'rpg-btn rpg-btn-secondary';
    stayBtn.textContent = 'Stay';
    stayBtn.addEventListener('click', () => {
      this.close();
      onStay?.();
    });

    const exitBtn = document.createElement('button');
    exitBtn.type = 'button';
    exitBtn.className = 'rpg-btn rpg-btn-primary';
    exitBtn.textContent = 'Ascend ↑';
    exitBtn.addEventListener('click', () => {
      this.close();
      onConfirmExit?.();
    });

    actions.append(stayBtn, exitBtn);
    card.append(title, desc, actions);
    backdrop.appendChild(card);
    this.overlay.appendChild(backdrop);
    this.backdrop = backdrop;
  }

  close() {
    if (this.backdrop) {
      this.backdrop.remove();
      this.backdrop = null;
    }
  }
}
