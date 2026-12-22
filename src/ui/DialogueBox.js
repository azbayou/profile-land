export class DialogueBox {
  constructor({ overlay, audioManager = null }) {
    this.overlay = overlay;
    this.audioManager = audioManager;
    this.el = null;
    this.lines = [];
    this.lineIdx = 0;
    this.charIdx = 0;
    this.timer = null;
    this.onClose = null;
    this.isTyping = false;
  }

  isOpen() {
    return Boolean(this.el);
  }

  open({ speakerName, role, lines = [], onClose = null }) {
    this.close();
    this.lines = Array.isArray(lines) && lines.length > 0 ? lines : ['...'];
    this.lineIdx = 0;
    this.onClose = onClose;

    const card = document.createElement('div');
    card.className = 'rpg-dialogue rpg-interactive';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', `${speakerName} dialogue`);

    const header = document.createElement('div');
    header.className = 'rpg-dialogue-header';
    const nameEl = document.createElement('span');
    nameEl.className = 'rpg-dialogue-name';
    nameEl.textContent = speakerName || 'Villager';
    const roleEl = document.createElement('span');
    roleEl.className = 'rpg-dialogue-role';
    roleEl.textContent = role || '';
    header.append(nameEl, roleEl);

    const textEl = document.createElement('p');
    textEl.className = 'rpg-dialogue-text';

    const footer = document.createElement('div');
    footer.className = 'rpg-dialogue-footer';
    const hint = document.createElement('span');
    hint.className = 'rpg-dialogue-hint';
    hint.textContent = 'Tap / E / Enter / Space ▸';
    footer.appendChild(hint);

    card.append(header, textEl, footer);
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      this.advance();
    });

    this.onKeyDown = (e) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'KeyE') {
        e.preventDefault();
        this.advance();
      } else if (e.code === 'Escape') {
        this.close();
      }
    };
    window.addEventListener('keydown', this.onKeyDown);

    this.overlay.appendChild(card);
    this.el = card;
    this.textEl = textEl;
    this.hintEl = hint;

    this._startTypingLine();
  }

  _startTypingLine() {
    this._clearTimer();
    const line = this.lines[this.lineIdx] ?? '';
    this.charIdx = 0;
    this.isTyping = true;
    this.textEl.textContent = '';
    this.hintEl.textContent =
      this.lineIdx < this.lines.length - 1
        ? 'Tap / E / Enter / Space ▸'
        : 'Tap / E / Enter / Space to close';

    this.timer = setInterval(() => {
      this.charIdx += 1;
      this.textEl.textContent = line.slice(0, this.charIdx);
      if (this.charIdx % 3 === 0) {
        this.audioManager?.playSfx('typewriter');
      }
      if (this.charIdx >= line.length) {
        this._clearTimer();
        this.isTyping = false;
      }
    }, 24);
  }

  _clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  advance() {
    if (!this.isOpen()) return;
    if (this.isTyping) {
      this._clearTimer();
      this.textEl.textContent = this.lines[this.lineIdx] ?? '';
      this.isTyping = false;
      return;
    }

    if (this.lineIdx < this.lines.length - 1) {
      this.lineIdx += 1;
      this._startTypingLine();
    } else {
      this.close();
    }
  }

  close() {
    this._clearTimer();
    if (this.onKeyDown) {
      window.removeEventListener('keydown', this.onKeyDown);
      this.onKeyDown = null;
    }
    if (this.el) {
      this.el.remove();
      this.el = null;
    }
    const cb = this.onClose;
    this.onClose = null;
    if (typeof cb === 'function') cb();
  }
}
