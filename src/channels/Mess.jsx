import { Capsule } from '../components/controls.jsx';
import { MEALS } from '../config.js';
import { hm, timeLabel } from '../lib/time.js';

export default function Mess({ menuDay, mealIdx, isToday, nowMin }) {
  if (!menuDay) return <div className="empty"><b>No menu for this day</b>Press sync to check your mail for the mess menu.</div>;
  const meal = MEALS[mealIdx];
  const dishes = menuDay.meals[meal.key] || [];
  const serving = isToday && nowMin >= meal.start && nowMin < meal.end;
  let state = menuDay.weekday;
  if (isToday) state = serving ? 'Serving now, ' + hm(meal.end - nowMin) + ' left' : nowMin < meal.start ? 'Opens in ' + hm(meal.start - nowMin) : 'Closed for today';
  const pct = serving ? (meal.end - nowMin) / (meal.end - meal.start) * 100 : isToday && nowMin >= meal.end ? 0 : 100;
  return (
    <>
      <div className="hero">
        <Capsule pct={pct} live={serving} />
        <div className="hero-text">
          <div className="label">{timeLabel(meal.start)} to {timeLabel(meal.end)}</div>
          <div className="big word">{meal.name}</div>
          <div className="sub" style={{ color: 'var(--text-mid)', fontSize: 13, marginTop: 8 }}>{state}</div>
        </div>
      </div>
      <div className="dishes">
        {dishes.length ? dishes.map((d, i) => <div className="dish" key={i}><span>{String(i + 1).padStart(2, '0')}</span>{d}</div>)
          : <div className="empty">Nothing listed for this meal.</div>}
      </div>
    </>
  );
}
