export const pad = n => String(n).padStart(2, '0');
export const isoDate = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const minutesOf = d => d.getHours() * 60 + d.getMinutes();
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const mondayOf = d => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); return addDays(x, -((x.getDay() + 6) % 7)); };

export const clock12 = m => { const h = Math.floor(m / 60) % 24; return ((h + 11) % 12 + 1) + ':' + pad(m % 60) + (h < 12 ? ' am' : ' pm'); };
export const hm = m => Math.floor(m / 60) + ':' + pad(m % 60);
export const timeLabel = m => { const h = Math.floor(m / 60) % 24; return ((h + 11) % 12 + 1) + ':' + pad(m % 60); };

export function countdown(ms) {
  const m = Math.round(ms / 60000);
  if (m < 0) return 'late';
  const d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : `${h}h ${m % 60}m`;
}

export const shortDay = d => d.toLocaleDateString('en-IN', { weekday: 'short' }).toLowerCase();
export const dayMonth = d => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }).toLowerCase();
