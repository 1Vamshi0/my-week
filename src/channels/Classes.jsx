import { Capsule, Ruler } from '../components/controls.jsx';
import { hm, timeLabel, clock12 } from '../lib/time.js';

export default function Classes({ week, day, section, timed, scrubbed, nowMin, onSection }) {
  const isToday = timed;
  if (!week) return <div className="empty"><b>No timetable for this day</b>Press sync to check your mail for the timetable.</div>;
  if (!day) return <div className="empty"><b>Not in this timetable</b>This day isn't in the timetable email.</div>;

  const sec = day.sections[section];
  const classes = (sec?.classes || []).filter(c => !c.isEvent);
  const live = isToday ? classes.find(c => nowMin >= c.start && nowMin < c.end) : null;
  const next = isToday ? classes.find(c => c.start > nowMin) : null;

  let label, value, headline = '', sub = '', pct = 0, lit = false;
  if (day.event && !classes.length) { label = day.weekday.toLowerCase(); value = 'free'; headline = day.event; sub = 'No regular classes'; }
  else if (!isToday) { label = 'classes on ' + day.weekday.toLowerCase(); value = String(classes.length).padStart(2, '0'); headline = classes[0] ? 'First at ' + timeLabel(classes[0].start) : 'No classes'; sub = classes[0]?.subject || ''; pct = classes.length ? 100 : 0; }
  else if (live) { label = 'left in class'; value = hm(live.end - nowMin); headline = live.subject; sub = (sec.room ? sec.room + ', ' : '') + 'until ' + timeLabel(live.end); pct = (live.end - nowMin) / (live.end - live.start) * 100; lit = true; }
  else if (next) { label = 'until next class'; value = hm(next.start - nowMin); headline = next.subject; sub = (sec.room ? sec.room + ', ' : '') + 'at ' + timeLabel(next.start); pct = 100; }
  else { label = 'classes'; value = 'done'; headline = classes.length ? 'Nothing else today' : 'No classes today'; }

  if (scrubbed && label) label = 'at ' + clock12(nowMin) + ', ' + label;
  const sections = week.data.sections || [];
  return (
    <>
      <div className="hero">
        <Capsule pct={pct} live={lit} />
        <div className="hero-text">
          <div className="label">{label}</div>
          <div className={'big' + (/^[a-z]/.test(value) ? ' word' : '')}>{value}</div>
          <div className="headline">{headline}</div>
          {sub && <div className="sub">{sub}</div>}
        </div>
      </div>
      <Ruler minutes={timed ? nowMin : null} />
      <div className="list">
        {classes.map((c, i) => {
          const past = isToday && nowMin >= c.end, on = isToday && nowMin >= c.start && nowMin < c.end;
          let tag = (c.end - c.start) + ' min', cls = 'tag';
          if (isToday) { if (past) tag = 'done'; else if (on) { tag = 'live'; cls += ' live'; } else { tag = 'in ' + hm(c.start - nowMin); cls += ' soon'; } }
          return (
            <div key={i} className={'row' + (past ? ' past' : '')}>
              <span className="t">{c.start != null ? timeLabel(c.start) : c.startLabel}</span>
              <div style={{ minWidth: 0 }}>
                <div className="title">{c.subject}</div>
                <div className="detail">{[c.prof, c.session != null && 'session ' + c.session].filter(Boolean).join(', ')}</div>
              </div>
              <span className={cls}>{tag}</span>
            </div>
          );
        })}
        {day.event && classes.length > 0 && <div className="row"><span className="t">all day</span><div className="title">{day.event}</div><span className="tag soon">event</span></div>}
        {sections.length > 1 && (
          <div className="row" style={{ borderBottom: 0 }}>
            <span className="t">sec</span>
            <div className="detail">Showing {section}{sec?.room ? ', ' + sec.room : ''}</div>
            <button type="button" className="tag" style={{ border: 0, background: 'none' }} onClick={onSection}>change</button>
          </div>
        )}
      </div>
    </>
  );
}
