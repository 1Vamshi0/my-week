/*
 * The API is open by default: no key needed.
 * Optional: set APP_KEY in Vercel to require it again (the app would then need it in the x-app-key header).
 */
import { timingSafeEqual } from 'node:crypto';

export function authorised(req) {
  const want = process.env.APP_KEY || '';
  if (!want) return true;
  const got = String(req.headers['x-app-key'] || '');
  const a = Buffer.from(want), b = Buffer.from(got);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function handler(fn) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!authorised(req)) return res.status(401).json({ error: 'This app needs the APP_KEY set in Vercel' });
    try {
      const out = await fn(req, res);
      if (!res.headersSent) res.status(200).json(out);
    } catch (e) {
      console.error(e);
      res.status(500).json({ error: String(e.message || e) });
    }
  };
}
