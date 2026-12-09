/*
 * Several timetable and menu emails are kept (this week, next week, revisions).
 * For a given date, use the newest email whose dates cover it.
 */
export function coverFor(weeks, dateIso) {
  return (weeks || [])
    .filter(w => w.range_start && w.range_end && w.range_start <= dateIso && dateIso <= w.range_end)
    .sort((a, b) => new Date(b.received) - new Date(a.received))[0] || null;
}

export function hasWeek(weeks, mondayIso, sundayIso) {
  return (weeks || []).some(w => w.range_start && w.range_end && w.range_start <= sundayIso && w.range_end >= mondayIso);
}
