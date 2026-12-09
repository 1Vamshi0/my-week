/* Small wrapper around localStorage: everything the app shows is kept on the phone so it opens instantly. */
const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full or blocked */ } };

export const store = {
  key: () => get('mw.key'), setKey: v => set('mw.key', v),
  data: () => get('mw.data'), setData: v => set('mw.data', v),
  prefs: () => ({ section: 'S1', sound: true, ...(get('mw.prefs') || {}) }), setPrefs: v => set('mw.prefs', v)
};
