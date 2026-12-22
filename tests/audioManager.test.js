import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AudioManager } from '../src/core/AudioManager.js';
import { AUDIO_CONFIG } from '../src/config/audioConfig.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function createMockSynth() {
  const calls = [];
  return {
    calls,
    unlock: () => calls.push(['unlock']),
    startBgm: (v) => calls.push(['startBgm', v]),
    stopBgm: () => calls.push(['stopBgm']),
    playFootstep: (v) => calls.push(['playFootstep', v]),
    playBuildingClick: (v) => calls.push(['playBuildingClick', v]),
    playTypewriter: (v) => calls.push(['playTypewriter', v]),
    setMuted: (m) => calls.push(['setMuted', m]),
  };
}

function createMockPhaserSound() {
  const calls = [];
  return {
    calls,
    mute: false,
    play: (key, opts) => calls.push(['play', key, opts]),
    add: (key, opts) => {
      calls.push(['add', key, opts]);
      return {
        isPlaying: false,
        play: (o) => calls.push(['bgmPlay', o]),
        stop: () => calls.push(['bgmStop']),
        setVolume: (v) => calls.push(['bgmVolume', v]),
      };
    },
  };
}

test('default empty sources route every slot to synth backend', () => {
  const synth = createMockSynth();
  const manager = new AudioManager({ synth });
  for (const slot of ['bgm', 'footstep', 'buildingClick', 'typewriter']) {
    assert.equal(manager.getBackend(slot), 'synth');
  }
  manager.playSfx('footstep');
  assert.equal(synth.calls[0][0], 'playFootstep');
});

test('partial swap routes ready external slot to phaserSound while others stay on synth', () => {
  const synth = createMockSynth();
  const phaserSound = createMockPhaserSound();
  const config = {
    masterVolume: 0.8,
    bgm: { enabled: true, loop: true, volume: 0.5, sources: ['./audio/bgm.ogg', './audio/bgm.mp3'] },
    footstep: { volume: 0.25, sources: [] },
    buildingClick: { volume: 0.45, sources: [] },
    typewriter: { volume: 0.2, sources: [] },
  };

  const manager = new AudioManager({ config, synth, phaserSound });
  manager.markExternalReady('bgm', true);
  assert.equal(manager.getBackend('bgm'), 'external');
  assert.equal(manager.getBackend('footstep'), 'synth');

  manager.startBgm();
  assert.ok(phaserSound.calls.some((c) => c[0] === 'bgmPlay'));
  manager.playSfx('buildingClick');
  assert.ok(synth.calls.some((c) => c[0] === 'playBuildingClick'));
});

test('failed external slot falls back to synth without affecting other working slots', () => {
  const synth = createMockSynth();
  const phaserSound = createMockPhaserSound();
  const config = {
    masterVolume: 1,
    bgm: { enabled: true, loop: true, volume: 0.5, sources: ['./audio/missing.ogg'] },
    footstep: { volume: 0.4, sources: ['./audio/step.ogg'] },
    buildingClick: { volume: 0.4, sources: [] },
    typewriter: { volume: 0.2, sources: [] },
  };

  const manager = new AudioManager({ config, synth, phaserSound });
  manager.markExternalReady('bgm', false);
  manager.markExternalReady('footstep', true);

  assert.equal(manager.getBackend('bgm'), 'synth');
  assert.equal(manager.getBackend('footstep'), 'external');
  manager.startBgm();
  assert.ok(synth.calls.some((c) => c[0] === 'startBgm'));
  manager.playSfx('footstep');
  assert.ok(phaserSound.calls.some((c) => c[0] === 'play' && c[1] === 'audio_footstep'));
});

test('mute silences both synth and external backends and toggles cleanly', () => {
  const synth = createMockSynth();
  const phaserSound = createMockPhaserSound();
  const manager = new AudioManager({ synth, phaserSound });

  assert.equal(manager.isMuted(), false);
  assert.equal(manager.toggleMute(), true);
  assert.equal(phaserSound.mute, true);
  manager.playSfx('footstep');
  assert.equal(synth.calls.filter((c) => c[0] === 'playFootstep').length, 0);
  assert.equal(manager.toggleMute(), false);
  assert.equal(phaserSound.mute, false);
});

test('AUDIO_CONFIG configures bgm soundtrack pointing to existing public/audio/bgm.mp3', () => {
  assert.equal(AUDIO_CONFIG.bgm.enabled, true);
  assert.equal(AUDIO_CONFIG.bgm.loop, true);
  assert.deepEqual(AUDIO_CONFIG.bgm.sources, ['./audio/bgm.mp3']);
  const mp3Path = path.join(ROOT, 'public', 'audio', 'bgm.mp3');
  assert.ok(fs.existsSync(mp3Path), `Missing soundtrack file: ${mp3Path}`);
});
