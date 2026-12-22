// Quiz: multiple-choice questions from the current lecture.
(() => {
  const { $, esc, busy, loading, errorBox, runInfo, LLM, Settings } = SM;

  // Keeps only questions the app can grade. Returns what it removed, so the
  // Prompt Log and the "Compare versions" page can report it.
  function validate(data, pages) {
    const all = Array.isArray(data?.questions) ? data.questions : [];
    let broken = 0;
    let badPage = 0;
    const kept = [];
    for (const q of all) {
      const opts = Array.isArray(q?.options) ? q.options.map((o) => String(o).trim()).filter(Boolean) : [];
      const a = Number(q?.answer);
      if (!q?.question || opts.length < 2 || new Set(opts).size !== opts.length || !Number.isInteger(a) || a < 0 || a >= opts.length) {
        broken++;
        continue;
      }
      const page = Number(q.page) || 0;
      if (page && pages.size && !pages.has(page)) {
        badPage++;
        continue;
      }
      kept.push({ question: String(q.question), options: opts, answer: a, explanation: String(q.explanation || ''), page });
    }
    return { questions: kept, total: all.length, broken, badPage, positions: kept.map((q) => q.answer) };
  }

  // Models like to put the right answer in the same place, so the app
  // shuffles the options before showing them.
  function shuffleOptions(q) {
    const order = q.options.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
  }

  let state = null; // { questions, entry, doc, picked: [] }

  function render() {
    const out = $('#quizOut');
    const { questions, entry, doc, picked } = state;
    const answered = picked.filter((p) => p != null).length;
    const right = picked.filter((p, i) => p === questions[i].answer).length;

    out.innerHTML = `
      ${SM.resultNotes(entry, doc)}
      <div class="quiz-top">
        <div><span class="score">${right} / ${questions.length}</span> <span class="muted">correct · ${answered} answered</span></div>
        <div class="dots-row" aria-hidden="true">${questions.map((q, i) =>
          `<i class="${picked[i] == null ? (i === picked.indexOf(null) ? 'cur' : '') : picked[i] === q.answer ? 'ok' : 'no'}"></i>`).join('')}</div>
      </div>
      <ol class="questions">${questions.map((q, i) => {
        const done = picked[i] != null;
        return `<li class="q" data-i="${i}">
          <p class="q-text">${esc(q.question)}</p>
          <div class="opts">${q.options.map((o, j) => {
            const cls = done ? (j === q.answer ? 'right' : j === picked[i] ? 'wrong' : '') : '';
            return `<button type="button" class="opt ${cls}" data-j="${j}" ${done ? 'disabled' : ''}><kbd>${j + 1}</kbd><span>${esc(o)}</span></button>`;
          }).join('')}</div>
          ${done ? `<p class="why">${esc(q.explanation)}${q.page ? ` <span class="page-ref">(p. ${q.page})</span>` : ''}</p>` : ''}
        </li>`;
      }).join('')}</ol>
      ${answered === questions.length ? endBox(right) : ''}
      ${runInfo(entry)}`;
  }

  function endBox(right) {
    const n = state.questions.length;
    const pct = Math.round((right / n) * 100);
    const msg = pct >= 80 ? 'You know this lecture well.' : pct >= 50 ? 'Good. Read the explanations of the ones you missed.' : 'Worth another look. Read a summary first, then try again.';
    const missed = n - right;
    return `<div class="quiz-end">
      <p>${right} of ${n} correct (${pct}%). ${msg}</p>
      <div class="btn-row">
        ${missed ? `<button type="button" class="btn primary" data-act="missed">Retry the ${missed} I missed</button>` : ''}
        <button type="button" class="btn" data-act="again">Start this quiz again</button>
        <a class="btn" href="#summary">Read a summary</a>
      </div>
    </div>`;
  }

  function answer(i, j) {
    if (!state || state.picked[i] != null) return;
    state.picked[i] = j;
    render();
    const next = state.picked.indexOf(null);
    if (next !== -1) $(`.q[data-i="${next}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  async function makeQuiz(e) {
    e.preventDefault();
    const out = $('#quizOut');
    const doc = SM.lectures.current();
    out.innerHTML = loading('Writing questions from your slides…');
    await busy($('#quizForm button[type=submit]'), 'Writing…', async () => {
      try {
        const { data, entry } = await LLM.run('quiz', {
          text: doc.text,
          count: Number($('#quizCount').value),
          difficulty: $('input[name=quizLevel]:checked').value,
          course: doc.course,
          lang: Settings.lang(),
          profile: Settings.profile()
        });
        const v = validate(data, SM.lectures.pagesOf(doc.text));
        const notes = [];
        if (v.broken) notes.push(`Removed ${v.broken} question(s) with missing, repeated or out-of-range options.`);
        if (v.badPage) notes.push(`Removed ${v.badPage} question(s) that cited a page not in the lecture.`);
        LLM.note(entry, notes);
        if (!v.questions.length) throw new Error('The model did not return any usable questions. Try again.');
        state = { questions: v.questions.map(shuffleOptions), entry, doc, picked: v.questions.map(() => null) };
        render();
      } catch (err) {
        state = null;
        out.innerHTML = errorBox(err);
      }
    });
  }

  SM.pages.quiz = {
    init() {
      $('#quizForm').addEventListener('submit', makeQuiz);

      $('#quizOut').addEventListener('click', (e) => {
        const opt = e.target.closest('.opt');
        if (opt) { answer(Number(opt.closest('.q').dataset.i), Number(opt.dataset.j)); return; }
        const act = e.target.closest('[data-act]')?.dataset.act;
        if (act === 'again' || act === 'missed') {
          const qs = act === 'missed' ? state.questions.filter((q, i) => state.picked[i] !== q.answer) : state.questions;
          state = { ...state, questions: qs.map(shuffleOptions), picked: qs.map(() => null) };
          render();
          $('#quizOut').scrollIntoView({ behavior: 'smooth' });
        }
      });

      // Keys 1–4 answer the first unanswered question.
      document.addEventListener('keydown', (e) => {
        if ($('[data-view="quiz"]').hidden || !state || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
        const j = Number(e.key) - 1;
        const i = state.picked.indexOf(null);
        if (i !== -1 && j >= 0 && j < state.questions[i].options.length) answer(i, j);
      });

      SM.lectures.onChange(() => {
        state = null;
        $('#quizOut').innerHTML = '<p class="placeholder">Your questions will appear here.</p>';
      });
    }
  };

  SM.quizChecks = { validate };
})();
