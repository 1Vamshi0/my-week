/* The mechanical feel: a short click and, on Android, a tiny buzz. */
let ctx;
export function click(enabled, freq = 1600) {
  try { navigator.vibrate && navigator.vibrate(8); } catch { /* not supported */ }
  if (!enabled) return;
  try {
    const C = window.AudioContext || window.webkitAudioContext;
    ctx = ctx || new C();
    const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'triangle'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.09, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
    o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + 0.04);
  } catch { /* audio blocked */ }
}
