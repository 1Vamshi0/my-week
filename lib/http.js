/* Every API call must carry your APP_KEY. The app sends it in the x-app-key header. */
import { timingSafeEqual } from 'node:crypto';

export function authorised(req) {
  const want = process.env.APP_KEY || '';
  const got = String(req.headers['x-app-key'] || '');
  if (!want || want.length < 16) return false;
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function handler(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!authorised(req)) return res.status(401).json({ error: 'Wrong or missing app key' });
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.status(200).json(out);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: String(e.message || e) });
    }
  };
}
