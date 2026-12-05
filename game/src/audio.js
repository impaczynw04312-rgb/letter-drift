// Sound, synthesized live with WebAudio: no audio files, no network. Picking
// tiles climbs a scale, banking a word arpeggiates, quests chime. The context
// is created on the first user gesture, as browsers require.
import { MUTE_KEY } from './config.js';

let ctx = null;
let muted = false;
try {
  muted = window.localStorage.getItem(MUTE_KEY) === '1';
} catch {
  muted = false;
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Storage can be off; the mute then lasts this visit only.
  }
  return muted;
}

function ensureContext() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return null;
  ctx = new AudioCtor();
  return ctx;
}

/** One soft synth note. freq in Hz, delay/duration in seconds. */
function note(freq, { delay = 0, duration = 0.16, type = 'sine', gain = 0.12 } = {}) {
  if (muted) return;
  const audio = ensureContext();
  if (!audio) return;
  const start = audio.currentTime + delay;
  const osc = audio.createOscillator();
  const amp = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  amp.gain.setValueAtTime(0, start);
  amp.gain.linearRampToValueAtTime(gain, start + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(amp).connect(audio.destination);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

// A major pentatonic ladder for tile picks: longer word, higher note.
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659];

export const sfx = {
  /** Picking the nth tile of a word. */
  pick(n) {
    note(SCALE[Math.min(Math.max(n - 1, 0), SCALE.length - 1)], { duration: 0.12, type: 'triangle' });
  },
  unpick() {
    note(220, { duration: 0.08, type: 'triangle', gain: 0.07 });
  },
  /** Banking a word: a rising arpeggio, taller for longer words. */
  submit(length) {
    const steps = Math.min(length, 6);
    for (let i = 0; i < steps; i += 1) {
      note(SCALE[i] * 2, { delay: i * 0.055, duration: 0.22, type: 'triangle', gain: 0.11 });
    }
  },
  bad() {
    note(160, { duration: 0.18, type: 'sawtooth', gain: 0.05 });
    note(120, { delay: 0.07, duration: 0.2, type: 'sawtooth', gain: 0.05 });
  },
  quest() {
    [523, 659, 784, 1047].forEach((freq, i) =>
      note(freq, { delay: i * 0.08, duration: 0.3, type: 'sine', gain: 0.13 }));
  },
  levelUp() {
    [392, 523, 659, 784].forEach((freq, i) =>
      note(freq, { delay: i * 0.07, duration: 0.28, type: 'triangle', gain: 0.12 }));
  },
  clock() {
    note(880, { duration: 0.12, gain: 0.09 });
    note(1175, { delay: 0.1, duration: 0.18, gain: 0.09 });
  },
  frost() {
    note(1568, { duration: 0.35, gain: 0.06 });
    note(2093, { delay: 0.06, duration: 0.35, gain: 0.05 });
  },
  tick() {
    note(990, { duration: 0.06, type: 'square', gain: 0.04 });
  },
  end() {
    [659, 523, 440, 523].forEach((freq, i) =>
      note(freq, { delay: i * 0.16, duration: 0.34, type: 'triangle', gain: 0.12 }));
  },
  start() {
    [330, 440, 523].forEach((freq, i) =>
      note(freq, { delay: i * 0.07, duration: 0.22, type: 'triangle', gain: 0.11 }));
  },
};
