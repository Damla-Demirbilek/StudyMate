// Settings: API key, model, answer language, study profile, theme.
(() => {
  const { $, busy, toast, confirmClick, Store, Settings, Backend, LLM } = SM;

  function fill() {
    const s = Settings.get();
    $('#apiKey').value = s.apiKey;
    $('#model').value = s.model;
    $('#lang').value = s.lang;
    $('#profile').value = s.profile;
    $('#openalexKey').value = s.openalexKey;
  }

  function readForm() {
    return {
      apiKey: $('#apiKey').value.trim(),
      model: $('#model').value.trim() || SM.DEFAULT_MODEL,
      lang: $('#lang').value,
      profile: $('#profile').value.trim(),
      openalexKey: $('#openalexKey').value.trim()
    };
  }

  // Top-right chip and the demo strip.
  function refreshMode() {
    const s = Settings.get();
    const demo = Settings.isDemo();
    const chip = $('#modeChip');
    chip.textContent = demo ? 'Demo mode' : s.model;
    chip.title = demo ? 'No API key yet. Click to add one.' : (!s.apiKey && Backend.hasKey ? 'Gemini, through the StudyMate server' : 'Gemini, key saved in this browser');
    chip.classList.toggle('live', !demo);
    $('#demoStrip').hidden = !demo || Store.get('hideDemoStrip', false);
    const note = $('#serverNote');
    note.hidden = !Backend.on;
    note.textContent = Backend.hasKey
      ? 'The StudyMate server is running and has its own Gemini key, so you can leave the key field empty.'
      : 'The StudyMate server is running and stores your lectures. It has no Gemini key, so add one here or on the server.';
  }

  const THEMES = ['auto', 'light', 'dark'];
  const THEME_ICON = {
    auto: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 4a8 8 0 0 1 0 16Z" fill="currentColor"/></svg>',
    light: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><circle cx="12" cy="12" r="4" fill="currentColor"/><path stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/></svg>',
    dark: '<svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path fill="currentColor" d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>'
  };
  function applyTheme() {
    const t = Settings.get().theme;
    const dark = t === 'dark' || (t === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    $('#themeBtn').innerHTML = THEME_ICON[t];
    $('#themeBtn').title = `Theme: ${t} (click to change)`;
  }

  SM.pages.settings = {
    init() {
      fill();
      applyTheme();
      refreshMode();
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

      $('#themeBtn').addEventListener('click', () => {
        const t = Settings.get().theme;
        Settings.save({ theme: THEMES[(THEMES.indexOf(t) + 1) % THEMES.length] });
        applyTheme();
      });
      $('#demoHide').addEventListener('click', () => { Store.set('hideDemoStrip', true); refreshMode(); });

      $('#settingsForm').addEventListener('submit', (e) => {
        e.preventDefault();
        Settings.save(readForm());
        refreshMode();
        $('#settingsStatus').textContent = Settings.isDemo() ? 'Saved. There is no key, so demo mode stays on.' : 'Saved. Press "Test connection" to check the key.';
        toast('Settings saved');
      });

      $('#testKey').addEventListener('click', async (e) => {
        Settings.save(readForm());
        refreshMode();
        if (Settings.isDemo()) { $('#settingsStatus').textContent = 'Paste an API key first.'; return; }
        await busy(e.currentTarget, 'Testing…', async () => {
          try {
            const { entry } = await LLM.run('freeform', { prompt: 'Reply with exactly one word: ready' });
            $('#settingsStatus').textContent = `It works: ${entry.model} answered in ${(entry.ms / 1000).toFixed(1)} s.`;
          } catch (err) {
            $('#settingsStatus').textContent = err.message;
          }
        });
      });

      confirmClick($('#resetAll'), 'Click again to delete everything', () => {
        ['docs', 'activeDoc', 'exams', 'plan', 'restDays', 'planPrefs', 'log', 'settings', 'hideDemoStrip', 'evalHistory'].forEach((k) => Store.remove(k));
        location.hash = '#today';
        location.reload();
      });
    }
  };

  SM.refreshMode = refreshMode;
})();
