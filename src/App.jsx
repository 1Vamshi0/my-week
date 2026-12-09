import { useEffect, useMemo, useRef, useState } from 'react';
import { Pill, Knob } from './components/controls.jsx';
import Classes from './channels/Classes.jsx';
import Mess from './channels/Mess.jsx';
import Due from './channels/Due.jsx';
import { MEALS, DEFAULT_SECTION } from './config.js';
import { api } from './lib/api.js';
import { store } from './lib/store.js';
import { click } from './lib/feel.js';
import { coverFor, hasWeek } from './lib/weeks.js';
import { addDays, clock12, dayMonth, isoDate, minutesOf, mondayOf, shortDay } from './lib/time.js';

const CHANNELS = [{ id: 'tt', n: 'I', label: 'classes' }, { id: 'mess', n: 'II', label: 'mess' }, { id: 'due', n: 'III', label: 'due' }];

function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    const wake = () => document.visibilityState === 'visible' && setNow(new Date());
    document.addEventListener('visibilitychange', wake);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', wake); };
  }, []);
  return now;
}

export default function App() {
  const now = useClock();
  const [key, setKey] = useState(store.key());
  const [data, setData] = useState(store.data());
  const [prefs, setPrefsState] = useState(store.prefs());
  const [ch, setCh] = useState('tt');
  const [offset, setOffset] = useState(0);               /* dial: minutes away from now */
  const [weekShift, setWeekShift] = useState(0);         /* 0 = this week, 1 = next week */
  const [date, setDate] = useState(isoDate(new Date()));
  const [meal, setMeal] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', date: isoDate(addDays(new Date(), 2)), time: '23:59' });
  const [formError, setFormError] = useState('');
  const [going, setGoing] = useState([]);
  const [keyDraft, setKeyDraft] = useState('');
  const toastTimer = useRef();

  const setPrefs = p => { const v = { ...prefs, ...p }; setPrefsState(v); store.setPrefs(v); };
  const tap = (fn, f) => () => { click(prefs.sound, f); fn(); };
  const say = msg => { setToast(msg); clearTimeout(toastTimer.current); if (msg) toastTimer.current = setTimeout(() => setToast(''), 5000); };
  const save = d => { setData(d); store.setData(d); };

  /* On open: show the saved copy straight away, then quietly fetch the latest from the database. */
  useEffect(() => {
    if (!key) return;
    api.data().then(save).catch(e => say(e.message));
  }, [key]);

  const today = isoDate(now);
  const nowMin = minutesOf(now) + offset;
  const isToday = date === today;

  const monday = addDays(mondayOf(now), 7 * weekShift);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const nextMon = addDays(mondayOf(now), 7), nextSun = addDays(nextMon, 6);
  const nextAvailable = hasWeek([...(data?.timetables || []), ...(data?.menus || [])], isoDate(nextMon), isoDate(nextSun));

  const week = coverFor(data?.timetables, date);
  const ttDay = week?.data.days.find(d => d.date === date) || null;
  const menu = coverFor(data?.menus, date);
  const menuDay = menu?.data.days.find(d => d.date === date) || null;
  const section = prefs.section || DEFAULT_SECTION;

  const currentMeal = Math.max(0, MEALS.findIndex(m => (isToday ? nowMin : 0) < m.end));
  const mealIdx = meal ?? (isToday ? currentMeal : 0);

  const assignments = data?.assignments || [];

  async function sync() {
    if (syncing) return;
    setSyncing(true); say('');
    try {
      const d = await api.sync();
      const { result, ...snap } = d;
      save(snap);
      const added = ['timetable', 'mess'].flatMap(k => result?.[k]?.added || []);
      const problems = ['timetable', 'mess'].map(k => result?.[k]?.error || (result?.[k]?.failed || []).map(f => f.subject + ': ' + f.error).join('; ')).filter(Boolean);
      say(problems.length ? problems.join(' ') : added.length ? 'New: ' + added.join(', ') : 'Up to date');
    } catch (e) { say(e.message); }
    finally { setSyncing(false); }
  }

  async function addAssignment() {
    if (!form.name.trim() || !form.date) { setFormError('Add a name and a date'); return; }
    const due = new Date(form.date + 'T' + (form.time || '23:59'));
    if (isNaN(due)) { setFormError("That date doesn't look right"); return; }
    try {
      const a = await api.addAssignment(form.name.trim(), due.toISOString());
      save({ ...data, assignments: [...assignments, a].sort((x, y) => new Date(x.due) - new Date(y.due)) });
      setAdding(false); setForm({ ...form, name: '' }); setFormError('');
    } catch (e) { setFormError(e.message); }
  }

  function markDone(a) {
    if (going.includes(a.id)) return;
    click(prefs.sound, 1300);
    setGoing(g => [...g, a.id]);
    api.doneAssignment(a.id)
      .then(() => setTimeout(() => {
        const d = store.data() || data;
        save({ ...d, assignments: (d.assignments || []).filter(x => x.id !== a.id) });
        setGoing(g => g.filter(x => x !== a.id));
      }, 450))
      .catch(e => { setGoing(g => g.filter(x => x !== a.id)); say(e.message); });
  }

  function cycleSection() {
    const ids = (week?.data.sections || []).map(s => s.id);
    if (ids.length) setPrefs({ section: ids[(ids.indexOf(section) + 1) % ids.length] });
  }

  const idx = CHANNELS.findIndex(c => c.id === ch);
  const dateObj = new Date(date + 'T00:00');
  const metaRight = ch === 'due' ? shortDay(now) + ' ' + dayMonth(now) + ', ' + clock12(minutesOf(now))
    : shortDay(dateObj) + ' ' + dayMonth(dateObj) + (isToday ? ', ' + clock12(((nowMin % 1440) + 1440) % 1440) : '');

  const syncedAt = data?.lastSync?.at ? new Date(data.lastSync.at) : null;

  if (!key) {
    return (
      <div className="device">
        <div className="top"><div className="brand"><b>my week</b><span>mk-01</span></div></div>
        <div className="bezel"><div className="screen">
          <div className="meta"><span>setup</span></div>
          <div className="setup form">
            <h2>Connect</h2>
            <p>Paste the APP_KEY you set in Vercel. It stays on this device.</p>
            <label>app key<input type="password" value={keyDraft} onChange={e => setKeyDraft(e.target.value)} autoComplete="off" /></label>
            <button type="button" className="key orange big-key" onClick={() => { if (keyDraft.trim()) { store.setKey(keyDraft.trim()); setKey(keyDraft.trim()); } }}>connect</button>
          </div>
        </div></div>
      </div>
    );
  }

  return (
    <div className="device">
      <div className="top">
        <div className="brand"><b>my week</b><span>mk-01</span></div>
        <div className="top-right">
          <button type="button" className="sync-key" onClick={tap(sync, 1200)} aria-label="Sync with Gmail">
            <span className={'led' + (syncing ? ' busy' : syncedAt ? ' on' : '')} />{syncing ? 'syncing' : 'sync'}
          </button>
          <span className="sound">sound<Pill on={prefs.sound} label="Click sound" onClick={() => setPrefs({ sound: !prefs.sound })} /></span>
        </div>
      </div>

      <div className="channels">
        <div className="slider" style={{ left: `calc(5px + ${idx} * (100% - 10px) / 3)` }} />
        <div className="ch-row">
          {CHANNELS.map(c => (
            <button key={c.id} type="button" aria-pressed={c.id === ch} className={c.id === ch ? 'active' : ''} onClick={tap(() => { setCh(c.id); setAdding(false); }, 1100)}>
              <span className="n">{c.n}</span>{c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="bezel"><div className="screen">
        <div className="meta">
          <span>{CHANNELS[idx].n}, {CHANNELS[idx].label}{ch === 'tt' && week ? ', ' + section : ''}</span>
          {ch !== 'due' && (weekShift === 1
            ? <button type="button" onClick={tap(() => { setWeekShift(0); setDate(today); setMeal(null); })}>this wk</button>
            : nextAvailable && <button type="button" onClick={tap(() => { setWeekShift(1); setDate(isoDate(nextMon)); setMeal(null); })}>next wk</button>)}
          <span>{metaRight}</span>
        </div>
        {ch === 'tt' && <Classes week={week} day={ttDay} section={section} isToday={isToday} nowMin={nowMin} onSection={tap(cycleSection)} />}
        {ch === 'mess' && <Mess menuDay={menuDay} mealIdx={mealIdx} isToday={isToday} nowMin={nowMin} />}
        {ch === 'due' && <Due items={assignments} nowMs={now.getTime()} going={going} onDone={markDone} adding={adding} form={form} setForm={setForm} error={formError} />}
        {toast && <div className="toast" role="status">{toast}</div>}
      </div></div>

      <div className="deck">
        {ch !== 'due' && (
          <div className="days">
            {weekDates.map(d => {
              const iso = isoDate(d), sel = iso === date;
              return (
                <button key={iso} type="button" aria-pressed={sel} aria-label={d.toDateString()}
                  className={'key day' + (sel ? ' down' : '') + (iso === today ? ' today' : '')}
                  onClick={tap(() => { setDate(iso); setMeal(null); }, 2000)}>
                  {shortDay(d)}<i />
                </button>
              );
            })}
          </div>
        )}

        {ch === 'tt' && (
          <div className="dial-row">
            <button type="button" className="key step" onClick={tap(() => { setDate(today); setWeekShift(0); setOffset(o => Math.max(o - 30, 420 - minutesOf(now))); }, 1700)}>-30 min</button>
            <Knob minutes={isToday ? nowMin : null} onClick={tap(() => { setOffset(0); setDate(today); setWeekShift(0); }, 900)} />
            <button type="button" className="key step" onClick={tap(() => { setDate(today); setWeekShift(0); setOffset(o => Math.min(o + 30, 1320 - minutesOf(now))); }, 1700)}>+30 min</button>
          </div>
        )}

        {ch === 'mess' && (
          <div className="pads">
            {MEALS.map((m, i) => {
              const serving = isToday && nowMin >= m.start && nowMin < m.end;
              return (
                <button key={m.key} type="button" aria-pressed={i === mealIdx} className={'key pad' + (i === mealIdx ? ' down' : '') + (serving ? ' serving' : '')} onClick={tap(() => setMeal(i), 1500)}>
                  <i /><b>{m.name}<small>{clock12(m.start).replace(' ', '')}</small></b>
                </button>
              );
            })}
          </div>
        )}

        {ch === 'due' && (
          <div className="due-deck">
            {adding ? (
              <>
                <button type="button" className="key big-key" onClick={tap(() => { setAdding(false); setFormError(''); }, 1000)}>cancel</button>
                <button type="button" className="key orange big-key" onClick={tap(addAssignment, 2300)}>save</button>
              </>
            ) : (
              <>
                <div className="note">{syncedAt ? 'synced ' + dayMonth(syncedAt) + ', ' + clock12(minutesOf(syncedAt)) : 'not synced yet'}<br />dot: orange under 24 h, sand this week</div>
                <button type="button" className="key orange big-key" onClick={tap(() => setAdding(true), 1500)}>+ add</button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
