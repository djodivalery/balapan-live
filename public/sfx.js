// Efek suara prosedural (Web Audio API) untuk Balapan Lari Jalanan Malam tanpa file eksternal.
const q = new URLSearchParams(location.search);
const muted = q.get('mute') === '1';
const bgmOff = muted || q.get('bgm') === '0';
let bgmStarted = false;
let ctx = null;
let noiseBuf = null;
const listeners = new Set();

export function onAudioState(fn) {
  listeners.add(fn);
  fn(audioState());
}
export function audioState() {
  if (muted) return 'muted';
  if (!ctx) return 'locked';
  return ctx.state === 'running' ? 'ready' : 'locked';
}
function notify() {
  const st = audioState();
  listeners.forEach((fn) => fn(st));
}

export async function unlockAudio() {
  if (muted) return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    ctx.onstatechange = notify;
  }
  if (ctx.state === 'suspended') {
    try { await ctx.resume(); } catch {}
  }
  if (ctx.state === 'running' && !bgmStarted && !bgmOff) startBgm();
  notify();
  return ctx;
}

function getNoiseBuf(c) {
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 0.6, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function startBgm() {
  bgmStarted = true;
  // Synth chord malam kota yang enerjik & halus di latar belakang
  const chords = [
    [174.6, 220.0, 261.6],
    [196.0, 246.9, 293.7],
    [164.8, 196.0, 246.9],
    [220.0, 261.6, 329.6],
  ];
  let step = 0;
  const playBeat = () => {
    if (bgmOff || !ctx || ctx.state !== 'running') return;
    const ch = chords[Math.floor(step / 2) % chords.length];
    tone(ch[0] * 0.5, 0.28, { type: 'triangle', vol: 0.032 });
    if (step % 2 === 0) {
      ch.forEach((f, i) => tone(f, 0.85, { type: 'sine', vol: 0.018, delay: i * 0.07 }));
    }
    step++;
  };
  playBeat();
  setInterval(playBeat, 650);
}

unlockAudio();
['pointerdown', 'touchstart', 'keydown'].forEach((ev) =>
  addEventListener(ev, () => unlockAudio(), { passive: true })
);

function tone(freq, dur, { type = 'sine', vol = 0.28, delay = 0, slideTo = null } = {}) {
  if (muted) return;
  if (!ctx) unlockAudio();
  const c = ctx;
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  const t = c.currentTime + delay;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

function noiseBurst(dur, { freq = 1400, qVal = 1.2, vol = 0.16, type = 'bandpass', delay = 0 } = {}) {
  if (muted || !ctx || ctx.state !== 'running') return;
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuf(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  filter.Q.value = qVal;
  const gain = ctx.createGain();
  const t = ctx.currentTime + delay;
  gain.gain.setValueAtTime(0.001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.025);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
  src.stop(t + dur + 0.03);
}

export const sfx = {
  /** Hitung mundur & pistol start */
  countdown(go = false) {
    if (go) {
      tone(880, 0.28, { type: 'square', vol: 0.2 });
      tone(1320, 0.35, { type: 'triangle', vol: 0.25, delay: 0.05 });
      noiseBurst(0.22, { freq: 900, qVal: 0.8, vol: 0.22, type: 'lowpass' });
    } else {
      tone(520, 0.14, { type: 'triangle', vol: 0.24 });
    }
  },
  /** Like masuk */
  like() {
    tone(620, 0.08, { type: 'sine', vol: 0.15, slideTo: 960 });
  },
  /** Boost / Sepatu Roket */
  rocket() {
    tone(280, 0.32, { type: 'sawtooth', vol: 0.14, slideTo: 920 });
    noiseBurst(0.35, { freq: 1800, qVal: 1.0, vol: 0.14 });
  },
  /** Terpeleset kulit pisang */
  banana() {
    tone(780, 0.16, { type: 'sine', vol: 0.26, slideTo: 240 });
    tone(260, 0.18, { type: 'sine', vol: 0.22, delay: 0.14, slideTo: 680 });
    tone(640, 0.16, { type: 'sine', vol: 0.18, delay: 0.28, slideTo: 180 });
  },
  /** Tersandung rintangan / cone / genangan */
  stumble() {
    tone(210, 0.14, { type: 'triangle', vol: 0.24, slideTo: 90 });
    noiseBurst(0.12, { freq: 700, qVal: 0.9, vol: 0.12, type: 'lowpass' });
  },
  /** Sambaran petir */
  thunder() {
    noiseBurst(0.5, { freq: 650, qVal: 0.7, vol: 0.28, type: 'lowpass' });
    tone(140, 0.35, { type: 'sawtooth', vol: 0.2, slideTo: 48 });
    tone(1200, 0.08, { type: 'square', vol: 0.15, slideTo: 300 });
  },
  /** Follow & Share */
  follow() {
    tone(659, 0.11, { type: 'sine', vol: 0.22 });
    tone(880, 0.16, { type: 'sine', vol: 0.24, delay: 0.08 });
  },
  /** Finish / Juara / Gift Sultan */
  win(big = true) {
    const notes = big ? [523, 659, 784, 1046, 1318, 1568] : [523, 659, 784, 1046];
    notes.forEach((f, i) => tone(f, big ? 0.32 : 0.22, { type: 'triangle', vol: 0.28, delay: i * 0.07 }));
  },
};
