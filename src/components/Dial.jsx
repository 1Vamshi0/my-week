import { useRef, useState } from 'react';
import { click } from '../lib/feel.js';

/*
 * A dark knob in a recessed well, with a printed scale around it.
 * Turn it by dragging around it with your finger; it clicks into fixed positions (detents).
 *   detents     angles in degrees (0 = top, clockwise), one per position
 *   index       current position, or null to draw `angle` instead (e.g. the live time between detents)
 *   angle       angle to draw when index is null
 *   onDetent(i) a new position was reached while turning
 *   onTap, onDoubleTap
 *   ticks       [{ a, major }]   labels [{ a, text }]   arcs [{ a0, a1, strong }]
 */
const SIZE = 206, H = 146, CX = SIZE / 2, CY = 84;
const WELL = 53, ARC_R = 57.5, TICK_IN = 62, TICK_OUT = 66, LABEL_R = 75;

const pt = (a, r) => [CX + r * Math.sin(a * Math.PI / 180), CY - r * Math.cos(a * Math.PI / 180)];
function arcPath(a0, a1, r) {
  const [x0, y0] = pt(a0, r), [x1, y1] = pt(a1, r);
  return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`;
}

export default function Dial({ detents, index, angle, onDetent, onTap, onDoubleTap, ticks = [], labels = [], arcs = [], sound, label, glow }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const tapTimer = useRef(null);
  const [dragging, setDragging] = useState(false);
  const min = detents[0], max = detents[detents.length - 1];
  const shown = index != null ? detents[index] : Math.max(min, Math.min(max, angle ?? min));

  const pointerAngle = e => {
    const r = ref.current.getBoundingClientRect();
    return Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180 / Math.PI;
  };
  const nearest = a => detents.reduce((best, d, i) => (Math.abs(d - a) < Math.abs(detents[best] - a) ? i : best), 0);

  function down(e) {
    ref.current.setPointerCapture(e.pointerId);
    drag.current = { last: pointerAngle(e), turned: 0, start: shown, at: index ?? nearest(shown), t: Date.now() };
    setDragging(true);
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    const a = pointerAngle(e);
    let delta = a - d.last;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    d.last = a; d.turned += delta;
    const i = nearest(Math.max(min, Math.min(max, d.start + d.turned)));
    if (i !== d.at && Math.abs(d.turned) > 3) { d.at = i; click(sound, 2100); onDetent(i); }
  }
  function up() {
    const d = drag.current;
    drag.current = null;
    setDragging(false);
    if (!d || Math.abs(d.turned) > 4 || Date.now() - d.t > 350) return;
    /* A tap. Two taps close together are a double-tap. */
    if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; click(sound, 1300); onDoubleTap && onDoubleTap(); return; }
    tapTimer.current = setTimeout(() => { tapTimer.current = null; click(sound, 900); onTap && onTap(); }, 260);
  }

  return (
    <div className="dial" style={{ width: SIZE, height: H }}>
      <svg className="scale" width={SIZE} height={H} aria-hidden="true">
        {arcs.map((r, i) => <path key={'a' + i} d={arcPath(r.a0, r.a1, ARC_R)} className={'arc' + (r.strong ? ' strong' : '')} />)}
        {ticks.map((t, i) => { const [x0, y0] = pt(t.a, TICK_IN), [x1, y1] = pt(t.a, t.major ? TICK_OUT + 3 : TICK_OUT); return <line key={i} x1={x0} y1={y0} x2={x1} y2={y1} className={t.major ? 'major' : ''} />; })}
        {labels.map((l, i) => {
          /* Labels on the sides grow outward, so long words don't run into the knob. */
          const side = l.a < -30 ? 'end' : l.a > 30 ? 'start' : 'middle';
          const [x, y] = pt(l.a, side === 'middle' ? LABEL_R : LABEL_R - 6);
          return <text key={'l' + i} x={x} y={y + 3.5} textAnchor={side} className={l.on ? 'on' : ''}>{l.text}</text>;
        })}
      </svg>
      <div className="well" style={{ left: CX - WELL, top: CY - WELL, width: WELL * 2, height: WELL * 2 }}>
        <div
          ref={ref}
          className={'cap' + (dragging ? ' dragging' : '')}
          role="slider"
          tabIndex={0}
          aria-label={label}
          aria-valuemin={0}
          aria-valuemax={detents.length - 1}
          aria-valuenow={index ?? nearest(shown)}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onKeyDown={e => {
            const i = index ?? nearest(shown);
            if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); if (i < detents.length - 1) { click(sound, 2100); onDetent(i + 1); } }
            if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); if (i > 0) { click(sound, 2100); onDetent(i - 1); } }
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onTap && onTap(); }
          }}
        >
          <div className="turn" style={{ transform: `rotate(${shown}deg)` }}>
            <div className="grip" />
            <div className={'mark' + (glow ? ' glow' : '')} />
          </div>
        </div>
      </div>
    </div>
  );
}
