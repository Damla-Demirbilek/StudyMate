// Explain: one concept at the level the student picks.
(() => {
  const { $, md, busy, loading, errorBox, runInfo, LLM, Settings } = SM;

  // v2 puts the answers to the self-check questions in their own section;
  // the page hides them until the student asks.
  function hideAnswers(html) {
    return html.replace(/(<h2[^>]*>\s*Answers\s*<\/h2>)([\s\S]*)$/i,
      '<details class="answers"><summary>Show the answers</summary>$2</details>');
  }

  async function explain(e) {
    e.preventDefault();
    const concept = $('#explainConcept').value.trim();
    if (!concept) return;
    const out = $('#explainOut');
    const doc = SM.lectures.current();
    const useLecture = $('#explainUseLecture').checked;
    out.innerHTML = loading('Preparing an explanation…');
    await busy($('#explainForm button[type=submit]'), 'Explaining…', async () => {
      try {
        const { data, entry } = await LLM.run('explain', {
          concept,
          level: $('input[name=level]:checked').value,
          context: useLecture ? doc.text : '',
          lang: Settings.lang(),
          profile: Settings.profile()
        });
        const pages = useLecture ? SM.lectures.pagesOf(doc.text) : new Set();
        out.innerHTML = `${SM.resultNotes(entry, useLecture ? doc : null)}
          <div class="prose">${hideAnswers(SM.lectures.markRefs(md(data), pages))}</div>${runInfo(entry)}`;
      } catch (err) {
        out.innerHTML = errorBox(err);
      }
    });
  }

  SM.pages.explain = {
    init() { $('#explainForm').addEventListener('submit', explain); }
  };
})();
