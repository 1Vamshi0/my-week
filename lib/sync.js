/*
 * Reads the recent timetable and mess emails, parses any not seen before, and saves
 * them in the `weeks` table. Emails already parsed are skipped, so a sync with
 * nothing new is quick.
 */
import { SOURCES, KEEP } from './config.js';
import { searchMessages, attachmentBytes } from './gmail.js';
import { parseTimetable } from './parseTimetable.js';
import { parseMessPdf } from './parseMess.js';
import { db, check } from './db.js';

function pickAttachment(src, msg) {
  const ok = msg.attachments.filter(a => {
    const n = a.name.toLowerCase();
    if (src.exclude.some(x => n.includes(x))) return false;
    if (!src.fileTypes.test(a.name)) return false;
    const text = (n + ' ' + msg.subject).toLowerCase();
    return src.hints.some(h => text.includes(h));
  });
  ok.sort((a, b) => /mess/i.test(b.name) - /mess/i.test(a.name));
  return ok[0] || null;
}

export async function syncKind(kind) {
  const src = SOURCES[kind];
  const msgs = (await searchMessages(src.query, 10)).filter(m => pickAttachment(src, m)).slice(0, KEEP);
  if (!msgs.length) return { kind, found: 0, added: [], query: src.query };

  const known = new Set(check(await db().from('weeks').select('message_id').in('message_id', msgs.map(m => m.id))).map(r => r.message_id));
  const added = [], failed = [];
  for (const m of msgs.filter(m => !known.has(m.id))) {
    const att = pickAttachment(src, m);
    try {
      const bytes = await attachmentBytes(m.id, att.id);
      const data = kind === 'timetable' ? parseTimetable(bytes) : await parseMessPdf(bytes, m.received);
      check(await db().from('weeks').upsert({
        message_id: m.id, kind, subject: m.subject, file_name: att.name, received: m.received.toISOString(),
        range_start: data.start, range_end: data.end, data
      }));
      added.push(m.subject);
    } catch (e) {
      failed.push({ subject: m.subject, error: String(e.message || e) });
    }
  }
  return { kind, found: msgs.length, added, failed };
}

export async function syncAll() {
  const out = {};
  for (const kind of Object.keys(SOURCES)) {
    try { out[kind] = await syncKind(kind); }
    catch (e) { out[kind] = { kind, error: String(e.message || e) }; }
  }
  check(await db().from('meta').upsert({ key: 'last_sync', value: { at: new Date().toISOString(), result: out } }));
  return out;
}

/* Everything the app needs, from the database only (fast). */
export async function snapshot() {
  const weeks = check(await db().from('weeks').select('message_id, kind, subject, received, range_start, range_end, data').order('received', { ascending: false }).limit(12));
  const assignments = check(await db().from('assignments').select('id, name, due, done_at').is('done_at', null).order('due'));
  const meta = check(await db().from('meta').select('value').eq('key', 'last_sync').maybeSingle());
  const pick = kind => weeks.filter(w => w.kind === kind).slice(0, 3);
  return { timetables: pick('timetable'), menus: pick('mess'), assignments, lastSync: meta?.value || null, at: new Date().toISOString() };
}
