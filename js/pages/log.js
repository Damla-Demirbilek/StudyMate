// Prompt Log and Prompt designs (both in the Prompt Lab).
(() => {
  const { $, esc, today, download, toast, confirmClick, Log } = SM;
  const STEP_NAMES = [['task', 'Task'], ['role', 'Role'], ['format', 'Format'], ['context', 'Context'], ['refinement', 'Refinement']];

  const fiveSteps = (steps) => (steps ? `<div class="table-wrap"><table class="five"><tbody>${STEP_NAMES
    .map(([k, label]) => `<tr><th>${label}</th><td>${esc(steps[k] || '')}</td></tr>`).join('')}</tbody></table></div>` : '');

  function entryBody(e) {
    return `${fiveSteps(e.steps)}
      ${e.notes?.length ? `<p class="alert info"><b>Checked or corrected by the app:</b> ${e.notes.map(esc).join(' ')}</p>` : ''}
      ${e.system ? `<div><span class="code-label">System prompt</span><pre class="code">${esc(e.system)}</pre></div>` : ''}
      <div><span class="code-label">User prompt</span><pre class="code">${esc(e.user)}</pre></div>
      <div><span class="code-label">${e.ok ? 'Model answer' : 'Error'}</span><pre class="code">${esc(e.ok ? e.raw : e.error)}</pre></div>`;
  }

  function renderLog() {
    const list = Log.all();
    $('#logList').innerHTML = list.length ? list.map((e) => `
      <details class="log-item">
        <summary>
          <span class="log-title">${esc(e.title)} <span class="muted">v${e.version}${e.mode ? ' · ' + esc(e.mode) : ''}${e.source === 'lab' ? ' · comparison' : ''}</span>
            <span class="${e.ok ? 'ok-text' : 'err-text'}">${e.ok ? '· ok' : '· error'}</span>${e.notes?.length ? ' <span class="warn-text">· checked</span>' : ''}</span>
          <span class="log-meta">${new Date(e.time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · ${esc(e.model)} · ${((e.ms || 0) / 1000).toFixed(1)} s</span>
        </summary>
        <div class="log-body">${entryBody(e)}</div>
      </details>`).join('')
      : '<p class="placeholder">Nothing sent yet. Use any tool and its prompt will show up here.</p>';
  }

  // Inputs used to show the exact text of each prompt on the designs tab.
  function sampleInputs(id) {
    const doc = SM.Mock.sampleDoc;
    const base = { text: doc.text.slice(0, 400) + ' …', course: doc.course, lang: 'English', profile: '' };
    return {
      summarize: { ...base, mode: 'bullets' },
      quiz: { ...base, count: 5, difficulty: 'medium' },
      flashcards: { ...base, count: 10 },
      explain: { concept: 'few-shot prompting', level: 'child', context: '', lang: 'English' },
      planner: { exams: [{ course: 'Data Structures', date: '2026-12-22', topics: 'trees, graphs', difficulty: 'hard' }], minutesPerDay: 120, dates: [{ date: '2026-12-15', weekday: 'Tuesday' }, { date: '2026-12-16', weekday: 'Wednesday' }], missed: [], notes: '', lang: 'English' },
      coach: { prompt: 'Tell me about stress management.', purpose: '', lang: 'English' },
      sourceQueries: { topic: 'chain-of-thought prompting in education', notes: '' },
      sourceRank: { topic: 'chain-of-thought prompting in education', notes: '', works: [{ id: 'W123', title: 'Example paper', year: 2023, citations: 10, abstract: '…' }], lang: 'English' }
    }[id];
  }

  function renderDesigns() {
    $('#designList').innerHTML = Object.entries(SM.PROMPTS).filter(([id]) => id !== 'freeform').map(([id, p]) => `
      <article class="design">
        <div class="box-head"><h3>${esc(p.title)}</h3><span class="log-meta">v1 → v${p.version} · ${p.json ? 'JSON with schema' : 'Markdown'} · temperature ${SM.PROMPTS_V1[id].temperature} → ${p.temperature}</span></div>
        ${fiveSteps(p.steps)}
        ${p.changelog.length ? `<div><span class="code-label">What changed since the midterm, and why</span><ul class="changelog">${p.changelog.map((c) => `<li>${esc(c.change)}<span>${esc(c.reason)}</span></li>`).join('')}</ul></div>` : ''}
        <div><button type="button" class="btn small" data-show-text="${id}">Show the exact text of v1 and v2</button></div>
      </article>`).join('');
  }

  function showText(id) {
    const inputs = sampleInputs(id);
    const v1 = SM.PROMPTS_V1[id].build(inputs);
    const v2 = SM.PROMPTS[id].build(inputs);
    const block = (label, b) => `<div><span class="code-label">${label} · system</span><pre class="code">${esc(b.system)}</pre>
      <span class="code-label">${label} · user</span><pre class="code">${esc(b.user)}</pre></div>`;
    $('#dialogTitle').textContent = SM.PROMPTS[id].title + ': v1 and v2';
    $('#dialogBody').innerHTML = `<p class="hint">Built with a short sample input so you can compare the wording.</p>
      <div class="side-by-side">${block('v1', v1)}${block('v2', v2)}</div>`;
    $('#promptDialog').showModal();
  }

  SM.pages.log = {
    init() {
      $('#logDownload').addEventListener('click', () => download(`studymate-prompt-log-${today()}.json`, JSON.stringify(Log.all(), null, 2), 'application/json'));
      confirmClick($('#logClear'), 'Click again to clear', () => { Log.clear(); renderLog(); toast('Log cleared'); });
      $('#designList').addEventListener('click', (e) => {
        const b = e.target.closest('[data-show-text]');
        if (b) showText(b.dataset.showText);
      });

      // "View prompt" links anywhere on the site open the log entry in a dialog.
      document.addEventListener('click', (e) => {
        const b = e.target.closest('[data-entry]');
        if (!b) return;
        const entry = Log.find(b.dataset.entry);
        if (!entry) { toast('This prompt is no longer in the log.'); return; }
        $('#dialogTitle').textContent = `${entry.title} (v${entry.version})`;
        $('#dialogBody').innerHTML = `<p class="log-meta">${esc(entry.model)} · ${((entry.ms || 0) / 1000).toFixed(1)} s · temperature ${entry.temperature}</p>${entryBody(entry)}`;
        $('#promptDialog').showModal();
      });
      $('#dialogClose').addEventListener('click', () => $('#promptDialog').close());
      $('#promptDialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });
      renderDesigns();
    },
    show: renderLog
  };
})();
