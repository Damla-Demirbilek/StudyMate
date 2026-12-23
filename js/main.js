// Starts the pages and switches between them with the URL hash (#summary, #lab/log …).
(() => {
  const { $, $$, Backend, toast } = SM;
  const VIEWS = ['today', 'lectures', 'summary', 'quiz', 'cards', 'explain', 'planner', 'sources', 'lab', 'settings', 'about'];
  const LAB = ['coach', 'evaluate', 'log', 'designs'];

  function updateTabFade() {
    const t = $('#tabs');
    t.classList.toggle('more-right', t.scrollLeft + t.clientWidth < t.scrollWidth - 4);
  }

  function route() {
    const [name, sub] = (location.hash.slice(1) || 'today').split('/');
    const view = VIEWS.includes(name) ? name : 'today';

    $$('.view').forEach((v) => { v.hidden = v.dataset.view !== view; });
    $$('#tabs a').forEach((a) => {
      const on = a.getAttribute('href') === '#' + view;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });

    // Keep the open tab visible when the tab row scrolls (phones).
    const tabs = $('#tabs');
    const active = $('#tabs a.active');
    if (active && tabs.scrollWidth > tabs.clientWidth) {
      const left = active.offsetLeft - tabs.offsetLeft;
      if (left < tabs.scrollLeft || left + active.offsetWidth > tabs.scrollLeft + tabs.clientWidth) {
        tabs.scrollLeft = left - (tabs.clientWidth - active.offsetWidth) / 2;
      }
    }
    updateTabFade();

    if (view === 'lab') {
      const panel = LAB.includes(sub) ? sub : 'coach';
      $$('.subtabs a').forEach((a) => a.setAttribute('aria-selected', String(a.dataset.sub === panel)));
      $$('[data-sub-panel]').forEach((p) => { p.hidden = p.dataset.subPanel !== panel; });
      if (panel === 'log') SM.pages.log.show();
    }
    if (view === 'today') SM.pages.today.show();
    if (view === 'planner') SM.pages.planner.show();

    const h1 = $(`.view[data-view="${view}"] h1`);
    document.title = view === 'today' ? 'StudyMate' : `${h1.textContent} · StudyMate`;
    window.scrollTo(0, 0);
  }

  // lectures first: the other pages read the current lecture when they start.
  ['lectures', 'settings', 'summary', 'quiz', 'cards', 'explain', 'planner', 'sources', 'coach', 'evaluate', 'log', 'today']
    .forEach((name) => SM.pages[name].init());

  window.addEventListener('hashchange', route);
  $('#tabs').addEventListener('scroll', updateTabFade, { passive: true });
  window.addEventListener('resize', updateTabFade);
  route();

  // If the page is served by the C# backend, use its database and API key.
  Backend.init().then(async (on) => {
    SM.refreshMode();
    if (!on) return;
    try {
      await SM.lectures.syncWithServer();
    } catch (err) {
      toast('Could not load lectures from the server: ' + err.message);
    }
  });
})();
