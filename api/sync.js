/* POST /api/sync : check Gmail for new timetable and mess emails, then return fresh data. */
import { handler } from '../lib/http.js';
import { syncAll, snapshot } from '../lib/sync.js';

export const config = { maxDuration: 60 };

export default handler(async (req, res) => {
  if (req.method !== 'POST') { res.status(405).json({ error: 'Use POST' }); return; }
  const result = await syncAll();
  return { ...(await snapshot()), result };
});
