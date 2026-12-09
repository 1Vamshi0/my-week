/*
 * POST   /api/assignments            { name, due }   add
 * PATCH  /api/assignments?id=...     { done: true }   mark done
 * DELETE /api/assignments?id=...                     delete
 */
import { handler } from '../lib/http.js';
import { db, check } from '../lib/db.js';

export default handler(async (req, res) => {
  const id = req.query.id;
  const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  if (req.method === 'POST') {
    const name = String(body.name || '').trim().slice(0, 200);
    const due = new Date(body.due);
    if (!name || isNaN(due)) { res.status(400).json({ error: 'Add a name and a valid deadline' }); return; }
    return check(await db().from('assignments').insert({ name, due: due.toISOString() }).select('id, name, due, done_at').single());
  }
  if (!id) { res.status(400).json({ error: 'Missing id' }); return; }
  if (req.method === 'PATCH') return check(await db().from('assignments').update({ done_at: body.done === false ? null : new Date().toISOString() }).eq('id', id).select('id, name, due, done_at').single());
  if (req.method === 'DELETE') { check(await db().from('assignments').delete().eq('id', id)); return { ok: true }; }
  res.status(405).json({ error: 'Use POST, PATCH or DELETE' });
});
