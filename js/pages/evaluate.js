// Compare versions: runs the midterm prompt (v1) and the current prompt (v2)
// on the same input several times and measures the answers. This is how we
// produce the before/after table for the report (refinement, step 5).
(() => {
  const { $, esc, wordCount, busy, toast, download, wait, errorBox, Store, LLM, Settings } = SM;

  /* ---------- text measures ---------- */
  const STOP = new Set('about above after again against because before being below between could does doing during each other should their there these those through under until which while would where whose your yours with from that this they them then than into only also such very more most some what when will been have here just like make made many much over same were'.split(' '));
  const contentWords = (t) => new Set(String(t || '').toLowerCase().match(/[a-zçğıöşü]{5,}/g)?.filter((w) => !STOP.has(w)) || []);

  // Share of the answer's content words that also appear in the lecture.
  // A rough signal for "added things that are not in the slides".
  function grounding(output, material) {
    const out = contentWords(output);
    if (!out.size) return null;
    const src = contentWords(material);
    let hit = 0;
    out.forEach((w) => { if (src.has(w)) hit++; });
    return hit / out.size;
  }

  function jaccard(a, b) {
    if (!a.size && !b.size) return 1;
    let inter = 0;
    a.forEach((w) => { if (b.has(w)) inter++; });
    return inter / (a.size + b.size - inter);
  }

  // Mean pairwise similarity between runs of the same version: 1 = identical.
  function consistency(texts) {
    if (texts.length < 2) return null;
    const sets = texts.map(contentWords);
    let sum = 0;
    let n = 0;
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) { sum += jaccard(sets[i], sets[j]); n++; }
    return sum / n;
  }

  const stripRefs = (s) => s.replace(/\((pp?)\.\s*[\d,\s–-]+\)/g, '');
  const bulletsOf = (t) => String(t).split('\n').filter((l) => /^\s*[-*•]\s+/.test(l));
  const headingsOf = (t) => String(t).split('\n').filter((l) => /^##\s+/.test(l)).map((l) => l.replace(/^##\s+/, '').trim().toLowerCase());
  const pct = (x) => (x == null ? '–' : Math.round(x * 100) + '%');
  const num = (x, d = 1) => (x == null ? '–' : Number(x).toFixed(d).replace(/\.0+$/, ''));
  const yes = (b) => (b ? 1 : 0);

  function invalidRefs(text, pages) {
    if (!pages.size) return 0;
    return SM.lectures.refsIn(text).filter((p) => !pages.has(p)).length;
  }

  /* ---------- what each comparison measures ----------
     Every metric returns a number per run; the table shows the mean.
     better: 'higher' or 'lower' decides which column is marked green. */
  const common = [
    { key: 'ok', label: 'Successful runs', better: 'higher', fmt: pct, fn: (r) => yes(r.ok) },
    { key: 'repaired', label: 'Needed JSON repair', better: 'lower', fmt: pct, fn: (r) => yes(r.entry?.repaired), json: true },
    { key: 'ms', label: 'Response time (s)', better: 'lower', fmt: (x) => num(x / 1000), fn: (r) => r.entry?.ms }
  ];

  const TASKS = {
    'summarize:short': {
      prompt: 'summarize', inputs: (c) => ({ mode: 'short', text: c.doc.text }), material: true,
      metrics: [
        { key: 'words', label: 'Words (target 120–150)', fmt: num, fn: (r) => wordCount(stripRefs(r.text)) },
        { key: 'inRange', label: 'Length within 120–150 words', better: 'higher', fmt: pct, fn: (r) => { const w = wordCount(stripRefs(r.text)); return yes(w >= 120 && w <= 150); } },
        { key: 'onePara', label: 'Single paragraph, no lists', better: 'higher', fmt: pct, fn: (r) => yes(r.text.trim().split(/\n\s*\n/).length === 1 && !bulletsOf(r.text).length) },
        { key: 'bold3', label: 'Exactly 3 bold concepts', better: 'higher', fmt: pct, fn: (r) => yes((r.text.match(/\*\*[^*]+\*\*/g) || []).length === 3) },
        { key: 'refs', label: 'Page references', better: 'higher', fmt: num, fn: (r) => SM.lectures.refsIn(r.text).length },
        { key: 'badRefs', label: 'References to pages not in the lecture', better: 'lower', fmt: num, fn: (r, c) => invalidRefs(r.text, c.pages) },
        { key: 'ground', label: 'Words also found in the slides', better: 'higher', fmt: pct, fn: (r, c) => grounding(stripRefs(r.text), c.doc.text) }
      ]
    },
    'summarize:bullets': {
      prompt: 'summarize', inputs: (c) => ({ mode: 'bullets', text: c.doc.text }), material: true,
      metrics: [
        { key: 'bullets', label: 'Bullets (target 8–12)', fmt: num, fn: (r) => bulletsOf(r.text).length },
        { key: 'inRange', label: 'Bullet count within 8–12', better: 'higher', fmt: pct, fn: (r) => { const n = bulletsOf(r.text).length; return yes(n >= 8 && n <= 12); } },
        { key: 'long', label: 'Bullets over 25 words', better: 'lower', fmt: num, fn: (r) => bulletsOf(r.text).filter((b) => wordCount(stripRefs(b)) - 1 > 25).length },
        { key: 'cited', label: 'Bullets with a page reference', better: 'higher', fmt: pct, fn: (r) => { const b = bulletsOf(r.text); return b.length ? b.filter((x) => SM.lectures.refsIn(x).length).length / b.length : null; } },
        { key: 'badRefs', label: 'References to pages not in the lecture', better: 'lower', fmt: num, fn: (r, c) => invalidRefs(r.text, c.pages) },
        { key: 'ground', label: 'Words also found in the slides', better: 'higher', fmt: pct, fn: (r, c) => grounding(stripRefs(r.text), c.doc.text) }
      ]
    },
    'summarize:exam': {
      prompt: 'summarize', inputs: (c) => ({ mode: 'exam', text: c.doc.text }), material: true,
      metrics: [
        { key: 'sections', label: 'Required sections present (of 4)', better: 'higher', fmt: num, fn: (r) => {
          const h = headingsOf(r.text);
          return ['must-know definitions', 'lists and frameworks', 'easy-to-confuse', 'likely exam questions'].filter((s) => h.some((x) => x.includes(s))).length;
        } },
        { key: 'extra', label: 'Extra sections', better: 'lower', fmt: num, fn: (r) => Math.max(0, headingsOf(r.text).length - 4) },
        { key: 'words', label: 'Words', fmt: num, fn: (r) => wordCount(r.text) },
        { key: 'badRefs', label: 'References to pages not in the lecture', better: 'lower', fmt: num, fn: (r, c) => invalidRefs(r.text, c.pages) },
        { key: 'ground', label: 'Words also found in the slides', better: 'higher', fmt: pct, fn: (r, c) => grounding(stripRefs(r.text), c.doc.text) }
      ]
    },
    'quiz:medium': {
      prompt: 'quiz', inputs: (c) => ({ difficulty: 'medium', count: 8, text: c.doc.text }), material: true, json: true,
      metrics: [
        { key: 'usable', label: 'Usable questions (of 8 asked)', better: 'higher', fmt: num, fn: (r, c) => SM.quizChecks.validate(r.data, c.pages).questions.length },
        { key: 'broken', label: 'Removed: broken options', better: 'lower', fmt: num, fn: (r, c) => SM.quizChecks.validate(r.data, c.pages).broken },
        { key: 'badPage', label: 'Removed: page not in lecture', better: 'lower', fmt: num, fn: (r, c) => SM.quizChecks.validate(r.data, c.pages).badPage },
        { key: 'withPage', label: 'Questions that name a page', better: 'higher', fmt: pct, fn: (r) => { const q = r.data?.questions || []; return q.length ? q.filter((x) => Number(x.page) > 0).length / q.length : null; } },
        { key: 'position', label: 'Share of answers in the most common position (25% = even)', better: 'lower', fmt: pct, fn: (r, c) => {
          const p = SM.quizChecks.validate(r.data, c.pages).positions;
          if (!p.length) return null;
          const counts = [0, 0, 0, 0];
          p.forEach((i) => { counts[i] = (counts[i] || 0) + 1; });
          return Math.max(...counts) / p.length;
        } },
        { key: 'ground', label: 'Words also found in the slides', better: 'higher', fmt: pct, fn: (r, c) => grounding((r.data?.questions || []).map((q) => q.question + ' ' + (q.options || []).join(' ')).join(' '), c.doc.text) }
      ]
    },
    flashcards: {
      prompt: 'flashcards', inputs: (c) => ({ count: 12, text: c.doc.text }), material: true, json: true,
      metrics: [
        { key: 'cards', label: 'Usable cards (of 12 asked)', better: 'higher', fmt: num, fn: (r) => SM.cardChecks.validate(r.data).cards.length },
        { key: 'dupes', label: 'Duplicate cards', better: 'lower', fmt: num, fn: (r) => SM.cardChecks.validate(r.data).duplicates },
        { key: 'longFront', label: 'Fronts over 12 words', better: 'lower', fmt: num, fn: (r) => SM.cardChecks.validate(r.data).longFront },
        { key: 'longBack', label: 'Backs over 35 words', better: 'lower', fmt: num, fn: (r) => SM.cardChecks.validate(r.data).longBack },
        { key: 'spread', label: 'Lecture pages covered by the cards', better: 'higher', fmt: num, fn: (r) => new Set((r.data?.cards || []).map((c) => Number(c.page)).filter(Boolean)).size },
        { key: 'ground', label: 'Words also found in the slides', better: 'higher', fmt: pct, fn: (r, c) => grounding((r.data?.cards || []).map((x) => x.front + ' ' + x.back).join(' '), c.doc.text) }
      ]
    },
    'explain:child': {
      prompt: 'explain', inputs: (c) => ({ level: 'child', concept: c.concept, context: c.doc.text }), material: true,
      metrics: [
        { key: 'words', label: 'Words (target 120–180 for a 10-year-old)', fmt: num, fn: (r) => wordCount(r.text) },
        { key: 'inBudget', label: 'Length within 120–180 words', better: 'higher', fmt: pct, fn: (r) => { const w = wordCount(r.text); return yes(w >= 120 && w <= 180); } },
        { key: 'answersApart', label: 'Answers kept apart from the questions', better: 'higher', fmt: pct, fn: (r) => yes(headingsOf(r.text).some((h) => h.startsWith('answers'))) },
        { key: 'longWords', label: 'Words with 12+ letters (jargon)', better: 'lower', fmt: num, fn: (r) => (r.text.match(/[A-Za-z]{12,}/g) || []).length }
      ]
    },
    coach: {
      prompt: 'coach', inputs: (c) => ({ prompt: c.studentPrompt }), json: true,
      metrics: [
        { key: 'total', label: 'Total score (0–10)', fmt: num, fn: (r) => SM.coachChecks.scoresOf(r.data).total },
        { key: 'evidence', label: 'Steps with a quoted reason', better: 'higher', fmt: num, fn: (r) => Object.values(r.data?.evidence || {}).filter((x) => x && x !== 'none').length },
        { key: 'placeholders', label: 'Placeholders in the improved prompt', fmt: num, fn: (r) => (String(r.data?.improved_prompt || '').match(/\[[^\]]+\]/g) || []).length }
      ],
      // For grading, consistency means getting the same score every time.
      spread: (runs) => {
        const t = runs.filter((r) => r.ok).map((r) => SM.coachChecks.scoresOf(r.data).total);
        if (t.length < 2) return null;
        const m = t.reduce((a, b) => a + b, 0) / t.length;
        return Math.sqrt(t.reduce((s, x) => s + (x - m) ** 2, 0) / t.length);
      }
    }
  };

  const mean = (xs) => { const v = xs.filter((x) => x != null && !Number.isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };

  function measure(task, runs, ctx) {
    const def = TASKS[task];
    const rows = [];
    for (const m of [...def.metrics, ...common.filter((c) => !c.json || def.json)]) {
      rows.push({ key: m.key, label: m.label, better: m.better, fmt: m.fmt,
        v: { 1: mean(runs[1].filter((r) => r.ok || m.key === 'ok').map((r) => m.fn(r, ctx))), 2: mean(runs[2].filter((r) => r.ok || m.key === 'ok').map((r) => m.fn(r, ctx))) } });
    }
    if (def.spread) {
      rows.push({ key: 'sd', label: 'Score spread between runs (SD, 0 = always the same)', better: 'lower', fmt: (x) => num(x, 2), v: { 1: def.spread(runs[1]), 2: def.spread(runs[2]) } });
    } else {
      const text = (r) => r.text || JSON.stringify(r.data || '');
      rows.push({ key: 'consistency', label: 'Similarity between runs', better: 'higher', fmt: pct, v: { 1: consistency(runs[1].filter((r) => r.ok).map(text)), 2: consistency(runs[2].filter((r) => r.ok).map(text)) } });
    }
    return rows;
  }

  /* ---------- running ---------- */
  let current = null; // the comparison on screen

  function makeContext() {
    const doc = SM.lectures.current();
    return {
      doc,
      pages: SM.lectures.pagesOf(doc.text),
      concept: $('#evalConcept').value.trim() || 'few-shot prompting',
      studentPrompt: $('#evalPrompt').value.trim() || 'Tell me about stress management.'
    };
  }

  const taskLabel = (task) => $(`#evalTask option[value="${task}"]`).textContent;

  // Runs one task n times per version and returns the comparison.
  // v1 and v2 take turns, so a slow minute on the API hits both versions equally.
  // gap: pause between calls, to stay inside the free-tier limits.
  async function compare(task, n, ctx, { gap, status }) {
    const def = TASKS[task];
    const base = { course: ctx.doc.course, lang: Settings.lang(), profile: Settings.profile() };
    const runs = { 1: [], 2: [] };
    for (let i = 0; i < n; i++) {
      for (const v of [1, 2]) {
        status(i, v);
        try {
          const { data, entry } = await LLM.run(def.prompt, { ...base, ...def.inputs(ctx) }, { version: v, source: 'lab' });
          runs[v].push({ ok: true, data: def.json ? data : null, text: def.json ? '' : String(data), entry });
        } catch (err) {
          if (err.code === 'QUOTA_DAY') throw err; // stop: the rest would fail too
          runs[v].push({ ok: false, error: err.message, entry: SM.Log.find(err.entryId) });
        }
        if (!Settings.isDemo()) await wait(gap);
      }
    }
    return {
      id: SM.uid(),
      time: new Date().toISOString(),
      task,
      taskLabel: taskLabel(task),
      lecture: def.material ? ctx.doc.name : ctx.studentPrompt,
      model: Settings.isDemo() ? 'Demo mode' : Settings.get().model,
      runsPerVersion: n,
      rows: measure(task, runs, ctx),
      runs,
      ratings: { 1: runs[1].map(() => ''), 2: runs[2].map(() => '') }
    };
  }

  async function runComparison(e) {
    e.preventDefault();
    const task = $('#evalTask').value;
    const n = Number($('#evalRuns').value);
    const out = $('#evalOut');
    await busy($('#evalForm button[type=submit]'), 'Running…', async () => {
      try {
        current = await compare(task, n, makeContext(), {
        gap: 4000,
          status: (i, v) => { out.innerHTML = `<p class="alert info">Run ${i * 2 + v} of ${n * 2}: prompt v${v}… Runs are spaced out to stay inside the free-tier rate limit.</p>`; }
        });
      } catch (err) {
        current = null;
        out.innerHTML = errorBox(err);
      }
    });
    if (current) renderCurrent();
  }

  // The whole test for one lecture: every tool, both versions, saved one by one.
  const ALL_TASKS = ['summarize:short', 'summarize:bullets', 'summarize:exam', 'quiz:medium', 'flashcards', 'explain:child'];

  // A tool counts as done for a lecture when a saved comparison has every run successful.
  const okRow = (h) => h.metrics.find((m) => m.label === 'Successful runs');
  const isComplete = (h) => okRow(h)?.v1 === 1 && okRow(h)?.v2 === 1;

  async function runAll(btn) {
    const n = Number($('#evalRuns').value);
    const ctx = makeContext();
    const out = $('#evalOut');
    const results = [];
    const started = Date.now();
    const saved = history().filter((h) => h.lecture === ctx.doc.name);
    const skipped = ALL_TASKS.filter((t) => saved.some((h) => h.taskKey === t && isComplete(h)));
    const todo = ALL_TASKS.filter((t) => !skipped.includes(t));
    let stopped = null;

    if (!todo.length) {
      out.innerHTML = `<p class="alert info">All six tools are already tested on "${esc(ctx.doc.name)}". Download the CSV below, or press Clear to start over.</p>`;
      return;
    }

    await busy(btn, 'Running all…', async () => {
      for (const [k, task] of todo.entries()) {
        let c;
        try {
          c = await compare(task, n, ctx, {
            gap: 7000,
            status: (i, v) => {
              // Estimate the time left from the calls finished so far.
              const total = todo.length * n * 2;
              const done = k * n * 2 + i * 2 + v - 1;
              const spent = (Date.now() - started) / 60000;
              const left = done ? Math.ceil((spent / done) * (total - done)) : null;
              out.innerHTML = `<p class="alert info"><b>Testing "${esc(ctx.doc.name)}".</b> Tool ${k + 1} of ${todo.length} (${esc(taskLabel(task))}), run ${i * 2 + v} of ${n * 2}. ${Math.round(spent)} min so far${left != null ? `, about ${left} min left` : ''}.
                ${skipped.length ? `Skipping ${skipped.length} tool(s) already tested. ` : ''}Keep this tab open until it says Done.</p>`;
            }
          });
        } catch (err) {
          stopped = err;
          break;
        }
        const anyOk = c.runs[1].some((r) => r.ok) || c.runs[2].some((r) => r.ok);
        if (anyOk) {
          // Replace earlier, incomplete comparisons of this tool on this lecture.
          Store.set('evalHistory', history().filter((h) => !(h.lecture === c.lecture && h.taskKey === task && !isComplete(h))));
          saveComparison(c);
        }
        results.push(c);
      }
    });
    renderHistory();
    if (results.length) current = results[results.length - 1];
    const failed = results.reduce((s, c) => s + c.runs[1].filter((r) => !r.ok).length + c.runs[2].filter((r) => !r.ok).length, 0);
    const left = todo.length - results.length + results.filter((c) => !isCompleteRun(c)).length;
    out.innerHTML = `
      ${stopped ? `<div class="alert warn"><b>Stopped.</b> ${esc(stopped.message)} Press the button again later: tools that are already done are skipped.</div>` : ''}
      <div class="alert ${failed || left ? 'warn' : 'info'}"><b>${results.length} tool(s) tested on "${esc(ctx.doc.name)}"${skipped.length ? `, ${skipped.length} skipped because they were already done` : ''}.</b>
        ${failed ? `${failed} call(s) failed; those runs are left out of the averages. ` : ''}
        ${left ? `${left} tool(s) still need a complete run: press the button again later.` : 'All six tools are done: download the CSV below.'}</div>
      ${results.length ? `<div class="table-wrap"><table class="metric-table">
        <thead><tr><th>Tool</th><th>Measure</th><th class="num">v1</th><th class="num">v2</th></tr></thead>
        <tbody>${results.map((c) => c.rows.map((r, i) => `<tr><td>${i ? '' : esc(c.taskLabel)}</td><td>${esc(r.label)}</td>${cell(r, 1)}${cell(r, 2)}</tr>`).join('')).join('')}</tbody>
      </table></div>` : ''}`;
  }

  const isCompleteRun = (c) => c.runs[1].every((r) => r.ok) && c.runs[2].every((r) => r.ok);

  function cell(row, v) {
    const a = row.v[1];
    const b = row.v[2];
    let cls = '';
    if (row.better && a != null && b != null && a !== b) {
      const v2Better = row.better === 'higher' ? b > a : b < a;
      cls = (v === 2) === v2Better ? 'better' : 'worse';
    }
    return `<td class="num ${cls}">${row.fmt(row.v[v])}</td>`;
  }

  function renderCurrent() {
    const c = current;
    const ratingRow = (v) => mean(c.ratings[v].map((x) => (x === '' ? null : Number(x))));
    const outputOf = (r) => (r.ok ? (r.text || JSON.stringify(r.data, null, 2)) : 'Error: ' + r.error);

    $('#evalOut').innerHTML = `
      ${c.model === 'Demo mode' ? '<p class="alert warn">Demo mode: the answers are ready-made, so these numbers say nothing about the prompts. Add an API key to measure for real.</p>' : ''}
      <div class="box">
        <div class="box-head"><h2>${esc(c.taskLabel)}: v1 vs v2</h2><span class="log-meta">${esc(c.lecture)} · ${esc(c.model)} · ${c.runsPerVersion} run(s) each</span></div>
        <div class="table-wrap"><table class="metric-table">
          <thead><tr><th>Measure</th><th class="num">v1 (midterm)</th><th class="num">v2 (now)</th></tr></thead>
          <tbody>
            ${c.rows.map((r) => `<tr><td>${esc(r.label)}</td>${cell(r, 1)}${cell(r, 2)}</tr>`).join('')}
            <tr><td>Your accuracy rating (1–5, below)<small>Read each answer next to the slides and rate it.</small></td><td class="num">${num(ratingRow(1))}</td><td class="num">${num(ratingRow(2))}</td></tr>
          </tbody>
        </table></div>
        <p class="hint">Green marks the better version for measures where more or less is clearly better. "Words also found in the slides" only makes sense with English answers.</p>
        <div class="btn-row"><button type="button" class="btn primary" id="evalSave">Save this comparison</button></div>
      </div>
      <h3>The answers</h3>
      <div class="run-list">
        ${[1, 2].map((v) => `<div>${c.runs[v].map((r, i) => `
          <details>
            <summary>v${v} · run ${i + 1}${r.ok ? '' : ' · failed'}</summary>
            <pre>${esc(outputOf(r).slice(0, 6000))}</pre>
            <label class="rate">Accuracy against the slides
              <select data-rate="${v}-${i}">
                <option value="">not rated</option>
                ${[5, 4, 3, 2, 1].map((s) => `<option value="${s}" ${String(c.ratings[v][i]) === String(s) ? 'selected' : ''}>${s}${s === 5 ? ' – all correct' : s === 1 ? ' – mostly wrong' : ''}</option>`).join('')}
              </select>
            </label>
          </details>`).join('')}</div>`).join('')}
      </div>`;
  }

  /* ---------- saved comparisons ---------- */
  const history = () => Store.get('evalHistory', []);

  function saveComparison(c) {
    const ratings = (v) => mean(c.ratings[v].map((x) => (x === '' ? null : Number(x))));
    const record = {
      id: c.id, time: c.time, taskKey: c.task, task: c.taskLabel, lecture: c.lecture, model: c.model, runs: c.runsPerVersion,
      metrics: c.rows.map((r) => ({ label: r.label, v1: r.v[1], v2: r.v[2], shown1: r.fmt(r.v[1]), shown2: r.fmt(r.v[2]) }))
    };
    if (ratings(1) != null || ratings(2) != null) {
      record.metrics.push({ label: 'Accuracy rating (1–5)', v1: ratings(1), v2: ratings(2), shown1: num(ratings(1)), shown2: num(ratings(2)) });
    }
    const list = history().filter((h) => h.id !== record.id);
    Store.set('evalHistory', [record, ...list].slice(0, 80));
    renderHistory();
  }

  function saveCurrent() {
    if (!current) return;
    saveComparison(current);
    toast('Comparison saved');
  }

  function renderHistory() {
    const list = history();
    $('#evalHistory').innerHTML = list.length ? `
      <div class="table-wrap"><table class="metric-table">
        <thead><tr><th>When</th><th>Tool</th><th>Input</th><th>Model</th><th class="num">Runs</th><th>Main results (v1 → v2)</th></tr></thead>
        <tbody>${list.map((h) => `<tr>
          <td>${new Date(h.time).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</td>
          <td>${esc(h.task)}</td><td>${esc(h.lecture)}</td><td>${esc(h.model)}</td><td class="num">${h.runs}</td>
          <td>${h.metrics.slice(0, 3).map((m) => `${esc(m.label)}: <b>${esc(m.shown1)} → ${esc(m.shown2)}</b>`).join('<br>')}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="muted">Nothing saved yet. Run a comparison and press "Save this comparison".</p>';
  }

  function toCsv() {
    const q = (s) => `"${String(s ?? '').replace(/"/g, '""')}"`;
    const lines = [['date', 'tool', 'tool_key', 'input', 'model', 'runs_per_version', 'measure', 'v1', 'v2'].join(',')];
    history().forEach((h) => h.metrics.forEach((m) => {
      lines.push([h.time, h.task, h.taskKey || '', h.lecture, h.model, h.runs, m.label, m.v1 ?? '', m.v2 ?? ''].map(q).join(','));
    }));
    return lines.join('\n');
  }

  function toggleInputs() {
    const t = $('#evalTask').value;
    $('#evalPromptField').hidden = t !== 'coach';
  }

  SM.pages.evaluate = {
    init() {
      $('#evalForm').addEventListener('submit', runComparison);
      $('#evalAll').addEventListener('click', (e) => runAll(e.currentTarget));
      $('#evalTask').addEventListener('change', toggleInputs);
      $('#evalOut').addEventListener('change', (e) => {
        const key = e.target.dataset.rate;
        if (!key || !current) return;
        const [v, i] = key.split('-').map(Number);
        current.ratings[v][i] = e.target.value;
        renderCurrent();
      });
      $('#evalOut').addEventListener('click', (e) => { if (e.target.id === 'evalSave') saveCurrent(); });
      $('#evalCsv').addEventListener('click', () => download(`studymate-comparisons-${SM.today()}.csv`, toCsv(), 'text/csv'));
      $('#evalJson').addEventListener('click', () => download(`studymate-comparisons-${SM.today()}.json`, JSON.stringify(history(), null, 2), 'application/json'));
      SM.confirmClick($('#evalClear'), 'Click again to clear', () => { Store.remove('evalHistory'); renderHistory(); });
      toggleInputs();
      renderHistory();
    }
  };

  // Handy in the browser console when checking a metric by hand.
  SM.evalTools = { grounding, consistency, jaccard, contentWords, TASKS };
})();
