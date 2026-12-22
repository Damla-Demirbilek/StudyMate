// Summary: four summary types of the current lecture.
(() => {
  const { $, md, busy, copy, download, loading, errorBox, runInfo, LLM, Settings } = SM;
  const placeholder = () => '<p class="placeholder">Pick a type and press <b>Summarize</b>. The night before an exam, try the exam-eve sheet.</p>';

  // Checks the page references in a summary against the lecture's pages.
  function checkRefs(text, pages) {
    const refs = SM.lectures.refsIn(text);
    const invalid = pages.size ? refs.filter((p) => !pages.has(p)) : [];
    return { refs: refs.length, invalid: [...new Set(invalid)] };
  }

  async function summarize(e) {
    e.preventDefault();
    const out = $('#sumOut');
    const doc = SM.lectures.current();
    const mode = $('input[name=sumMode]:checked').value;
    out.innerHTML = loading('Reading the slides and writing your summary…');

    await busy(e.submitter || $('#sumForm button[type=submit]'), 'Summarizing…', async () => {
      try {
        const { data, entry } = await LLM.run('summarize', {
          text: doc.text, mode, course: doc.course, lang: Settings.lang(), profile: Settings.profile()
        });
        const pages = SM.lectures.pagesOf(doc.text);
        const { invalid } = checkRefs(data, pages);
        if (invalid.length) LLM.note(entry, [`The summary cites page(s) ${invalid.join(', ')}, which are not in the lecture.`]);

        out.innerHTML = `
          ${SM.resultNotes(entry, doc)}
          ${invalid.length ? `<p class="alert warn">Some page numbers (marked in red) are not in this lecture. Check those points against your slides.</p>` : ''}
          <div class="result-actions">
            <button type="button" class="btn small" data-act="copy">Copy</button>
            <button type="button" class="btn small" data-act="md">Download .md</button>
            <button type="button" class="btn small" data-act="print">Print</button>
            <a class="btn small" href="#quiz">Quiz me on this lecture</a>
          </div>
          <div class="prose">${SM.lectures.markRefs(md(data), pages)}</div>
          ${runInfo(entry)}`;

        out.querySelector('.result-actions').addEventListener('click', (ev) => {
          const act = ev.target.closest('[data-act]')?.dataset.act;
          if (act === 'copy') copy(data);
          if (act === 'md') download(`${doc.name} - ${mode}.md`, `# ${doc.name}\n\n${data}\n`, 'text/markdown');
          if (act === 'print') window.print();
        });
      } catch (err) {
        out.innerHTML = errorBox(err);
      }
    });
  }

  SM.pages.summary = {
    init() {
      $('#sumForm').addEventListener('submit', summarize);
      SM.lectures.onChange(() => { $('#sumOut').innerHTML = placeholder(); });
    }
  };

  SM.summaryChecks = { checkRefs };
})();
