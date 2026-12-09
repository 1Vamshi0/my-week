/* The mechanical feel: a short click and, on Android, a tiny buzz.
 * Each click is built like a switch closing, not a note: a burst of noise rung through a
 * narrow filter (the metal "clack", pitched by freq) over a short low thump (the body). */
let ctx, noise;

function noiseBuffer(c) {
  const len = Math.floor(c.sampleRate * 0.03);
  const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  return buf;
}

export function clack(c, t, freq = 1600, out = c.destination) {
  noise = noise || noiseBuffer(c);

  /* the clack: filtered noise, very short */
  const n = c.createBufferSource(); n.buffer = noise;
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 7;
  const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 500;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.0015); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.022);
  n.connect(bp); bp.connect(hp); hp.connect(g); g.connect(out); n.start(t); n.stop(t + 0.03);

  /* the body: a low square thump that drops in pitch, through a lowpass so it stays dull */
  const o = c.createOscillator(); o.type = 'square';
  o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.03);
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380;
  const b = c.createGain();
  b.gain.setValueAtTime(0.0001, t); b.gain.exponentialRampToValueAtTime(0.11, t + 0.002); b.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  o.connect(lp); lp.connect(b); b.connect(out); o.start(t); o.stop(t + 0.05);
}

export function click(enabled, freq = 1600) {
  try { navigator.vibrate && navigator.vibrate(8); } catch { /* not supported */ }
  if (!enabled) return;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    ctx = ctx || new C();
    clack(ctx, ctx.currentTime, freq);
  } catch { /* audio blocked */ }
}
