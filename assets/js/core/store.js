/* localStorage wrapper (namespaced + versioned). Only UI preferences (e.g. sidebar state) are kept here, never secrets or content. */
const P = 'hacdc-admin:v1:';
const mem = new Map();
export const store = {
  get(k, d = null) {
    if (mem.has(k)) return mem.get(k);
    try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem(P + k, JSON.stringify(v)); mem.delete(k); return true; } catch { mem.set(k, v); return false; }
  },
  remove(k) { mem.delete(k); try { localStorage.removeItem(P + k); } catch { /* ignore */ } },
  keys() { try { return Object.keys(localStorage).filter((k) => k.startsWith(P)).map((k) => k.slice(P.length)); } catch { return [...mem.keys()]; } },
  clearAll() { this.keys().forEach((k) => this.remove(k)); mem.clear(); },
};
