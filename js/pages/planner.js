// Study planner: exams in, a day-by-day plan out.
(() => {
  const { $, $$, esc, uid, today, addDays, parseISO, fmtDate, WEEKDAYS, toast, busy, loading, errorBox, download, Store, LLM, Settings } = SM;

  const exampleExams = () => [
    { id: uid(), course: 'SE421 Prompt Engineering', date: addDays(today(), 9), topics: 'five-step framework, zero-shot and few-shot, chain of thought', difficulty: 'medium', example: true },
    { id: uid(), course: 'Data Structures', date: addDays(today(), 15), topics: 'trees, heaps, hashing, graphs', difficulty: 'hard', example: true }
  ];

  let exams = Store.get('exams', null) || exampleExams();
  let plan = Store.get('plan', null);
  let restDays = Store.get('restDays', [0]);
  const listeners = [];

  const saveExams = () => Store.set('exams', exams);
  const savePlan = () => { Store.set('plan', plan); listeners.forEach((fn) => fn()); };

  const COLORS = ['var(--t-plum)', 'var(--t-orange)', 'var(--t-teal)', 'var(--t-blue)', 'var(--t-green)', 'var(--t-red)'];
  function courseColor(name) {
    const names = [...new Set([...exams.map((e) => e.course), ...(plan ? plan.days.flatMap((d) => d.tasks.map((t) => t.course)) : [])])];
    return COLORS[Math.max(0, names.indexOf(name)) % COLORS.length];
  }

  function validExams() {
    const t = today();
    return exams
      .filter((e) => e.course.trim() && e.date && e.date > t)
      .map((e) => ({ course: e.course.trim(), date: e.date, topics: e.topics || '', difficulty: e.difficulty || 'medium' }));
  }

  function studyDates(start, end) {
    const out = [];
    for (let d = start; d <= end; d = addDays(d, 1)) {
      const wd = parseISO(d).getDay();
      if (!restDays.includes(wd)) out.push({ date: d, weekday: WEEKDAYS[wd] });
    }
    return out;
  }

  // Plans cover at most four weeks and stop the day before the last exam.
  function planWindow(ex) {
    const start = today();
    const lastExam = ex.map((e) => e.date).sort().pop();
    const end = [addDays(lastExam, -1), addDays(start, 27)].sort()[0];
    return studyDates(start, end);
  }

  const minutes = () => Number($('#planMinutes').value);
  const inputsKey = () => JSON.stringify([validExams(), $('#planMinutes').value, [...restDays].sort()]);

  /* The app's own check of the model's plan: only allowed dates, days merged,
     the daily budget enforced. Everything it changes goes to the Prompt Log. */
  function normalize(data, allowed, budget, extra = {}) {
    const ok = new Set(allowed.map((d) => d.date));
    const byDate = new Map();
    let badDates = 0;
    let trimmed = 0;
    for (const d of Array.isArray(data?.days) ? data.days : []) {
      if (!d || !Array.isArray(d.tasks)) continue;
      if (!ok.has(d.date)) { badDates++; continue; }
      const tasks = d.tasks.filter((t) => t?.title).map((t) => ({
        id: uid(),
        course: String(t.course || ''),
        title: String(t.title),
        minutes: Math.max(10, Math.min(240, Math.round(Number(t.minutes) || 45))),
        type: ['learn', 'practice', 'review'].includes(t.type) ? t.type : 'learn',
        done: false
      }));
      byDate.set(d.date, [...(byDate.get(d.date) || []), ...tasks]);
    }
    let underfilled = 0;
    const days = [...byDate.entries()].map(([date, tasks]) => {
      let used = 0;
      const kept = [];
      for (const t of tasks) {
        if (used + t.minutes <= budget) { kept.push(t); used += t.minutes; }
        else if (budget - used >= 20) { kept.push({ ...t, minutes: budget - used }); used = budget; trimmed++; }
        else trimmed++;
      }
      if (used < budget - 30) underfilled++;
      return { date, tasks: kept };
    }).sort((a, b) => a.date.localeCompare(b.date));
    if (!days.length) throw new Error('The plan came back without any usable dates. Try again.');

    const notes = [];
    if (badDates) notes.push(`Dropped ${badDates} day(s) that were not in the allowed date list.`);
    if (trimmed) notes.push(`Shortened or removed ${trimmed} task(s) that went over the daily budget of ${budget} minutes.`);
    if (underfilled) notes.push(`${underfilled} day(s) use less than the budget minus 30 minutes.`);
    return {
      created: new Date().toISOString(),
      reasoning: data.reasoning || '',
      tips: Array.isArray(data.tips) ? data.tips.slice(0, 5) : [],
      days,
      notes,
      ...extra
    };
  }

  async function buildPlan({ missed = [], keepPast = [] } = {}) {
    const ex = validExams();
    if (!ex.length) throw new Error('Add at least one exam with a course name and a date after today.');
    const allowed = planWindow(ex);
    if (!allowed.length) throw new Error('There are no study days before your exam. Remove a day off or check the dates.');
    const { data, entry } = await LLM.run('planner', {
      exams: ex,
      minutesPerDay: minutes(),
      dates: allowed,
      missed: missed.map((t) => ({ course: t.course, title: t.title, minutes: t.minutes, type: t.type })),
      notes: $('#planNotes').value.trim(),
      lang: Settings.lang(),
      profile: Settings.profile()
    });
    const p = normalize(data, allowed, minutes(), { entryId: entry.id, examsSnapshot: ex, inputsKey: inputsKey(), version: entry.version });
    LLM.note(entry, p.notes);
    p.days = [...keepPast, ...p.days];
    return p;
  }

  /* ---------- form ---------- */
  function renderExams() {
    $('#examList').innerHTML = exams.map((ex) => `
      <div class="exam-card" data-id="${ex.id}" style="--c:${courseColor(ex.course)}">
        <label class="field full"><span>Course</span><input data-k="course" value="${esc(ex.course)}" placeholder="Course name"></label>
        <label class="field"><span>Exam date</span><input type="date" data-k="date" value="${esc(ex.date)}"></label>
        <label class="field"><span>Difficulty</span>
          <select data-k="difficulty">${['easy', 'medium', 'hard'].map((d) => `<option value="${d}" ${ex.difficulty === d ? 'selected' : ''}>${d}</option>`).join('')}</select>
        </label>
        <label class="field full"><span>Topics, separated by commas</span><input data-k="topics" value="${esc(ex.topics)}" placeholder="trees, graphs"></label>
        <div class="row-end">${ex.example ? '<span class="muted">Example – change it to your exam</span>' : '<span></span>'}<button type="button" class="link" data-remove-exam>Remove</button></div>
      </div>`).join('') || '<p class="muted">No exams yet.</p>';
  }

  function renderRestDays() {
    $('#restDays').innerHTML = [1, 2, 3, 4, 5, 6, 0].map((d) =>
      `<label><input type="checkbox" value="${d}" ${restDays.includes(d) ? 'checked' : ''}><span>${WEEKDAYS[d].slice(0, 3)}</span></label>`).join('');
  }

  function checkStale() {
    $('#planStale').hidden = !plan || plan.example || !plan.inputsKey || plan.inputsKey === inputsKey();
  }

  /* ---------- agenda ---------- */
  function renderProgress() {
    const all = plan ? plan.days.flatMap((d) => d.tasks) : [];
    const total = all.reduce((s, t) => s + t.minutes, 0);
    const done = all.filter((t) => t.done).reduce((s, t) => s + t.minutes, 0);
    const pct = total ? Math.round((done / total) * 100) : 0;
    $('#progressFill').style.width = pct + '%';
    $('#progressText').textContent = total ? `${pct}% done · ${(done / 60).toFixed(1)} of ${(total / 60).toFixed(1)} h` : 'No plan yet';
  }

  const taskRow = (x) => `
    <li class="task ${x.done ? 'done' : ''}">
      <input type="checkbox" id="t-${x.id}" data-task="${x.id}" ${x.done ? 'checked' : ''}>
      <label class="task-body" for="t-${x.id}">
        <span class="task-title">${esc(x.title)}</span>
        <span class="task-course"><span class="dot" style="background:${courseColor(x.course)}"></span>${esc(x.course)} · <span class="kind">${esc(x.type)}</span></span>
      </label>
      <span class="task-min">${x.minutes} min</span>
    </li>`;

  function weekStart(date) {
    const d = parseISO(date);
    const shift = (d.getDay() + 6) % 7; // Monday = 0
    return addDays(date, -shift);
  }

  function renderAgenda() {
    renderProgress();
    checkStale();
    const ag = $('#agenda');
    if (!plan) {
      ag.innerHTML = '<p class="placeholder">No plan yet. Add your exams on the left and press <b>Make my plan</b>.</p>';
      return;
    }
    const t = today();
    const examDays = {};
    (plan.examsSnapshot || validExams()).forEach((x) => { (examDays[x.date] ||= []).push(x.course); });
    const dates = [...new Set([...plan.days.map((d) => d.date), ...Object.keys(examDays).filter((d) => d >= plan.days[0].date)])].sort();
    const byDate = Object.fromEntries(plan.days.map((d) => [d.date, d]));

    let lastWeek = '';
    const rows = dates.map((date) => {
      const d = byDate[date];
      const total = d ? d.tasks.reduce((s, x) => s + x.minutes, 0) : 0;
      const wk = weekStart(date);
      const label = wk !== lastWeek ? `<p class="week-label">Week of ${fmtDate(wk, { day: 'numeric', month: 'long' })}</p>` : '';
      lastWeek = wk;
      const pd = parseISO(date);
      return `${label}<section class="day ${date === t ? 'today' : ''} ${date < t ? 'past' : ''}">
        <div class="day-date"><b>${pd.getDate()}</b><small>${date === t ? 'Today' : pd.toLocaleDateString('en-GB', { weekday: 'short' })}</small>
          ${total ? `<br><span class="day-total">${total} min</span>` : ''}</div>
        <div>
          ${(examDays[date] || []).map((c) => `<p class="exam-flag">Exam: ${esc(c)}</p>`).join('')}
          ${d?.tasks.length ? `<ul class="tasks">${d.tasks.map(taskRow).join('')}</ul>` : ''}
        </div>
      </section>`;
    }).join('');

    ag.innerHTML = `
      ${plan.example ? '<p class="alert info">This is an example plan for the example exams. Change them to your own exams and press <b>Make my plan</b>.</p>' : ''}
      ${plan.reasoning ? `<details class="why-plan"><summary>Why the plan looks like this</summary>
        <p>${esc(plan.reasoning)}</p>
        ${plan.tips.length ? `<ul>${plan.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
        ${plan.notes?.length ? `<p class="muted">App checks: ${plan.notes.map(esc).join(' ')}</p>` : ''}
        ${plan.entryId ? `<p><button type="button" class="link" data-entry="${plan.entryId}">View the planner prompt</button></p>` : ''}
      </details>` : ''}
      ${rows}`;
  }

  function toggleTask(id, done) {
    if (!plan) return;
    for (const d of plan.days) {
      const task = d.tasks.find((x) => x.id === id);
      if (task) { task.done = done; break; }
    }
    savePlan();
    renderAgenda();
  }

  function exportIcs() {
    if (!plan) { toast('Make a plan first.'); return; }
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    const icsText = (s) => String(s).replace(/[\\;,]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
    // RFC 5545: lines longer than 75 octets continue on the next line after a space.
    const fold = (line) => { const parts = []; let rest = line; while (rest.length > 74) { parts.push(rest.slice(0, 74)); rest = ' ' + rest.slice(74); } parts.push(rest); return parts.join('\r\n'); };
    const day = (d) => d.replace(/-/g, '');
    const event = (id, date, summary) => ['BEGIN:VEVENT', `UID:${id}@studymate`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${day(date)}`,
      `DTEND;VALUE=DATE:${day(addDays(date, 1))}`, fold(`SUMMARY:${icsText(summary)}`), 'TRANSP:TRANSPARENT', 'END:VEVENT'].join('\r\n');
    const events = [];
    plan.days.forEach((d) => d.tasks.forEach((t) => events.push(event(t.id, d.date, `${t.course}: ${t.title} (${t.minutes} min)`))));
    validExams().forEach((x) => events.push(event(`exam-${x.date}-${uid()}`, x.date, 'EXAM: ' + x.course)));
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//StudyMate//SE421//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:StudyMate plan', ...events, 'END:VCALENDAR'].join('\r\n') + '\r\n';
    download('studymate-plan.ics', ics, 'text/calendar');
    toast('Calendar file downloaded. Import it into Google Calendar or Outlook.');
  }

  function init() {
    const prefs = Store.get('planPrefs', { minutes: '120', notes: '' });
    $('#planMinutes').value = prefs.minutes || '120';
    $('#planNotes').value = prefs.notes || '';
    const savePrefs = () => { Store.set('planPrefs', { minutes: $('#planMinutes').value, notes: $('#planNotes').value }); checkStale(); };
    $('#planMinutes').addEventListener('change', savePrefs);
    $('#planNotes').addEventListener('change', savePrefs);

    $('#examList').addEventListener('input', (e) => {
      const card = e.target.closest('.exam-card');
      if (!card || !e.target.dataset.k) return;
      const ex = exams.find((x) => x.id === card.dataset.id);
      ex[e.target.dataset.k] = e.target.value;
      delete ex.example;
      saveExams();
      checkStale();
      listeners.forEach((fn) => fn());
    });
    $('#examList').addEventListener('click', (e) => {
      if (!e.target.closest('[data-remove-exam]')) return;
      const id = e.target.closest('.exam-card').dataset.id;
      exams = exams.filter((x) => x.id !== id);
      saveExams();
      renderExams();
      checkStale();
      listeners.forEach((fn) => fn());
    });
    $('#addExam').addEventListener('click', () => {
      exams.push({ id: uid(), course: '', date: addDays(today(), 14), topics: '', difficulty: 'medium' });
      saveExams();
      renderExams();
      $$('#examList input[data-k=course]').pop().focus();
    });
    $('#restDays').addEventListener('change', () => {
      restDays = $$('#restDays input:checked').map((i) => Number(i.value));
      Store.set('restDays', restDays);
      checkStale();
    });

    $('#planForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#agenda').innerHTML = loading('Counting days, weighting your courses and placing review days…');
      await busy($('#planForm button[type=submit]'), 'Planning…', async () => {
        try {
          plan = await buildPlan();
          savePlan();
          renderAgenda();
          toast('Your plan is ready');
        } catch (err) {
          $('#agenda').innerHTML = errorBox(err);
        }
      });
    });

    $('#replanBtn').addEventListener('click', async (e) => {
      if (!plan) { toast('Make a plan first.'); return; }
      const t = today();
      const missed = plan.days.filter((d) => d.date < t).flatMap((d) => d.tasks.filter((x) => !x.done));
      if (!missed.length) { toast('Nothing missed. You are on track.'); return; }
      const keepPast = plan.days.filter((d) => d.date < t).map((d) => ({ ...d, tasks: d.tasks.filter((x) => x.done) })).filter((d) => d.tasks.length);
      await busy(e.currentTarget, 'Rescheduling…', async () => {
        try {
          plan = await buildPlan({ missed, keepPast });
          savePlan();
          renderAgenda();
          toast(`${missed.length} missed task(s) moved into the new plan`);
        } catch (err) {
          $('#agenda').insertAdjacentHTML('afterbegin', errorBox(err));
        }
      });
    });

    $('#icsBtn').addEventListener('click', exportIcs);
    $('#agenda').addEventListener('change', (e) => { if (e.target.dataset.task) toggleTask(e.target.dataset.task, e.target.checked); });

    // On the first visit show an example plan, so the agenda is not an empty box.
    if (!plan) {
      const ex = validExams();
      if (ex.length) {
        const allowed = planWindow(ex);
        try {
          plan = normalize(SM.Mock.plan({ exams: ex, minutesPerDay: 120, dates: allowed, missed: [] }), allowed, 120, { examsSnapshot: ex, example: true });
          plan.reasoning = 'Example plan made in the browser: closer and harder exams get time first, and the last study day before each exam is a review day.';
        } catch { plan = null; }
      }
    }

    renderExams();
    renderRestDays();
    renderAgenda();
  }

  SM.pages.planner = { init, show: renderAgenda };

  SM.planner = {
    getPlan: () => plan,
    exams: () => validExams().sort((a, b) => a.date.localeCompare(b.date)),
    hasOwnExams: () => exams.some((e) => !e.example && e.course.trim()),
    taskRow,
    toggleTask,
    onChange: (fn) => listeners.push(fn)
  };
})();
