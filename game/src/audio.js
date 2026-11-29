// Tumbleforge — sound. All audio is synthesised with WebAudio: no files, no network.
// Thuds, creaks, clicks, pops and a little fanfare for challenge wins.

export function createAudio() {
  const audio = {
    ctx: null,
    muted: false,
    master: null,
    enabled: false,
  };
  return audio;
}

function ensureCtx(audio) {
  if (audio.ctx) return audio.ctx;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio.ctx = new Ctx();
    audio.master = audio.ctx.createGain();
    audio.master.gain.value = 0.5;
    audio.master.connect(audio.ctx.destination);
    audio.enabled = true;
  } catch {
    audio.ctx = null;
  }
  return audio.ctx;
}

export function unlockAudio(audio) {
  const ctx = ensureCtx(audio);
  if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
  return audio.muted;
}

function noiseBuffer(ctx, seconds = 0.3) {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function playNoise(audio, { duration = 0.15, freq = 800, gain = 0.3, type = 'lowpass' }) {
  const ctx = ensureCtx(audio);
  if (!ctx || audio.muted || !audio.enabled) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, duration + 0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  src.connect(filter).connect(g).connect(audio.master);
  src.start(now);
  src.stop(now + duration + 0.05);
}

function playTone(audio, { freq = 440, endFreq = null, duration = 0.12, gain = 0.25, type = 'sine' }) {
  const ctx = ensureCtx(audio);
  if (!ctx || audio.muted || !audio.enabled) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + duration);
  osc.connect(g).connect(audio.master);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

// ---- the game's sounds ----
export function playThud(audio, strength) {
  // strength 0..1 from impact size.
  playNoise(audio, { duration: 0.12 + strength * 0.12, freq: 300 + strength * 400, gain: 0.12 + strength * 0.35 });
  playTone(audio, { freq: 120 + strength * 60, endFreq: 55, duration: 0.14, gain: 0.2 + strength * 0.25, type: 'triangle' });
}

export function playCreak(audio) {
  playTone(audio, { freq: 180, endFreq: 90, duration: 0.25, gain: 0.08, type: 'sawtooth' });
}

export function playClick(audio) {
  playTone(audio, { freq: 880, duration: 0.05, gain: 0.12, type: 'square' });
}

export function playPop(audio) {
  playTone(audio, { freq: 320, endFreq: 900, duration: 0.09, gain: 0.2, type: 'sine' });
}

export function playBoom(audio) {
  playNoise(audio, { duration: 0.7, freq: 220, gain: 0.55 });
  playTone(audio, { freq: 90, endFreq: 28, duration: 0.6, gain: 0.5, type: 'sine' });
  playNoise(audio, { duration: 0.25, freq: 3000, gain: 0.18, type: 'highpass' });
}

export function playChime(audio) {
  playTone(audio, { freq: 660, duration: 0.18, gain: 0.18 });
  setTimeout(() => playTone(audio, { freq: 880, duration: 0.2, gain: 0.18 }), 120);
  setTimeout(() => playTone(audio, { freq: 1320, duration: 0.3, gain: 0.16 }), 260);
}

export function playFail(audio) {
  playTone(audio, { freq: 220, endFreq: 110, duration: 0.35, gain: 0.2, type: 'triangle' });
}
