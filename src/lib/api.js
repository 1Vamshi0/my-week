import { store } from './store.js';

async function call(path, opts = {}) {
  const key = store.key();
  if (!key) throw new Error('Add your app key first');
  let res;
  try {
    res = await fetch('/api/' + path, { ...opts, headers: { 'Content-Type': 'application/json', 'x-app-key': key, ...(opts.headers || {}) } });
  } catch {
    throw new Error("You're offline. Showing the saved copy.");
  }
  const body = await res.json().catch(() => ({}));
  if (res.status === 401) throw new Error('The app key is wrong. Check APP_KEY in Vercel.');
  if (!res.ok) throw new Error(body.error || 'Server error ' + res.status);
  return body;
}

export const api = {
  data: () => call('data'),
  sync: () => call('sync', { method: 'POST' }),
  addAssignment: (name, due) => call('assignments', { method: 'POST', body: JSON.stringify({ name, due }) }),
  doneAssignment: id => call('assignments?id=' + encodeURIComponent(id), { method: 'PATCH', body: JSON.stringify({ done: true }) })
};
