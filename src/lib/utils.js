export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export const fmtTime = (s) => {
  if (!isFinite(s) || s < 0) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
};

export const fmtDate = (ts) => {
  if (!ts) return '';
  const d = new Date(ts);
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
};

export const fmtRel = (ts) => {
  if (!ts) return '';
  const diff = Date.now() - ts;
  const m = 60_000, h = 3_600_000, d = 86_400_000;
  if (diff < m) return 'just now';
  if (diff < h) return Math.floor(diff / m) + 'm ago';
  if (diff < d) return Math.floor(diff / h) + 'h ago';
  if (diff < d * 7) return Math.floor(diff / d) + 'd ago';
  return fmtDate(ts);
};

export const toFileUrl = (p) => 'file://' + encodeURI(p).replace(/#/g, '%23');

export const cssUrl = (p) => p ? `url("${toFileUrl(p)}")` : '';

export const debounce = (fn, ms = 300) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

export const fileExt = (name = '') =>
  (name.split('.').pop() || '').toLowerCase();

export const bySearch = (item, q, fields = ['title']) => {
  if (!q) return true;
  const ql = q.toLowerCase();
  for (const f of fields) {
    const v = item[f];
    if (Array.isArray(v)) {
      if (v.some(x => String(x).toLowerCase().includes(ql))) return true;
    } else if (v != null && String(v).toLowerCase().includes(ql)) {
      return true;
    }
  }
  return false;
};

export const sortBy = (arr, key, dir = 'desc') => {
  const sign = dir === 'asc' ? 1 : -1;
  return arr.slice().sort((a, b) => {
    const av = a[key], bv = b[key];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    if (typeof av === 'string') return av.localeCompare(bv) * sign;
    return (av - bv) * sign;
  });
};

export const probeDuration = (path) => new Promise(resolve => {
  const a = new Audio();
  a.preload = 'metadata';
  a.src = toFileUrl(path);
  const done = () => resolve(a.duration || 0);
  a.addEventListener('loadedmetadata', done);
  a.addEventListener('error', () => resolve(0));
  setTimeout(() => resolve(a.duration || 0), 4000);
});

export const sha256 = async (text) => {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
};
