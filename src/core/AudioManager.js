import { AUDIO_CONFIG } from '../config/audioConfig.js';
import { ProceduralSynth } from './ProceduralSynth.js';

const SLOTS = ['bgm', 'footstep', 'buildingClick', 'typewriter'];

export class AudioManager {
  constructor({ config = AUDIO_CONFIG, synth = new ProceduralSynth(), phaserSound = null } = {}) {
    this.config = config;
    this.synth = synth;
    this.phaserSound = phaserSound;
    this.muted = false;
    this.externalReady = new Map(SLOTS.map((s) => [s, false]));
    this.activeBgmSound = null;
  }

  setPhaserSound(phaserSound) {
    this.phaserSound = phaserSound;
    if (this.phaserSound) {
      this.phaserSound.mute = this.muted;
    }
  }

  unlock() {
    if (this.synth && typeof this.synth.unlock === 'function') {
      this.synth.unlock();
    }
    if (this.phaserSound && typeof this.phaserSound.unlock === 'function') {
      this.phaserSound.unlock();
    }
  }

  markExternalReady(slot, ok) {
    if (!SLOTS.includes(slot)) return;
    this.externalReady.set(slot, Boolean(ok));
  }

  getBackend(slot) {
    const slotCfg = this.config?.[slot];
    const hasSources = Array.isArray(slotCfg?.sources) && slotCfg.sources.length > 0;
    if (hasSources && this.externalReady.get(slot)) {
      return 'external';
    }
    return 'synth';
  }

  _effectiveVolume(slot) {
    const master = Number.isFinite(this.config?.masterVolume) ? this.config.masterVolume : 0.7;
    const slotVol = Number.isFinite(this.config?.[slot]?.volume) ? this.config[slot].volume : 0.3;
    return this.muted ? 0 : Math.max(0, Math.min(1, master * slotVol));
  }

  startBgm() {
    if (this.config?.bgm?.enabled === false) return;
    const volume = this._effectiveVolume('bgm');
    if (this.getBackend('bgm') === 'external' && this.phaserSound) {
      if (this.phaserSound.locked && typeof this.phaserSound.once === 'function') {
        if (!this._waitingUnlockBgm) {
          this._waitingUnlockBgm = true;
          this.phaserSound.once('unlocked', () => {
            this._waitingUnlockBgm = false;
            this.startBgm();
          });
        }
        return;
      }
      this.synth?.stopBgm?.();
      if (!this.activeBgmSound && typeof this.phaserSound.add === 'function') {
        this.activeBgmSound = this.phaserSound.add('audio_bgm', {
          loop: this.config.bgm.loop !== false,
          volume,
        });
      }
      if (this.activeBgmSound && !this.activeBgmSound.isPlaying) {
        this.activeBgmSound.play({ loop: this.config.bgm.loop !== false, volume });
      }
      return;
    }
    this.synth?.startBgm?.(volume);
  }

  stopBgm() {
    if (this.activeBgmSound && typeof this.activeBgmSound.stop === 'function') {
      this.activeBgmSound.stop();
    }
    this.synth?.stopBgm?.();
  }

  playSfx(slot) {
    if (this.muted || !SLOTS.includes(slot) || slot === 'bgm') return;
    const volume = this._effectiveVolume(slot);

    if (this.getBackend(slot) === 'external' && this.phaserSound && typeof this.phaserSound.play === 'function') {
      this.phaserSound.play(`audio_${slot}`, { volume });
      return;
    }

    if (!this.synth) return;
    if (slot === 'footstep') this.synth.playFootstep?.(volume);
    else if (slot === 'buildingClick') this.synth.playBuildingClick?.(volume);
    else if (slot === 'typewriter') this.synth.playTypewriter?.(volume);
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    this.synth?.setMuted?.(this.muted);
    if (this.phaserSound) {
      this.phaserSound.mute = this.muted;
    }
    if (this.activeBgmSound && typeof this.activeBgmSound.setVolume === 'function') {
      this.activeBgmSound.setVolume(this._effectiveVolume('bgm'));
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  isMuted() {
    return this.muted;
  }
}
