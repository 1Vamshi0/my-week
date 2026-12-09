/* Builds test/fixtures/timetable-sample.xlsx: made-up data in the same layout as the real weekly sheet. */
import * as XLSX from 'xlsx';
import fs from 'fs';
const slots = ['9.45 AM -11.15 AM', '11.30 AM -1.00 PM', '2.00 PM -3.30 PM', '3.45 PM -5.15 PM'];
const subj = ['Business Research Methods Prof. Rao (13)', 'Organisational Behaviour II ( 13) Prof. Iyer', 'Financial Management I (18)Prof. Menon', 'Marketing Management II (11) Dr. Kavitha', 'Operations Research (9) Prof. Nair', ''];
const rooms = ['Lake Eibsee', 'Lake Como', 'Lake Constance', 'Lake Geneva'];
const aoa = [['Post Graduate Diploma in Management 2026-28, Term - 2, Week 12'], ['Day /Time', 'Sections & class rooms', ...slots]];
const merges = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 5 } }];
const start = Date.UTC(2026, 11, 7);
for (let d = 0; d < 7; d++) {
  const serial = (start + d * 864e5) / 864e5 + 25569, r0 = aoa.length;
  if (d >= 5) { aoa.push([serial, '', d === 5 ? 'CCS' : 'SUNDAY', '', '', '']); merges.push({ s: { r: r0, c: 2 }, e: { r: r0, c: 5 } }); continue; }
  for (let s = 0; s < 4; s++) aoa.push([s ? '' : serial, `S${s + 1}\n${rooms[s]}`, ...slots.map((_, i) => subj[(d + s + i) % 6])]);
  merges.push({ s: { r: r0, c: 0 }, e: { r: r0 + 3, c: 0 } });
  if (d === 2) merges.push({ s: { r: r0, c: 4 }, e: { r: r0, c: 5 } });   /* a double-slot class */
}
const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!merges'] = merges;
const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Week 12');
fs.writeFileSync('test/fixtures/timetable-sample.xlsx', XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }));
console.log('written');
