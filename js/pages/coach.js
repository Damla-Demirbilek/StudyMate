// Prompt Coach: scores a prompt on the five steps, rewrites it, and can run both.
(() => {
  const { $, esc, md, busy, copy, loading, errorBox, runInfo, LLM, Settings } = SM;
  const STEPS = [['task', 'Task'], ['role', 'Role'], ['format', 'Format'], ['context', 'Context'], ['refinement', 'Refinement']];

  // Scores are clamped to 0–2, whatever the model sends back.
  function scoresOf(data) {
    const s = {};
    STEPS.forEach(([k]) => { s[k] = Math.max(0, Math.min(2, Math.round(Number(data?.scores?.[k]) || 0))); });
    s.total = STEPS.reduce((sum, [k]) => sum + s[k], 0);
    return s;
  }

  function verdict(total) {
    if (total >= 9) return 'A strong prompt.';
    if (total >= 6) return 'A good start; a few steps are missing.';
    if (total >= 3) return 'Several steps need work.';
    return 'Very vague. Start from the improved version below.';
  }

  async function runBoth(btn, original, improved) {
    const box = $('#compareOut');
    box.innerHTML = `<div class="side-by-side">
      <div class="box"><h3>Your prompt</h3><div id="cmpA">${loading('Running…')}</div></div>
      <div class="box"><h3>Improved prompt</h3><div id="cmpB">${loading('Running…')}</div></div></div>`;
    await busy(btn, 'Running both…', async () => {
      const run = async (prompt, el) => {
        try {
          const { data, entry } = await LLM.run('freeform', { prompt });
          $(el).innerHTML = `<div class="prose">${md(data)}</div>${runInfo(entry)}`;
        } catch (err) {
          $(el).innerHTML = errorBox(err);
        }
      };
      await Promise.all([run(original, '#cmpA'), run(improved, '#cmpB')]);
    });
  }

  async function grade(e) {
    e.preventDefault();
    const prompt = $('#coachPrompt').value.trim();
    if (!prompt) return;
    const out = $('#coachOut');
    out.innerHTML = loading('Scoring your prompt on the five steps…');
    await busy($('#coachForm button[type=submit]'), 'Scoring…', async () => {
      try {
        const { data, entry } = await LLM.run('coach', { prompt, purpose: $('#coachPurpose').value.trim(), lang: Settings.lang() });
        const s = scoresOf(data);
        const fb = data.feedback || {};
        const ev = data.evidence || {};
        const improved = String(data.improved_prompt || '').trim();

        out.innerHTML = `
          <div class="box">
            <div class="coach-grid">
              <div><p class="muted">Five-step score</p><p class="big-score">${s.total}<small> / 10</small></p><p>${verdict(s.total)}</p></div>
              <div class="rubric">${STEPS.map(([k, label]) => `
                <div class="crit">
                  <b>${label}</b>
                  <span class="meter ${s[k] === 0 ? 'zero' : ''}" role="img" aria-label="${s[k]} of 2"><i class="${s[k] >= 1 ? 'on' : ''}"></i><i class="${s[k] >= 2 ? 'on' : ''}"></i></span>
                  <span>${esc(fb[k] || '')}${ev[k] && ev[k] !== 'none' ? `<q>${esc(ev[k])}</q>` : ''}</span>
                </div>`).join('')}
              </div>
            </div>
            ${runInfo(entry)}
          </div>
          <div class="box">
            <div class="box-head"><h2>Improved prompt</h2><button type="button" class="btn small" data-act="copy">Copy</button></div>
            <pre class="prompt-box">${esc(improved)}</pre>
            ${Array.isArray(data.changes) && data.changes.length ? `<h3>What changed</h3><ul class="changes">${data.changes.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>` : ''}
            <p class="hint">Words in [square brackets] are details only you know. Fill them in before using the prompt.</p>
            <div class="btn-row">
              <button type="button" class="btn primary" data-act="run">Run both prompts</button>
              <button type="button" class="btn" data-act="edit">Edit the improved prompt</button>
            </div>
          </div>
          <div id="compareOut"></div>`;

        out.querySelector('[data-act="copy"]').addEventListener('click', () => copy(improved));
        out.querySelector('[data-act="edit"]').addEventListener('click', () => {
          $('#coachPrompt').value = improved;
          $('#coachPrompt').focus();
        });
        out.querySelector('[data-act="run"]').addEventListener('click', (ev) => runBoth(ev.currentTarget, prompt, improved));
      } catch (err) {
        out.innerHTML = errorBox(err);
      }
    });
  }

  SM.pages.coach = {
    init() { $('#coachForm').addEventListener('submit', grade); }
  };

  SM.coachChecks = { scoresOf, STEPS };
})();
