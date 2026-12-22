// Lectures: upload, list and choose the lecture every tool works on.
(() => {
  const { $, esc, uid, wordCount, toast, Store, Backend } = SM;

  let docs = Store.get('docs', null);
  if (!Array.isArray(docs) || !docs.length) docs = [SM.Mock.sampleDoc];
  let currentId = Store.get('activeDoc', docs[0].id);
  if (!docs.some((d) => d.id === currentId)) currentId = docs[0].id;

  const listeners = [];
  const changed = () => listeners.forEach((fn) => fn());

  function save() {
    Store.set('activeDoc', currentId);
    // With the backend running, the database holds the lectures.
    if (Backend.on) { Store.remove('docs'); return; }
    if (!Store.set('docs', docs)) toast('Browser storage is full. Run the backend to keep large lectures.');
  }

  const current = () => docs.find((d) => d.id === currentId) || docs[0];

  function setCurrent(id) {
    currentId = id;
    save();
    render();
    changed();
  }

  /* ---------- page numbers ---------- */
  // PDFs get "[Page N]" markers when they are read, so answers can cite slides.
  function pagesOf(text) {
    const set = new Set();
    for (const m of String(text || '').matchAll(/\[Page (\d+)\]/g)) set.add(Number(m[1]));
    return set;
  }

  // Finds "(p. 4)", "(pp. 3, 5)" or "(pp. 4–6)" in a model answer.
  const REF = /\((pp?)\.\s*([\d,\s–-]+)\)/g;
  function refsIn(text) {
    const out = [];
    for (const m of String(text || '').matchAll(REF)) {
      for (const part of m[2].split(',')) {
        const [a, b] = part.split(/[–-]/).map((x) => Number(x.trim()));
        if (!a) continue;
        out.push(a);
        if (b && b > a && b - a < 50) for (let p = a + 1; p <= b; p++) out.push(p);
      }
    }
    return out;
  }

  // Wraps page references in the rendered HTML; references to pages that do
  // not exist in the lecture are marked in red.
  function markRefs(html, pages) {
    return html.replace(REF, (whole) => {
      const bad = pages.size && refsIn(whole).some((p) => !pages.has(p));
      return `<span class="page-ref${bad ? ' bad' : ''}" title="${bad ? 'This page is not in the lecture' : 'Slide page'}">${whole}</span>`;
    });
  }

  /* ---------- rendering ---------- */
  function render() {
    const sel = $('#lectureSelect');
    sel.innerHTML = docs.map((d) => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('');
    sel.value = currentId;

    const d = current();
    const long = d.text.length > SM.MAX_MATERIAL_CHARS;
    $('#lectureInfo').textContent = [d.course, d.pages ? d.pages + ' p.' : '', wordCount(d.text).toLocaleString('en') + ' words', long ? 'long: first part used' : '']
      .filter(Boolean).join(' · ');
    const own = docs.filter((x) => !x.sample).length;
    $('#lectureCount').textContent = own ? String(own) : '';

    $('#lectureRows').innerHTML = docs.map((x) => `
      <tr class="${x.id === currentId ? 'current' : ''}">
        <td class="name">${esc(x.name)}${x.id === currentId ? '<span class="tag on">in use</span>' : ''}${x.sample ? '<span class="tag">sample</span>' : ''}
          <small>added ${new Date(x.added).toLocaleDateString('en-GB')}</small></td>
        <td><input data-course="${esc(x.id)}" value="${esc(x.course || '')}" placeholder="Course name" aria-label="Course for ${esc(x.name)}"></td>
        <td class="num">${x.pages || '–'}</td>
        <td class="num">${wordCount(x.text).toLocaleString('en')}</td>
        <td class="acts">
          ${x.id === currentId ? '' : `<button type="button" class="btn small" data-use="${esc(x.id)}">Use</button>`}
          <button type="button" class="btn small" data-preview="${esc(x.id)}">Text</button>
          <button type="button" class="btn small danger" data-remove="${esc(x.id)}" aria-label="Remove ${esc(x.name)}">✕</button>
        </td>
      </tr>`).join('');
  }

  /* ---------- reading files ---------- */
  const PDF_WORKER = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
  let workerReady = false;

  async function readPdf(file, onPage) {
    if (!window.pdfjsLib) throw new Error('The PDF reader did not load. Check your internet connection and reload.');
    if (!workerReady) {
      // Loading the worker as a blob also works when the page is opened from disk.
      try {
        const res = await fetch(PDF_WORKER);
        pdfjsLib.GlobalWorkerOptions.workerSrc = URL.createObjectURL(new Blob([await res.text()], { type: 'text/javascript' }));
      } catch {
        pdfjsLib.GlobalWorkerOptions.workerSrc = PDF_WORKER;
      }
      workerReady = true;
    }
    const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
    const pages = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const content = await (await pdf.getPage(i)).getTextContent();
      const text = content.items.map((it) => it.str + (it.hasEOL ? '\n' : ' ')).join('').replace(/[ \t]+/g, ' ').trim();
      pages.push(`[Page ${i}] ${text}`);
      onPage?.(i, pdf.numPages);
    }
    return { text: pages.join('\n\n'), pages: pdf.numPages };
  }

  async function addDoc(doc) {
    if (Backend.on) {
      const saved = await Backend.addDoc(doc);
      doc.id = saved.id;
      doc.added = saved.added;
    }
    docs.unshift(doc);
    currentId = doc.id;
    save();
    render();
    changed();
  }

  async function addFiles(files) {
    const status = $('#dropStatus');
    for (const file of files) {
      try {
        let text;
        let pages = 0;
        if (/\.pdf$/i.test(file.name) || file.type === 'application/pdf') {
          status.textContent = `Reading ${file.name}…`;
          ({ text, pages } = await readPdf(file, (i, n) => { status.textContent = `Reading ${file.name}: page ${i} of ${n}`; }));
        } else {
          text = await file.text();
        }
        if (text.replace(/\[Page \d+\]/g, '').trim().length < 40) {
          status.textContent = `${file.name} has no text that can be selected. It is probably a scanned PDF; paste the text instead.`;
          continue;
        }
        await addDoc({ id: uid(), name: file.name.replace(/\.(pdf|txt|md)$/i, ''), course: '', pages, text, added: new Date().toISOString() });
        status.textContent = `Added "${file.name}" (${wordCount(text).toLocaleString('en')} words). It is now the lecture in use. Add its course name in the table.`;
      } catch (err) {
        status.textContent = `Could not read ${file.name}: ${err.message}`;
      }
    }
  }

  function init() {
    $('#lectureSelect').addEventListener('change', (e) => setCurrent(e.target.value));

    const drop = $('#dropZone');
    const input = $('#fileInput');
    drop.addEventListener('click', () => input.click());
    drop.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.click(); } });
    input.addEventListener('change', () => { addFiles([...input.files]); input.value = ''; });
    ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => addFiles([...e.dataTransfer.files]));

    $('#pasteAdd').addEventListener('click', async () => {
      const text = $('#pasteText').value.trim();
      if (text.length < 40) { toast('Paste at least a few sentences.'); return; }
      try {
        await addDoc({ id: uid(), name: $('#pasteName').value.trim() || 'Pasted notes', course: $('#pasteCourse').value.trim(), pages: 0, text, added: new Date().toISOString() });
      } catch (err) { toast(err.message); return; }
      ['#pasteText', '#pasteName', '#pasteCourse'].forEach((s) => { $(s).value = ''; });
      toast('Notes added');
    });

    const rows = $('#lectureRows');
    rows.addEventListener('change', (e) => {
      const id = e.target.dataset.course;
      const d = docs.find((x) => x.id === id);
      if (!d) return;
      d.course = e.target.value.trim();
      save();
      render();
      changed();
      if (Backend.on && !d.sample) Backend.setCourse(d.id, d.course).then(() => toast('Course saved'), (err) => toast(err.message));
      else toast('Course saved');
    });
    rows.addEventListener('click', (e) => {
      const use = e.target.closest('[data-use]');
      const preview = e.target.closest('[data-preview]');
      const remove = e.target.closest('[data-remove]');
      if (use) setCurrent(use.dataset.use);
      if (preview) {
        const d = docs.find((x) => x.id === preview.dataset.preview);
        $('#dialogTitle').textContent = d.name;
        $('#dialogBody').innerHTML = `<p class="hint">This is the text StudyMate sends to the model. If it looks broken, the summaries will be too.</p><pre class="code" style="max-height:none">${esc(d.text.slice(0, 12000))}${d.text.length > 12000 ? '\n…' : ''}</pre>`;
        $('#promptDialog').showModal();
      }
      if (remove) {
        if (docs.length === 1) { toast('Add another lecture before removing the last one.'); return; }
        const id = remove.dataset.remove;
        const target = docs.find((x) => x.id === id);
        const drop = () => {
          docs = docs.filter((x) => x.id !== id);
          if (currentId === id) currentId = docs[0].id;
          save();
          render();
          changed();
          toast('Lecture removed');
        };
        if (Backend.on && !target.sample) Backend.removeDoc(id).then(drop, (err) => toast(err.message));
        else drop();
      }
    });

    render();
  }

  // When the backend is running, its database is the list that counts.
  // Lectures that so far lived only in this browser are uploaded once.
  async function syncWithServer() {
    const local = docs.filter((d) => !d.sample);
    let server = await Backend.listDocs();
    const known = new Set(server.map((d) => d.text));
    let moved = 0;
    for (const d of local) {
      if (known.has(d.text)) continue;
      try { await Backend.addDoc(d); moved++; } catch { /* keep the rest going */ }
    }
    if (moved) server = await Backend.listDocs();
    const before = current();
    docs = [...server, SM.Mock.sampleDoc];
    const same = docs.find((d) => d.text === before.text);
    currentId = same ? same.id : docs[0].id;
    save();
    render();
    changed();
    if (moved) toast(`${moved} lecture(s) moved from this browser to the StudyMate server.`);
  }

  SM.pages.lectures = { init };

  SM.lectures = {
    init, render, current, setCurrent, syncWithServer, pagesOf, refsIn, markRefs,
    list: () => docs,
    onChange: (fn) => listeners.push(fn)
  };
})();
