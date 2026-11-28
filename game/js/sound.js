// sound.js — WebAudio synth SFX + a quiet bassline loop for Turkey Trot 4.
// No external files, no network: every sound is synthesised at runtime.
// Optional embedded earshot samples (base64 ogg) can be registered via
// registerSamples({gobble, pickup, caught}) — they replace the synth twin.
let ctx = null;
let muted = false;
let musicTimer = null;
let musicOn = false;
const samples = {};

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, vol = 0.15, filterFreq = 1200, delay = 0) {
  if (muted) return;
  const ac = audio();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filt = ac.createBiquadFilter();
  filt.type = 'lowpass';
  filt.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.value = vol;
  src.connect(filt).connect(gain).connect(ac.destination);
  src.start(t0);
}

function playSample(name) {
  if (muted || !samples[name]) return false;
  const ac = audio();
  if (!ac) return false;
  ac.decodeAudioData(samples[name].slice(0)).then((buf) => {
    const src = ac.createBufferSource();
    src.buffer = buf;
    src.connect(ac.destination);
    src.start();
  }).catch(() => {});
  return true;
}

export const sfx = {
  registerSamples(map) {
    for (const [name, b64] of Object.entries(map)) {
      try {
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        samples[name] = bytes.buffer;
      } catch { /* keep synth fallback */ }
    }
  },
  hasSample(name) { return !!samples[name]; },
  setMuted(m) { muted = m; if (m) stopMusic(); else if (musicOn) startMusic(); },
  isMuted() { return muted; },
  unlock() { audio(); },
  gobble() {
    if (playSample('gobble')) return;
    tone(520, 0.09, 'square', 0.16, 300);
    tone(430, 0.09, 'square', 0.16, 260, 0.09);
    tone(620, 0.14, 'square', 0.16, 320, 0.18);
  },
  pickup(combo = 1) {
    if (playSample('pickup')) return;
    const base = 660 + Math.min(combo, 8) * 40;
    tone(base, 0.08, 'sine', 0.18);
    tone(base * 1.5, 0.12, 'sine', 0.15, null, 0.06);
  },
  golden() { tone(880, 0.1, 'triangle', 0.2); tone(1320, 0.16, 'triangle', 0.18, null, 0.08); tone(1760, 0.2, 'sine', 0.12, null, 0.16); },
  dash() { noiseBurst(0.16, 0.12, 2400); },
  hit() { tone(160, 0.25, 'sawtooth', 0.22, 60); noiseBurst(0.2, 0.18, 700); },
  caught() {
    if (playSample('caught')) return;
    tone(392, 0.22, 'sawtooth', 0.2, 300);
    tone(311, 0.22, 'sawtooth', 0.2, 240, 0.2);
    tone(233, 0.4, 'sawtooth', 0.2, 120, 0.4);
  },
  alarm() { tone(980, 0.12, 'square', 0.1); tone(740, 0.12, 'square', 0.1, null, 0.14); },
  rescue() { tone(523, 0.12, 'triangle', 0.18); tone(659, 0.12, 'triangle', 0.18, null, 0.1); tone(784, 0.2, 'triangle', 0.18, null, 0.2); },
  shield() { tone(440, 0.15, 'triangle', 0.15, 880); },
  cloak() { tone(1200, 0.3, 'sine', 0.1, 300); },
  bomb() { noiseBurst(0.4, 0.22, 500); tone(90, 0.4, 'sine', 0.25, 40); },
  stageClear() {
    tone(523, 0.12, 'triangle', 0.18);
    tone(659, 0.12, 'triangle', 0.18, null, 0.1);
    tone(784, 0.12, 'triangle', 0.18, null, 0.2);
    tone(1046, 0.25, 'triangle', 0.18, null, 0.3);
  },
  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, null, i * 0.13));
  },
  click() { tone(800, 0.05, 'sine', 0.1); },
};

const BASSLINE = [110, 0, 131, 0, 98, 0, 147, 0, 110, 0, 131, 165, 98, 0, 123, 0];
export function startMusic() {
  if (musicOn || muted) return;
  const ac = audio();
  if (!ac) return;
  musicOn = true;
  let step = 0;
  musicTimer = window.setInterval(() => {
    if (muted) return;
    const f = BASSLINE[step % BASSLINE.length];
    if (f) tone(f, 0.22, 'triangle', 0.05);
    step++;
  }, 240);
}
export function stopMusic() {
  musicOn = false;
  if (musicTimer !== null) { window.clearInterval(musicTimer); musicTimer = null; }
}
