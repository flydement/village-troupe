/** 用 WebAudio 合成的锣鼓与喝彩，不依赖任何音频文件 */
let ctx: AudioContext | null = null;
let enabled = true;

function ac(): AudioContext | null {
  if (!enabled) return null;
  try {
    ctx = ctx ?? new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
export const setSoundEnabled = (on: boolean): void => {
  enabled = on;
};

function noise(c: AudioContext, dur: number): AudioBufferSourceNode {
  const buf = c.createBuffer(1, Math.max(1, Math.floor(c.sampleRate * dur)), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}
function tone(c: AudioContext, f: number, t0: number, dur: number, type: OscillatorType, vol: number, f2?: number): void {
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

export type Sfx = 'gong' | 'drum' | 'cheer' | 'boo' | 'coin' | 'click' | 'bell';
export function play(name: Sfx): void {
  const c = ac();
  if (!c) return;
  const t = c.currentTime;
  switch (name) {
    case 'gong':
      tone(c, 180, t, 1.4, 'sine', 0.35, 150);
      tone(c, 362, t, 1.0, 'triangle', 0.15, 300);
      break;
    case 'drum':
      for (let i = 0; i < 6; i++) tone(c, 110, t + i * 0.09, 0.12, 'sine', 0.3 - i * 0.02, 60);
      tone(c, 800, t + 0.55, 0.15, 'square', 0.08);
      break;
    case 'cheer': {
      const n = noise(c, 1.1);
      const f = c.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1300;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.18, t + 0.2);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
      n.connect(f).connect(g).connect(c.destination);
      n.start(t);
      break;
    }
    case 'boo':
      tone(c, 220, t, 0.7, 'sawtooth', 0.1, 120);
      break;
    case 'coin':
      tone(c, 988, t, 0.1, 'sine', 0.12);
      tone(c, 1319, t + 0.08, 0.2, 'sine', 0.12);
      break;
    case 'click':
      tone(c, 520, t, 0.05, 'square', 0.04);
      break;
    case 'bell':
      tone(c, 660, t, 0.5, 'sine', 0.1);
      break;
  }
}
