// Browser storage, settings and the optional C# backend.
(() => {
  const PREFIX = 'sm_';

  const Store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem(PREFIX + key);
        return v == null ? fallback : JSON.parse(v);
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; }
    },
    remove(key) {
      try { localStorage.removeItem(PREFIX + key); } catch { /* storage disabled */ }
    }
  };

  const DEFAULT_MODEL = 'gemini-3.8-flash';

  const Settings = {
    defaults: { apiKey: '', model: DEFAULT_MODEL, lang: 'English', theme: 'auto', profile: '', openalexKey: '' },
    get() { return { ...this.defaults, ...Store.get('settings', {}) }; },
    save(patch) { const s = { ...this.get(), ...patch }; Store.set('settings', s); return s; },
    lang() { return this.get().lang; },
    profile() { return this.get().profile.trim(); },
    isDemo() { return !this.get().apiKey && !Backend.hasKey; }
  };

  // When the site is served by the backend (see /backend), materials live in
  // its SQLite database and Gemini calls go through it, so the API key never
  // reaches the browser. Opened any other way, Backend.on stays false.
  const Backend = {
    on: false,
    hasKey: false,

    async init() {
      // The backend only runs on the student's own computer, so a public copy
      // (GitHub Pages) or a file opened from disk does not need to ask.
      if (!/^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname)) return false;
      try {
        const r = await fetch('api/health', { cache: 'no-store' });
        if (r.ok) {
          const j = await r.json();
          this.on = j?.ok === true;
          this.hasKey = this.on && !!j.geminiKey;
        }
      } catch {
        this.on = false;
        this.hasKey = false;
      }
      return this.on;
    },

    async req(method, path, body) {
      let r;
      try {
        r = await fetch('api/' + path, {
          method,
          headers: body ? { 'Content-Type': 'application/json' } : {},
          body: body ? JSON.stringify(body) : undefined
        });
      } catch {
        throw new Error('Could not reach the StudyMate server. Is the backend still running?');
      }
      if (r.status === 204) return null;
      const data = await r.json().catch(() => null);
      if (!r.ok) {
        const details = data?.errors ? Object.values(data.errors).flat().join(' ') : '';
        throw new Error(details || data?.detail || data?.title || `Server error ${r.status}.`);
      }
      return data;
    },

    listDocs() { return this.req('GET', 'materials'); },
    addDoc(d) { return this.req('POST', 'materials', { name: d.name, course: d.course || '', pages: d.pages || 0, text: d.text }); },
    setCourse(id, course) { return this.req('PATCH', 'materials/' + encodeURIComponent(id), { course }); },
    removeDoc(id) { return this.req('DELETE', 'materials/' + encodeURIComponent(id)); }
  };

  Object.assign(SM, { Store, Settings, Backend, DEFAULT_MODEL });
})();
