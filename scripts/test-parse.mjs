/*
 * Check the parsers on your machine, no Google or database needed.
 *   npm run test:parse                         uses the samples in test/fixtures
 *   npm run test:parse -- path/to/file.xlsx    a real timetable you downloaded
 *   npm run test:parse -- path/to/menu.pdf     a real mess menu
 */
import fs from 'fs';
import { parseTimetable } from '../lib/parseTimetable.js';
import { parseMessPdf } from '../lib/parseMess.js';

const files = process.argv.slice(2);
if (!files.length) files.push('test/fixtures/timetable-sample.xlsx', 'test/fixtures/mess-sample.pdf');

for (const f of files) {
  const bytes = new Uint8Array(fs.readFileSync(f));
  console.log('\n=== ' + f);
  if (/\.xlsx?$/i.test(f)) {
    const t = parseTimetable(bytes);
    console.log(`${t.title}\nterm ${t.term}, week ${t.week}: ${t.start} to ${t.end}, sections ${t.sections.map(s => s.id).join(' ')}`);
    for (const d of t.days) {
      console.log(`  ${d.date} ${d.weekday}${d.event ? '  [' + d.event + ']' : ''}`);
      (d.sections.S1?.classes || []).forEach(c => console.log(`      ${c.startLabel} to ${c.endLabel}  ${c.subject}  ${c.prof}  ${c.session ?? ''}`));
    }
  } else {
    const m = await parseMessPdf(bytes, new Date());
    console.log(`menu ${m.start} to ${m.end}${m.warnings.length ? '  warnings: ' + m.warnings.join('; ') : ''}`);
    for (const d of m.days) {
      console.log(`  ${d.date} ${d.weekday}`);
      for (const [meal, dishes] of Object.entries(d.meals)) console.log(`      ${meal.padEnd(9)} ${dishes.join(', ')}`);
    }
  }
}
