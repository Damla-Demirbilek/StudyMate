// Find sources: plan queries (AI) → search OpenAlex (no AI) → rank (AI).
// The model never writes a reference itself; it can only sort real search results.
(() => {
  const { $, $$, esc, busy, copy, toast, errorBox, runInfo, LLM, Settings } = SM;
  const STEPS = ['Plan the search queries', 'Search OpenAlex', 'Rank what was found'];
  const LEVELS = ['high', 'medium', 'low', 'off-topic'];

  function showSteps(states) {
    const box = $('#srcSteps');
    box.hidden = false;
    box.innerHTML = STEPS.map((label, i) => `<li class="${states[i] || ''}">${states[i] === 'active' ? '<span class="spinner"></span>' : ''}${label}</li>`).join('');
  }

  // OpenAlex stores abstracts as { word: [positions] }.
  function rebuildAbstract(inv) {
    if (!inv) return '';
    const words = [];
    for (const [word, positions] of Object.entries(inv)) positions.forEach((p) => { words[p] = word; });
    return words.filter(Boolean).join(' ');
  }

  async function searchOpenAlex(queries, year) {
    const fields = 'id,display_name,publication_year,authorships,doi,cited_by_count,abstract_inverted_index,primary_location';
    const results = await Promise.all(queries.map(async (q) => {
      let url = `https://api.openalex.org/works?search=${encodeURIComponent(q)}&per_page=8&select=${fields}`;
      if (year) url += `&filter=from_publication_date:${year}-01-01`;
      const key = Settings.get().openalexKey;
      if (key) url += `&api_key=${encodeURIComponent(key)}`;
      const res = await fetch(url);
      if (res.status === 429) {
        throw new Error(key
          ? 'OpenAlex says the daily limit of your OpenAlex key is used up. Try again tomorrow.'
          : 'OpenAlex allows only a few searches a day without a key, and that limit is used up. Add a free OpenAlex key in Settings and search again.');
      }
      if (!res.ok) throw new Error(`OpenAlex search failed (${res.status}).`);
      return res.json();
    }));
    const seen = new Map();
    for (const page of results) {
      for (const w of page.results || []) {
        const id = w.id.split('/').pop();
        if (seen.has(id) || !w.display_name) continue;
        seen.set(id, {
          id,
          title: w.display_name,
          year: w.publication_year,
          citations: w.cited_by_count || 0,
          authors: (w.authorships || []).map((a) => a.author?.display_name).filter(Boolean),
          venue: w.primary_location?.source?.display_name || '',
          url: w.doi || w.id,
          doi: w.doi || '',
          abstract: rebuildAbstract(w.abstract_inverted_index)
        });
      }
    }
    return [...seen.values()].slice(0, 18);
  }

  // APA 7 reference from OpenAlex metadata (OpenAlex gives full author names).
  function apa(w) {
    const name = (n) => {
      const parts = n.trim().split(/\s+/);
      const last = parts.pop();
      return parts.length ? `${last}, ${parts.map((x) => x[0].toUpperCase() + '.').join(' ')}` : last;
    };
    const a = w.authors.map(name);
    const authors = !a.length ? ''
      : a.length === 1 ? a[0]
      : a.length <= 20 ? a.slice(0, -1).join(', ') + ', & ' + a[a.length - 1]
      : a.slice(0, 19).join(', ') + ', … ' + a[a.length - 1];
    return `${authors ? authors + ' ' : ''}(${w.year || 'n.d.'}). ${w.title.replace(/\.$/, '')}.${w.venue ? ' ' + w.venue + '.' : ''}${w.doi ? ' ' + w.doi : ''}`.trim();
  }

  // Joins the model's ranking with the real search results. Any id the model
  // made up is dropped here, so an invented paper can never be shown.
  function mergeRanking(works, ranked) {
    const byId = new Map(works.map((w) => [w.id, w]));
    const used = new Set();
    const out = [];
    let invented = 0;
    for (const item of ranked || []) {
      if (!byId.has(item.id) || used.has(item.id)) { invented++; continue; }
      used.add(item.id);
      out.push({ ...byId.get(item.id), relevance: LEVELS.includes(item.relevance) ? item.relevance : 'low', why: item.why || '' });
    }
    works.filter((w) => !used.has(w.id)).forEach((w) => out.push({ ...w, relevance: 'low', why: 'The model did not rank this one.' }));
    out.sort((a, b) => LEVELS.indexOf(a.relevance) - LEVELS.indexOf(b.relevance) || b.citations - a.citations);
    return { list: out, invented };
  }

  function renderResults(out, { queries, works, list, invented, path, entry }) {
    const count = (r) => list.filter((w) => w.relevance === r).length;
    out.innerHTML = `
      <div class="src-head">
        <h2>Where to start</h2>
        <p>${esc(path)}</p>
        <p class="hint">Searched for: ${queries.map((q) => `<code>${esc(q)}</code>`).join('')}</p>
        <p class="hint">${works.length} real papers found in OpenAlex. The AI only sorted them.${invented ? ` It also named ${invented} id(s) that were not in the results; they were removed.` : ''}</p>
      </div>
      <div class="src-bar">
        <div class="filter" role="group" aria-label="Show">
          <button type="button" data-f="useful" aria-pressed="true">Useful (${list.length - count('off-topic')})</button>
          ${['high', 'medium', 'low', 'off-topic'].map((r) => `<button type="button" data-f="${r}" aria-pressed="false">${r} (${count(r)})</button>`).join('')}
        </div>
        <button type="button" class="btn small" data-copy-all>Copy APA references (high)</button>
      </div>
      ${list.map((w, i) => `
        <article class="paper ${w.relevance}" data-rel="${w.relevance}" ${w.relevance === 'off-topic' ? 'hidden' : ''}>
          <span class="rel">${w.relevance === 'off-topic' ? 'off-topic' : w.relevance + ' relevance'}</span>
          <h3><a href="${esc(w.url)}" target="_blank" rel="noopener">${esc(w.title)}</a></h3>
          <p class="meta">${esc(w.authors.slice(0, 3).join(', '))}${w.authors.length > 3 ? ' et al.' : ''}${w.year ? ' · ' + w.year : ''}${w.venue ? ' · ' + esc(w.venue) : ''} · cited ${w.citations.toLocaleString('en')} times</p>
          ${w.why ? `<p>${esc(w.why)}</p>` : ''}
          ${w.abstract ? `<details><summary>Abstract</summary><p>${esc(w.abstract)}</p></details>` : ''}
          <p class="acts"><a href="${esc(w.url)}" target="_blank" rel="noopener">Open</a><button type="button" class="link" data-apa="${i}">Copy APA reference</button></p>
        </article>`).join('')}
      ${runInfo(entry)}`;

    out.querySelector('.filter').addEventListener('click', (ev) => {
      const b = ev.target.closest('[data-f]');
      if (!b) return;
      $$('.filter button', out).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      const f = b.dataset.f;
      $$('.paper', out).forEach((p) => { p.hidden = f === 'useful' ? p.dataset.rel === 'off-topic' : p.dataset.rel !== f; });
    });
    out.querySelector('[data-copy-all]').addEventListener('click', () => {
      const high = list.filter((w) => w.relevance === 'high');
      if (!high.length) { toast('No high-relevance papers to copy.'); return; }
      copy(high.map(apa).sort().join('\n\n'));
    });
    out.onclick = (ev) => {
      const b = ev.target.closest('[data-apa]');
      if (b) copy(apa(list[Number(b.dataset.apa)]));
    };
  }

  async function search(e) {
    e.preventDefault();
    const topic = $('#srcTopic').value.trim();
    if (!topic) return;
    const notes = $('#srcNotes').value.trim();
    const out = $('#srcOut');
    out.innerHTML = '';
    const states = ['active'];
    showSteps(states);

    await busy($('#srcForm button[type=submit]'), 'Searching…', async () => {
      let step = 0;
      try {
        const q = await LLM.run('sourceQueries', { topic, notes });
        const queries = (q.data.queries || []).filter(Boolean).slice(0, 3);
        if (!queries.length) queries.push(topic);
        states[0] = 'done'; states[1] = 'active'; showSteps(states); step = 1;

        const works = await searchOpenAlex(queries, $('#srcYear').value);
        if (!works.length) throw new Error('OpenAlex found nothing for these queries. Try a broader topic or an earlier year.');
        states[1] = 'done'; states[2] = 'active'; showSteps(states); step = 2;

        const compact = works.map((w) => ({ id: w.id, title: w.title, year: w.year, citations: w.citations, abstract: w.abstract.slice(0, 600) }));
        const r = await LLM.run('sourceRank', { topic, notes, works: compact, lang: Settings.lang() });
        states[2] = 'done'; showSteps(states);

        const { list, invented } = mergeRanking(works, r.data.ranked);
        if (invented) LLM.note(r.entry, [`Removed ${invented} id(s) that were not in the search results or were repeated.`]);
        renderResults(out, { queries, works, list, invented, path: r.data.reading_path || '', entry: r.entry });
      } catch (err) {
        states[step] = 'fail';
        showSteps(states);
        const msg = /Failed to fetch|NetworkError|Load failed/i.test(err.message)
          ? new Error('Could not reach the OpenAlex search service. Check your internet connection.') : err;
        out.innerHTML = errorBox(msg);
      }
    });
  }

  SM.pages.sources = {
    init() { $('#srcForm').addEventListener('submit', search); }
  };
})();
