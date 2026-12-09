import { Pill } from '../components/controls.jsx';
import { countdown, clock12, minutesOf } from '../lib/time.js';

const DAY = 86400000;

export function dueState(dueMs, nowMs) {
  const left = dueMs - nowMs;
  return left < DAY ? 'red' : left < 7 * DAY ? 'sand' : 'green';
}

export default function Due({ items, nowMs, going, onDone, adding, form, setForm, error }) {
  if (adding) {
    return (
      <div className="form">
        <h2>New assignment</h2>
        <label>name<input type="text" value={form.name} placeholder="FM-1 group report" onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></label>
        <div className="two">
          <label>date<input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
          <label>time<input type="time" value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} /></label>
        </div>
        <div className="err" role="alert">{error}</div>
      </div>
    );
  }
  const soon = items.filter(a => new Date(a.due) - nowMs < DAY).length;
  return (
    <>
      <div className="hero" style={{ alignItems: 'flex-end' }}>
        <div className="big">{String(items.length).padStart(2, '0')}</div>
        <div className="headline" style={{ paddingBottom: 4, fontSize: 14 }}>{items.length ? (soon ? soon + ' due within a day' : 'Nothing due within a day') : 'All clear'}</div>
      </div>
      <div className="list">
        {items.map(a => {
          const due = new Date(a.due), st = dueState(due.getTime(), nowMs);
          return (
            <div key={a.id} className={'task' + (going.includes(a.id) ? ' going' : '')}>
              <span className={'dot ' + st + (st === 'red' ? ' blink' : '')} />
              <div style={{ minWidth: 0 }}>
                <div className="name">{a.name}</div>
                <div className="when">
                  {due.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }).toLowerCase().replace(',', '')}, {clock12(minutesOf(due))}{' '}
                  <span style={{ color: st === 'red' ? 'var(--orange-top)' : 'var(--text-mid)' }}>{countdown(due - nowMs)}</span>
                </div>
              </div>
              <Pill dark on={going.includes(a.id)} label={'Mark ' + a.name + ' done'} onClick={() => onDone(a)} />
            </div>
          );
        })}
        {!items.length && <div className="empty">Nothing due. Press add to put in an assignment.</div>}
      </div>
    </>
  );
}
