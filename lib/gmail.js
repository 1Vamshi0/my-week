/*
 * Minimal Gmail API client: read-only, using the refresh token from your one-time sign-in.
 * Env: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN
 */
const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

let cached = { token: null, expires: 0 };

async function accessToken() {
  if (cached.token && Date.now() < cached.expires - 60000) return cached.token;
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID,
      client_secret: process.env.GOOGLE_CLIENT_SECRET,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN,
      grant_type: 'refresh_token'
    })
  });
  const j = await res.json();
  if (!res.ok) throw new Error('Google sign-in failed (' + (j.error_description || j.error || res.status) + '). The refresh token may have been revoked: make a new one.');
  cached = { token: j.access_token, expires: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

async function get(path) {
  const res = await fetch(API + path, { headers: { Authorization: 'Bearer ' + await accessToken() } });
  if (!res.ok) throw new Error('Gmail API ' + res.status + ': ' + (await res.text()).slice(0, 200));
  return res.json();
}

const header = (msg, name) => (msg.payload.headers || []).find(h => h.name.toLowerCase() === name)?.value || '';

function attachmentsOf(part, out = []) {
  if (part.filename && part.body && part.body.attachmentId) out.push({ name: part.filename, mime: part.mimeType, id: part.body.attachmentId });
  (part.parts || []).forEach(p => attachmentsOf(p, out));
  return out;
}

/** Newest messages for a search, with their attachment list (no attachment bytes yet). */
export async function searchMessages(query, max = 10) {
  const list = await get('/messages?maxResults=' + max + '&q=' + encodeURIComponent(query));
  const msgs = await Promise.all((list.messages || []).map(m => get('/messages/' + m.id + '?format=full')));
  return msgs
    .map(m => ({ id: m.id, subject: header(m, 'subject'), from: header(m, 'from'), received: new Date(Number(m.internalDate)), attachments: attachmentsOf(m.payload) }))
    .sort((a, b) => b.received - a.received);
}

/** One attachment's bytes. */
export async function attachmentBytes(messageId, attachmentId) {
  const j = await get('/messages/' + messageId + '/attachments/' + attachmentId);
  return new Uint8Array(Buffer.from(j.data, 'base64url'));
}
