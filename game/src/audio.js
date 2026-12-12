// Tiny WebAudio sound effects, synthesized — no audio files needed.
let ctx = null;
let muted = false;

export function setMuted(m) { muted = m; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(gain || 0.08, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export const sfx = {
  step() { tone(180 + Math.random() * 40, 0.05, 'triangle', 0.015); },
  bump() { tone(90, 0.09, 'square', 0.03, 60); },
  ember() { tone(880, 0.14, 'sine', 0.06, 1320); },
  key() { tone(660, 0.12, 'triangle', 0.07); setTimeout(() => tone(990, 0.18, 'triangle', 0.07), 90); },
  unlock() { tone(392, 0.15, 'triangle', 0.08); setTimeout(() => tone(587, 0.22, 'triangle', 0.08), 120); },
  hurt() { tone(220, 0.3, 'sawtooth', 0.07, 70); },
  descend() { tone(523, 0.4, 'sine', 0.08, 196); },
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.08), i * 140)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.08), i * 170)); },
};
