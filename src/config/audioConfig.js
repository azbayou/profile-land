export const AUDIO_CONFIG = {
  masterVolume: 0.7,
  bgm: {
    enabled: true,
    loop: true,
    volume: 0.35,
    // Drop files in public/audio/ and list formats for cross-browser playback:
    // e.g. ['./audio/bgm.ogg', './audio/bgm.mp3']
    sources: [],
  },
  footstep: {
    volume: 0.25,
    sources: [], // e.g. ['./audio/footstep.ogg', './audio/footstep.mp3']
  },
  buildingClick: {
    volume: 0.45,
    sources: [], // e.g. ['./audio/building-click.ogg', './audio/building-click.mp3']
  },
  typewriter: {
    volume: 0.2,
    sources: [], // e.g. ['./audio/typewriter.ogg', './audio/typewriter.mp3']
  },
};
