/*
 * Mess menu PDF -> one menu per day.
 *
 * The weekly PDF is a table: a header row of day names ("Monday" ...) with
 * dates under them ("7th-Dec"), then four sections headed BREAKFAST, LUNCH,
 * SNACKS and DINNER, each dish sitting in its day's column. Extra counters
 * (Bowld Over, Delhicious) are rows with a rotated label in the left margin;
 * those rows, and the "alternate meal preference" notes, are skipped.
 */
import { getDocumentProxy } from 'unpdf';

const SECTIONS = ['breakfast', 'lunch', 'snacks', 'dinner'];
const DAY_RE = /^(mon|tues|wednes|thurs|fri|satur|sun)day$/i;
const DATE_RE = /^(\d{1,2})(?:st|nd|rd|th)?[\s-]*([A-Za-z]{3,9})/;
const NOTE_RE = /preference|preorder|buffet|to book|no bowl/i;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const iso = (y, m, d) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

async function pageItems(page) {
  const { items } = await page.getTextContent();
  const top = page.view[3];
  return items
    .filter(it => clean(it.str))
    .map(it => ({
      text: clean(it.str),
      x: it.transform[4],
      y: top - it.transform[5],          // distance from the top of the page
      w: it.width,
      h: Math.abs(it.transform[3]) || 6
    }))
    .map(it => ({ ...it, cx: it.x + it.w / 2 }));
}

/**
 * @param {Uint8Array|ArrayBuffer} bytes  the PDF
 * @param {Date} received                 when the email arrived (gives the year)
 * @returns {{ start, end, days: [{ date, weekday, meals: {breakfast:[],lunch:[],snacks:[],dinner:[]} }], warnings: [] }}
 */
export async function parseMessPdf(bytes, received = new Date()) {
  const pdf = await getDocumentProxy(bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes));
  const warnings = [];
  let result = null;

  for (let p = 1; p <= pdf.numPages && !result; p++) {
    const items = await pageItems(await pdf.getPage(p));

    /* 1. Day columns from the header row of day names. */
    const dayHeads = items.filter(it => DAY_RE.test(it.text));
    if (dayHeads.length < 5) continue;
    const headY = dayHeads[0].y;
    const cols = dayHeads.filter(it => Math.abs(it.y - headY) < 4).sort((a, b) => a.cx - b.cx);
    const spacing = (cols[cols.length - 1].cx - cols[0].cx) / (cols.length - 1);
    const leftEdge = cols[0].cx - spacing / 2;

    /* 2. Dates under the day names ("7th-Dec"). */
    const dates = cols.map(col => {
      const d = items.find(it => it.y > col.y && it.y < col.y + 14 && Math.abs(it.cx - col.cx) < spacing / 2 && DATE_RE.test(it.text));
      if (!d) return null;
      const m = d.text.match(DATE_RE);
      const month = MONTHS.indexOf(m[2].slice(0, 3).toLowerCase());
      if (month < 0) return null;
      let year = received.getFullYear();
      if (month - received.getMonth() < -6) year++;       /* sent in December for January */
      else if (month - received.getMonth() > 6) year--;
      return iso(year, month, +m[1]);
    });
    if (dates.some(d => !d)) warnings.push('Some dates in the header could not be read');

    /* 3. Section headings. */
    /* Only headings inside the table: the margin labels of the extra counters also say "LUNCH" etc. */
    const heads = SECTIONS.map(name => items.find(it => it.text.toLowerCase() === name && it.y > headY && it.x >= leftEdge)).map((it, i) => it && { name: SECTIONS[i], y: it.y });
    if (heads.some(h => !h)) warnings.push('Missing section heading: ' + SECTIONS.filter((_, i) => !heads[i]).join(', '));
    const found = heads.filter(Boolean).sort((a, b) => a.y - b.y);

    /* 4. Rows to skip: anything level with a label in the left margin (Bowld Over etc.), and notes. */
    const marginYs = items.filter(it => it.x + it.w < leftEdge - 1 && it.y > headY).map(it => it.y);
    const inBand = y => marginYs.some(my => Math.abs(my - y) < 4);
    const stops = items.filter(it => it.y > headY && (NOTE_RE.test(it.text) || it.x + it.w < leftEdge - 1)).map(it => it.y);

    const days = cols.map((col, i) => ({ date: dates[i], weekday: col.text, meals: { breakfast: [], lunch: [], snacks: [], dinner: [] } }));

    found.forEach((sec, si) => {
      const next = found[si + 1];
      /* The last section ends at the first skipped row below it (the counters start there). */
      const end = next ? next.y : Math.min(Infinity, ...stops.filter(y => y > sec.y + 2));
      const inSection = items
        .filter(it => it.y > sec.y + 2 && it.y < end - 1)
        .filter(it => !SECTIONS.includes(it.text.toLowerCase()) && !NOTE_RE.test(it.text) && !inBand(it.y))
        .sort((a, b) => a.y - b.y || a.x - b.x);
      for (const it of inSection) {
        if (it.w > spacing * 1.15) continue;                       /* spans several days: not a single dish */
        const ci = cols.findIndex(c => Math.abs(c.cx - it.cx) <= spacing / 2);
        if (ci < 0) continue;
        const list = days[ci].meals[sec.name];
        /* A line like "(90gms)" belongs to the dish above it. */
        if (/^\(/.test(it.text) && list.length) list[list.length - 1] += ' ' + it.text;
        else list.push(it.text);
      }
    });

    const known = dates.filter(Boolean).sort();
    result = { start: known[0] || null, end: known[known.length - 1] || null, days, warnings };
  }

  if (!result) throw new Error('No day columns (Monday ... Sunday) found in the mess menu PDF');
  return result;
}
