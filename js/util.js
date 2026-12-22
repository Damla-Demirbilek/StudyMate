// Small helpers shared by every page. Everything hangs off one global, SM,
// so the site still works when index.html is opened straight from disk.
window.SM = window.SM || { pages: {} };

(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Model output is Markdown. marked + DOMPurify come from a CDN; if they did
  // not load (offline), show the plain text instead of breaking the page.
  function md(text) {
    if (window.marked && window.DOMPurify) return DOMPurify.sanitize(marked.parse(String(text || '')));
    return `<pre class="plain-out">${esc(text)}</pre>`;
  }

  // Dates are handled as local "YYYY-MM-DD" strings to avoid time-zone bugs.
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseISO = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parseISO(s); d.setDate(d.getDate() + n); return iso(d); };
  const today = () => iso(new Date());
  const daysBetween = (a, b) => Math.round((parseISO(b) - parseISO(a)) / 864e5);
  const fmtDate = (s, opts = { weekday: 'short', day: 'numeric', month: 'short' }) =>
    parseISO(s).toLocaleDateString('en-GB', opts);
  const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  const uid = () => Math.random().toString(36).slice(2, 10);
  const wordCount = (t) => (String(t || '').match(/\S+/g) || []).length;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  let toastTimer;
  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
  }

  async function copy(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast('Copied');
    } catch {
      toast('Your browser blocked copying. Select the text and press Ctrl+C.');
    }
  }

  function download(name, content, type = 'text/plain') {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([content], { type }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // Disables a button and shows a spinner while an async job runs.
  async function busy(btn, label, job) {
    const old = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(label)}`;
    try { return await job(); } finally { btn.disabled = false; btn.innerHTML = old; }
  }

  // A destructive button needs a second click within 4 seconds.
  function confirmClick(btn, confirmLabel, action) {
    const label = btn.textContent;
    let armed = false;
    let timer;
    btn.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        btn.textContent = confirmLabel;
        timer = setTimeout(() => { armed = false; btn.textContent = label; }, 4000);
        return;
      }
      clearTimeout(timer);
      armed = false;
      btn.textContent = label;
      action();
    });
  }

  const loading = (label) => `
    <div class="loading" role="status">
      <p>${esc(label)}</p>
      <span class="line" style="width:90%"></span><span class="line" style="width:72%"></span>
      <span class="line" style="width:84%"></span><span class="line" style="width:55%"></span>
    </div>`;

  const errorBox = (err) => `
    <div class="alert bad"><strong>That did not work.</strong> ${esc(err.message || err)}
    ${err.entryId ? `<button type="button" class="link" data-entry="${err.entryId}">See what was sent</button>` : ''}</div>`;

  // The small line under every AI result: model, time, and a link to the exact prompt.
  const runInfo = (entry) => `
    <p class="run-info">
      <span>${esc(entry.model)}</span><span>prompt v${entry.version}</span>
      <span>${(entry.ms / 1000).toFixed(1)} s</span>
      <button type="button" class="link" data-entry="${entry.id}">View prompt</button>
    </p>`;

  Object.assign(SM, {
    $, $$, esc, md, iso, parseISO, addDays, today, daysBetween, fmtDate, WEEKDAYS,
    uid, wordCount, wait, toast, copy, download, busy, confirmClick, loading, errorBox, runInfo
  });
})();
