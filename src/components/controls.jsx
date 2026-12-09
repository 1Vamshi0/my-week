/* The physical parts: keys, the pill switch, the draining capsule, the tick ruler and the knob. */

export function Pill({ on, onClick, dark, label }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={onClick} className={'pill' + (dark ? ' dark' : '') + (on ? ' on' : '')}>
      <span className="thumb" />
    </button>
  );
}

/* pct: 0..100 of the capsule filled. live: orange gradient, otherwise a dim ember tone. */
export function Capsule({ pct, live }) {
  const h = Math.max(0, Math.min(100, pct || 0)) / 100;
  return (
    <div className="capsule" aria-hidden="true">
      <div className="fill" style={{ height: `calc((100% - 10px) * ${h.toFixed(3)})`, background: live ? 'var(--fill)' : 'var(--ember)' }} />
    </div>
  );
}

const TICKS = Array.from({ length: 31 }, (_, i) => (i % 6 === 0 ? 14 : i % 2 === 0 ? 9 : 5));
/* 7 am to 10 pm, with the now marker. */
export function Ruler({ minutes }) {
  const pos = minutes == null ? null : Math.max(0, Math.min(100, (minutes - 420) / 900 * 100));
  return (
    <div className="ruler" aria-hidden="true">
      <div className="ticks">{TICKS.map((h, i) => <span key={i} style={{ height: h }} />)}</div>
      {pos != null && <span className="marker" style={{ left: pos + '%' }} />}
      <div className="hours"><span>7</span><span>10</span><span>13</span><span>16</span><span>19</span><span>22</span></div>
    </div>
  );
}

/*
 * From Uiverse.io by csemszepp - https://uiverse.io/csemszepp/witty-fly-56
 * MIT License, Copyright (c) codepen.io/ykadosh/pen/jOwjmJe
 *
 * Used as the sound switch. Checked = sound on (the orange window shows).
 * Class names are prefixed snd- so they don't clash with the rest of the app.
 */
export function SoundSwitch({ on, onChange, label = 'Click sound' }) {
  return (
    <span className="snd-container">
      <label className="snd-switch">
        <input className="snd-toggle" type="checkbox" checked={on} onChange={e => onChange(e.target.checked)} aria-label={label} />
        <div className="snd-indicator snd-left" />
        <div className="snd-indicator snd-right" />
        <div className="snd-button" />
      </label>
    </span>
  );
}

