/*
 * Weekly timetable workbook -> structured week.
 *
 * Layout of the first sheet:
 *   Row 1        title, e.g. "Post Graduate Diploma ... Term - 2, Week 12"
 *   Header row   "Day /Time" | "Sections & class rooms" | slot 1 | slot 2 | ...
 *   Day block    col A = date (merged down), col B = "S1\nLake Eibsee", one row per section,
 *                then one cell per time slot ("Business Research Methods Prof X (13)")
 * Whole-day events (CCS, SUNDAY, holidays) are merged cells with no section rows.
 */
import * as XLSX from 'xlsx';

const clean = s => String(s ?? '').replace(/\r/g, '').replace(/[ \t ]+/g, ' ').trim();
const iso = d => d.toISOString().slice(0, 10);

function toDate(cell) {
  if (!cell) return null;
  if (cell.t === 'd' && cell.v instanceof Date) return new Date(Date.UTC(cell.v.getFullYear(), cell.v.getMonth(), cell.v.getDate()));
  if (cell.t === 'n' && cell.v > 30000 && cell.v < 80000) return new Date(Math.round((Math.floor(cell.v) - 25569) * 86400000));
  if (cell.t === 's') {
    const s = cell.v.trim();
    if (/\d/.test(s) && /[\/\-\.\s,]/.test(s) && s.length <= 40) {
      const t = Date.parse(s);
      if (!isNaN(t)) { const d = new Date(t); return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); }
    }
  }
  return null;
}

function readGrid(ws) {
  const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
  const rows = range.e.r + 1, cols = range.e.c + 1;
  const grid = [], dates = [], mergeId = [];
  for (let r = 0; r < rows; r++) { grid.push(new Array(cols).fill('')); mergeId.push(new Array(cols).fill(null)); dates.push(null); }
  for (let r = range.s.r; r <= range.e.r; r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
      const cell = ws[XLSX.utils.encode_cell({ r, c })];
      if (!cell || cell.v === undefined || cell.v === null) continue;
      if (c === 0) { const d = toDate(cell); if (d) { dates[r] = d; grid[r][c] = iso(d); continue; } }
      grid[r][c] = cell.t === 's' ? String(cell.v) : (cell.w ?? String(cell.v));
    }
  }
  (ws['!merges'] || []).forEach((m, i) => {
    const val = grid[m.s.r]?.[m.s.c] ?? '', d = dates[m.s.r];
    for (let r = m.s.r; r <= m.e.r && r < rows; r++)
      for (let c = m.s.c; c <= m.e.c && c < cols; c++) {
        grid[r][c] = val; mergeId[r][c] = i;
        if (c === 0 && d) dates[r] = d;
      }
  });
  return { grid, dates, mergeId, rows, cols };
}

/* "9.45 AM -11.15 AM" -> {start: 585, end: 675} minutes after midnight */
export function slotRange(label) {
  const m = [...String(label).matchAll(/(\d{1,2})[.:](\d{2})\s*([AaPp]\.?[Mm])?/g)];
  if (m.length < 2) return null;
  const toMin = (x, ap) => {
    let h = +x[1] % 12; ap = (x[3] || ap || '').replace('.', '').toUpperCase();
    if (ap === 'PM' || (!ap && h < 8)) h += 12;
    return h * 60 + +x[2];
  };
  return { start: toMin(m[0], m[1][3]), end: toMin(m[1]) };
}

function parseSection(text) {
  const lines = clean(text).split('\n').map(clean).filter(Boolean);
  if (!lines.length) return null;
  const m = lines[0].match(/^S(?:ec(?:tion)?)?\s*[-.]?\s*(\d+)\b(.*)$/i);
  if (!m) return null;
  const room = [clean(m[2]).replace(/^[-–:,]\s*/, ''), ...lines.slice(1)].filter(Boolean).join(' ');
  return { id: 'S' + parseInt(m[1], 10), room };
}

export function parseClass(raw) {
  const text = clean(raw).replace(/\s*\n\s*/g, ' ').trim();
  if (!text) return null;
  let session = null, prof = '', subject = text;
  const sm = subject.match(/\(\s*(\d+)\s*\)/);
  if (sm) { session = parseInt(sm[1], 10); subject = subject.replace(sm[0], ' '); }
  const pm = subject.match(/\b(Prof(?:essor)?\.?|Dr\.)\s*(.*)$/i);
  if (pm) {
    prof = ((/^dr/i.test(pm[1]) ? 'Dr.' : 'Prof.') + ' ' + clean(pm[2])).trim();
    subject = subject.slice(0, pm.index);
  }
  subject = clean(subject).replace(/[\s,\-–:]+$/, '') || text;
  const isEvent = !prof && session === null && subject === subject.toUpperCase() && /[A-Z]/.test(subject);
  return { subject, prof, session, isEvent };
}

/**
 * @param {Uint8Array|ArrayBuffer} bytes  the .xlsx / .xls file
 */
export function parseTimetable(bytes) {
  const wb = XLSX.read(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes), { type: 'array' });
  const { grid, dates, mergeId, rows, cols } = readGrid(wb.Sheets[wb.SheetNames[0]]);

  const headerRow = grid.findIndex(r => (/day/i.test(r[0]) && /time|section/i.test(r.join(' '))) || /section/i.test(r[1]));
  if (headerRow < 0) throw new Error('Timetable: header row not found ("Day /Time", "Sections & class rooms")');
  const slots = [];
  for (let c = 2; c < cols; c++) {
    const label = clean(grid[headerRow][c]);
    if (label) slots.push({ col: c, label: label.replace(/\s*-\s*/, ' – '), ...(slotRange(label) || { start: null, end: null }) });
  }
  if (!slots.length) throw new Error('Timetable: no time-slot columns in the header row');

  let title = '';
  for (let r = 0; r < headerRow && !title; r++) title = clean(grid[r].find(v => clean(v)) || '');
  const tw = title.match(/Term\s*-?\s*(\d+).*?Week\s*-?\s*(\d+)/i);

  const days = [], sectionRooms = {};
  let cur = null;
  for (let r = headerRow + 1; r < rows; r++) {
    if (dates[r] && (!cur || cur.date !== iso(dates[r]))) {
      cur = { date: iso(dates[r]), weekday: dates[r].toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }), event: '', sections: {} };
      days.push(cur);
    }
    if (!cur) continue;
    const sec = parseSection(grid[r][1]);
    if (sec) {
      if (!sectionRooms[sec.id]) sectionRooms[sec.id] = sec.room;
      const classes = [];
      for (let i = 0; i < slots.length; i++) {
        const c = slots[i].col;
        const prev = classes[classes.length - 1];
        if (prev && mergeId[r][c] !== null && prev._merge === mergeId[r][c]) { prev.end = slots[i].end; prev.endLabel = slots[i].label.split(' – ')[1] || ''; continue; }
        const info = parseClass(grid[r][c]);
        if (!info) continue;
        classes.push({ ...info, _merge: mergeId[r][c], start: slots[i].start, end: slots[i].end,
          startLabel: slots[i].label.split(' – ')[0], endLabel: slots[i].label.split(' – ')[1] || '' });
      }
      classes.forEach(c => delete c._merge);
      cur.sections[sec.id] = { room: sec.room, classes };
    } else if (!cur.event) {
      const vals = slots.map(s => clean(grid[r][s.col])).filter(Boolean);
      if (vals.length) cur.event = [...new Set(vals)].join(' / ');
    }
  }
  if (!days.length) throw new Error('Timetable: no dates found in column A');

  const sections = Object.keys(sectionRooms).sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1))).map(id => ({ id, room: sectionRooms[id] }));
  return {
    title, term: tw ? +tw[1] : null, week: tw ? +tw[2] : null,
    start: days[0].date, end: days[days.length - 1].date,
    slots: slots.map(({ col, ...s }) => s), sections, days
  };
}
