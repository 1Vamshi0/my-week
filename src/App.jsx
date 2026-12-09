import { useEffect, useMemo, useRef, useState } from 'react';
import { SoundSwitch } from './components/controls.jsx';
import Dial from './components/Dial.jsx';
import Classes from './channels/Classes.jsx';
import Mess from './channels/Mess.jsx';
import Due from './channels/Due.jsx';
import { MEALS, DEFAULT_SECTION } from './config.js';
import { api } from './lib/api.js';
import { store } from './lib/store.js';
import { click } from './lib/feel.js';
import { coverFor, hasWeek } from './lib/weeks.js';
import { addDays, clock12, dayMonth, isoDate, minutesOf, mondayOf, shortDay } from './lib/time.js';

/* Knob scales: 7 am to 10 pm over 270 degrees in 30-minute steps; four meal positions. */
const timeAngle = m => -135 + (Math.max(420, Math.min(1320, m)) - 420) / 900 * 270;
const TIME_DETENTS = Array.from({ length: 31 }, (_, i) => -135 + i * 9);
const TIME_TICKS = TIME_DETENTS.map((a, i) => ({ a, major: i % 6 === 0 }));
const TIME_LABELS = [7, 10, 13, 16, 19, 22].map((h, i) => ({ a: -135 + i * 54, text: String(h) }));
/* Each day key clacks a touch higher, mon to sun: small even steps, like a row of
   switches of slightly different sizes, not a musical scale. */
const DAY_NOTES = [1500, 1580, 1660, 1740, 1820, 1950, 2080];
function classCount(timetables, iso, section) {
  const day = coverFor(timetables, iso)?.data.days.find(x => x.date === iso);
  if (!day) return null;
  return (day.sections?.[section]?.classes || []).filter(c => !c.isEvent).length;
}
const MEAL_DETENTS = [-75, -25, 25, 75];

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
  const [data, setData] = useState(store.data());
  const [prefs, setPrefsState] = useState(store.prefs());
  const [ch, setCh] = useState('tt');
  const [scrub, setScrub] = useState(null);             /* knob: a chosen time (minutes), or null for now */
  const [weekShift, setWeekShift] = useState(0);         /* 0 = this week, 1 = next week */
  const [date, setDate] = useState(isoDate(new Date()));
  const [meal, setMeal] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [toast, setToast] = useState('');
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', date: isoDate(addDays(new Date(), 2)), time: '23:59' });
  const [formError, setFormError] = useState('');
  const [going, setGoing] = useState([]);
  const toastTimer = useRef();

  const setPrefs = p => { const v = { ...prefs, ...p }; setPrefsState(v); store.setPrefs(v); };
  const tap = (fn, f) => () => { click(prefs.sound, f); fn(); };
  const say = msg => { setToast(msg); clearTimeout(toastTimer.current); if (msg) toastTimer.current = setTimeout(() => setToast(''), 5000); };
  const save = d => { setData(d); store.setData(d); };

  /* On open: show the saved copy straight away, then quietly fetch the latest from the database. */
  useEffect(() => {
    api.data().then(save).catch(e => say(e.message));
  }, []);

  const today = isoDate(now);
  const realMin = minutesOf(now);
  const isToday = date === today;
  const nowMin = realMin;                                 /* mess always uses the real time */
  const viewMin = scrub ?? (isToday ? realMin : null);    /* classes: the knob's time, or now */

  const monday = addDays(mondayOf(now), 7 * weekShift);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const nextMon = addDays(mondayOf(now), 7), nextSun = addDays(nextMon, 6);
  const nextAvailable = hasWeek([...(data?.timetables || []), ...(data?.menus || [])], isoDate(nextMon), isoDate(nextSun));

  const week = coverFor(data?.timetables, date);
  const ttDay = week?.data.days.find(d => d.date === date) || null;
  const menu = coverFor(data?.menus, date);
  const menuDay = menu?.data.days.find(d => d.date === date) || null;
  const section = prefs.section || DEFAULT_SECTION;

  const found = MEALS.findIndex(m => (isToday ? nowMin : 0) < m.end);
  const currentMeal = found < 0 ? MEALS.length - 1 : found;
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
    : shortDay(dateObj) + ' ' + dayMonth(dateObj) + (ch === 'tt' && viewMin != null ? ', ' + clock12(viewMin) : isToday ? ', ' + clock12(realMin) : '');

  const syncedAt = data?.lastSync?.at ? new Date(data.lastSync.at) : null;

  return (
    <div className="device">
      <span className="screw tl" /><span className="screw tr" /><span className="screw bl" /><span className="screw br" />
      <div className="top">
        <div className="brand"><b>my week</b><span>mk-01</span></div>
        <div className="top-right">
          <button type="button" className="sync-key" onClick={tap(sync, 1200)} aria-label="Sync with Gmail">
            <span className={'led' + (syncing ? ' busy' : syncedAt ? ' on' : '')} />{syncing ? 'syncing' : 'sync'}
          </button>
          <span className="sound">sound<SoundSwitch on={prefs.sound} onChange={v => { setPrefs({ sound: v }); click(v, 1400); }} /></span>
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
            ? <button type="button" onClick={tap(() => { setWeekShift(0); setDate(today); setMeal(null); setScrub(null); })}>this wk</button>
            : nextAvailable && <button type="button" onClick={tap(() => { setWeekShift(1); setDate(isoDate(nextMon)); setMeal(null); setScrub(null); })}>next wk</button>)}
          <span>{metaRight}</span>
        </div>
        {ch === 'tt' && <Classes week={week} day={ttDay} section={section} timed={viewMin != null} scrubbed={scrub != null} nowMin={viewMin ?? 0} onSection={tap(cycleSection)} />}
        {ch === 'mess' && <Mess menuDay={menuDay} mealIdx={mealIdx} isToday={isToday} nowMin={nowMin} />}
        {ch === 'due' && <Due items={assignments} nowMs={now.getTime()} going={going} onDone={markDone} adding={adding} form={form} setForm={setForm} error={formError} />}
        {toast && <div className="toast" role="status">{toast}</div>}
      </div></div>

      <div className="deck">
        {ch !== 'due' && (
          <div className="days" key={weekShift}>
            {weekDates.map((d, i) => {
              const iso = isoDate(d), sel = iso === date;
              const n = ch === 'tt' ? classCount(data?.timetables, iso, section) : null;
              return (
                <button key={iso} type="button" aria-pressed={sel}
                  aria-label={d.toDateString() + (n != null ? ', ' + n + (n === 1 ? ' class' : ' classes') : '')}
                  className={'key day' + (sel ? ' down' : '') + (iso === today ? ' today' : '') + (i > 4 ? ' wkend' : '')}
                  style={{ '--i': i }}
                  onClick={tap(() => { setDate(iso); setMeal(null); setScrub(null); }, DAY_NOTES[i])}>
                  {iso === today && <span className="lamp" />}
                  <span className="pips">{n != null && Array.from({ length: Math.min(n, 6) }, (_, k) => <i key={k} />)}</span>
                  <span className="date">{d.getDate()}</span>
                  <b>{shortDay(d)}</b>
                </button>
              );
            })}
          </div>
        )}

        {ch === 'tt' && (
          <div className="dial-row">
            <button type="button" className="side now-btn" aria-label="Back to now"
              onClick={tap(() => { setScrub(null); setDate(today); setWeekShift(0); }, 1500)}>
              <span className={'led' + (scrub == null && isToday ? ' on' : '')} />
              <span>now</span>
            </button>
            <Dial
              label="Time of day"
              sound={prefs.sound}
              detents={TIME_DETENTS}
              index={scrub != null && (scrub - 420) % 30 === 0 ? (scrub - 420) / 30 : null}
              angle={viewMin != null ? timeAngle(viewMin) : TIME_DETENTS[0]}
              glow={scrub != null}
              onDetent={i => setScrub(420 + 30 * i)}
              onTap={() => { setScrub(null); setDate(today); setWeekShift(0); }}
              onDoubleTap={() => {
                const next = (ttDay?.sections[section]?.classes || []).find(c => !c.isEvent && c.start > (viewMin ?? -1));
                if (next) setScrub(next.start);
              }}
              ticks={TIME_TICKS}
              labels={TIME_LABELS}
              arcs={(ttDay?.sections[section]?.classes || []).filter(c => !c.isEvent && c.start != null).map(c => ({
                a0: timeAngle(c.start), a1: timeAngle(c.end) - 1.5, strong: viewMin != null && viewMin >= c.start && viewMin < c.end }))}
            />
            <div className="side right">
              <span className="readout">{viewMin != null ? clock12(viewMin).replace(' ', '') : '--:--'}</span>
              <span>{scrub != null ? 'set' : viewMin != null ? 'live' : 'no time'}</span>
            </div>
          </div>
        )}

        {ch === 'mess' && (
          <div className="dial-row">
            <button type="button" className="side now-btn" aria-label="Back to now"
              onClick={tap(() => { setMeal(null); setDate(today); setWeekShift(0); }, 1500)}>
              <span className={'led' + (meal == null && isToday ? ' on' : '')} />
              <span>now</span>
            </button>
            <Dial
              label="Meal"
              sound={prefs.sound}
              detents={MEAL_DETENTS}
              index={mealIdx}
              glow={meal != null}
              onDetent={i => setMeal(i)}
              onTap={() => setMeal(null)}
              onDoubleTap={() => setMeal((mealIdx + 1) % MEALS.length)}
              ticks={MEAL_DETENTS.map(a => ({ a, major: true }))}
              labels={MEALS.map((m, i) => ({ a: MEAL_DETENTS[i], text: m.name, on: isToday && nowMin >= m.start && nowMin < m.end }))}
            />
            <div className="side right">
              <span className="readout">{clock12(MEALS[mealIdx].start).replace(' ', '')}</span>
              <span>{isToday && nowMin >= MEALS[mealIdx].start && nowMin < MEALS[mealIdx].end ? 'serving' : 'opens'}</span>
            </div>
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
