// Flashcards: a deck you go through one card at a time.
(() => {
  const { $, esc, wordCount, busy, loading, errorBox, runInfo, LLM, Settings } = SM;

  function validate(data) {
    const all = Array.isArray(data?.cards) ? data.cards : [];
    const seen = new Set();
    const cards = [];
    let duplicates = 0;
    for (const c of all) {
      if (!c?.front || !c?.back) continue;
      const key = String(c.front).toLowerCase().replace(/\W+/g, ' ').trim();
      if (seen.has(key)) { duplicates++; continue; }
      seen.add(key);
      cards.push({ front: String(c.front), back: String(c.back), page: Number(c.page) || 0 });
    }
    return {
      cards,
      total: all.length,
      duplicates,
      longFront: cards.filter((c) => wordCount(c.front) > 12).length,
      longBack: cards.filter((c) => wordCount(c.back) > 35).length
    };
  }

  let deck = null; // { cards, queue, known, flipped, entry, doc, list }

  function render() {
    const out = $('#cardOut');
    const { cards, queue, known, flipped, entry, doc, list } = deck;

    if (list) {
      out.innerHTML = `
        <div class="result-actions"><button type="button" class="btn small" data-act="deck">Back to the deck</button></div>
        <div class="card-list">${cards.map((c) => `<div><b>${esc(c.front)}</b><br>${esc(c.back)}${c.page ? ` <span class="page-ref">(p. ${c.page})</span>` : ''}</div>`).join('')}</div>
        ${runInfo(entry)}`;
      return;
    }

    if (!queue.length) {
      out.innerHTML = `
        <div class="deck-done">
          <h2>All ${cards.length} cards done.</h2>
          <p class="muted">Come back tomorrow and go through them again; spacing the repetitions is what makes them stick.</p>
          <div class="btn-row"><button type="button" class="btn primary" data-act="restart">Go through them again</button><button type="button" class="btn" data-act="list">See all cards</button></div>
        </div>${runInfo(entry)}`;
      return;
    }

    const c = cards[queue[0]];
    out.innerHTML = `
      ${SM.resultNotes(entry, doc)}
      <div class="deck">
        <div class="deck-meta"><span>${queue.length} left · ${known} known</span><button type="button" class="link" data-act="list">See all cards</button></div>
        <button type="button" class="flashcard ${flipped ? 'flipped' : ''}" data-act="flip" aria-live="polite">
          <span class="side">${flipped ? 'Answer' : 'Question'}</span>
          ${flipped
            ? `<span class="back">${esc(c.back)}</span>${c.page ? `<span class="page-ref">(p. ${c.page})</span>` : ''}`
            : `<span class="front">${esc(c.front)}</span>`}
        </button>
        <div class="deck-buttons">
          ${flipped
            ? '<button type="button" class="btn" data-act="again">Again <kbd>A</kbd></button><button type="button" class="btn primary" data-act="knew">Knew it <kbd>K</kbd></button>'
            : '<button type="button" class="btn primary" data-act="flip">Show answer <kbd>Space</kbd></button>'}
        </div>
      </div>
      ${runInfo(entry)}`;
  }

  function act(name) {
    if (!deck) return;
    if (name === 'flip') deck.flipped = !deck.flipped;
    if (name === 'knew' && deck.flipped) { deck.queue.shift(); deck.known++; deck.flipped = false; }
    if (name === 'again' && deck.flipped) { deck.queue.push(deck.queue.shift()); deck.flipped = false; }
    if (name === 'restart') Object.assign(deck, { queue: deck.cards.map((_, i) => i), known: 0, flipped: false, list: false });
    if (name === 'list') deck.list = true;
    if (name === 'deck') deck.list = false;
    render();
  }

  async function makeCards(e) {
    e.preventDefault();
    const out = $('#cardOut');
    const doc = SM.lectures.current();
    out.innerHTML = loading('Making flashcards from your slides…');
    await busy($('#cardForm button[type=submit]'), 'Making…', async () => {
      try {
        const { data, entry } = await LLM.run('flashcards', {
          text: doc.text, count: Number($('#cardCount').value), course: doc.course, lang: Settings.lang(), profile: Settings.profile()
        });
        const v = validate(data);
        const notes = [];
        if (v.duplicates) notes.push(`Removed ${v.duplicates} duplicate card(s).`);
        if (v.longFront || v.longBack) notes.push(`${v.longFront} front(s) over 12 words and ${v.longBack} back(s) over 35 words.`);
        LLM.note(entry, notes);
        if (!v.cards.length) throw new Error('The model did not return any usable cards. Try again.');
        deck = { cards: v.cards, queue: v.cards.map((_, i) => i), known: 0, flipped: false, entry, doc, list: false };
        render();
      } catch (err) {
        deck = null;
        out.innerHTML = errorBox(err);
      }
    });
  }

  SM.pages.cards = {
    init() {
      $('#cardForm').addEventListener('submit', makeCards);
      $('#cardOut').addEventListener('click', (e) => {
        const name = e.target.closest('[data-act]')?.dataset.act;
        if (name) act(name);
      });
      document.addEventListener('keydown', (e) => {
        if ($('[data-view="cards"]').hidden || !deck || deck.list || /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName)) return;
        const key = e.key.toLowerCase();
        if (key === ' ' || (key === 'arrowright' && !deck.flipped)) { e.preventDefault(); act('flip'); }
        else if (key === 'k' || key === 'arrowright') act('knew');
        else if (key === 'a' || key === 'arrowleft') act('again');
      });
      SM.lectures.onChange(() => {
        deck = null;
        $('#cardOut').innerHTML = '<p class="placeholder">Space flips the card, → shows the next one.</p>';
      });
    }
  };

  SM.cardChecks = { validate };
})();
