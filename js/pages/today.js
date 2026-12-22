// Today: what to study today, the next exams, and a short getting-started list.
(() => {
  const { $, esc, today, daysBetween, fmtDate, wordCount, Settings, Log } = SM;

  function checklist() {
    const steps = [
      { done: SM.lectures.list().some((d) => !d.sample), href: '#lectures', title: 'Add a lecture', text: 'Upload the slides of a course you are studying.' },
      { done: !Settings.isDemo(), href: '#settings', title: 'Connect Gemini', text: 'Paste a free API key, or keep trying the demo.' },
      { done: !!Settings.profile(), href: '#settings', title: 'Say who you are', text: 'One line about you makes the answers fit.' },
      { done: SM.planner.hasOwnExams(), href: '#planner', title: 'Plan your exams', text: 'Enter dates and get a daily plan.' }
    ];
    const box = $('#checklist');
    box.hidden = steps.every((s) => s.done);
    box.innerHTML = steps.map((s) => `
      <li class="${s.done ? 'done' : ''}"><a href="${s.href}"><span class="tick" aria-hidden="true">${s.done ? '✓' : ''}</span>
        <span><b>${s.title}</b><small>${s.text}</small></span><span class="sr-only">${s.done ? '(done)' : ''}</span></a></li>`).join('');
  }

  function render() {
    const t = today();
    $('#todayDate').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    checklist();

    const plan = SM.planner.getPlan();
    const day = plan?.days.find((d) => d.date === t);
    $('#todayTasks').innerHTML = day?.tasks.length
      ? `<p class="muted">${day.tasks.filter((x) => x.done).length} of ${day.tasks.length} done · ${day.tasks.reduce((s, x) => s + x.minutes, 0)} minutes${plan.example ? ' · example plan' : ''}</p>
         <ul class="tasks">${day.tasks.map(SM.planner.taskRow).join('')}</ul>`
      : `<p class="muted">${plan ? 'Nothing planned for today. A good day to go through your flashcards.' : 'No plan yet.'}</p>`;

    const exams = SM.planner.exams().slice(0, 3);
    $('#todayExams').innerHTML = exams.length
      ? `<ul class="exam-countdown">${exams.map((x) => {
          const n = daysBetween(t, x.date);
          return `<li><span class="days">${n}<small>${n === 1 ? 'day' : 'days'}</small></span>
            <span><b>${esc(x.course)}</b><br><span class="muted">${fmtDate(x.date, { weekday: 'long', day: 'numeric', month: 'long' })}</span></span></li>`;
        }).join('')}</ul>`
      : '<p class="muted">No exams yet. Add them in the planner.</p>';

    const d = SM.lectures.current();
    const used = Log.all().filter((e) => e.ok && e.source !== 'lab').length;
    $('#todayLecture').innerHTML = `
      <p><b>${esc(d.name)}</b><br><span class="muted">${d.course ? esc(d.course) + ' · ' : ''}${d.pages ? d.pages + ' pages · ' : ''}${wordCount(d.text).toLocaleString('en')} words</span></p>
      <div class="quick"><a class="btn small" href="#summary">Summary</a><a class="btn small" href="#quiz">Quiz</a><a class="btn small" href="#cards">Flashcards</a></div>
      ${used ? `<p class="hint">${used} answer(s) so far. Every prompt is in the <a href="#lab/log">Prompt Log</a>.</p>` : ''}`;
  }

  SM.pages.today = {
    init() {
      $('#todayTasks').addEventListener('change', (e) => {
        if (e.target.dataset.task) SM.planner.toggleTask(e.target.dataset.task, e.target.checked);
      });
      SM.planner.onChange(() => { if (!$('[data-view="today"]').hidden) render(); });
      SM.lectures.onChange(() => { if (!$('[data-view="today"]').hidden) render(); });
    },
    show: render
  };
})();
