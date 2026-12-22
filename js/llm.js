// Gemini client and the Prompt Log.
//
// Every call goes through LLM.run(), which:
//   1. builds the prompt from its five-step definition (js/prompts),
//   2. sends it (or asks the demo responder when there is no key),
//   3. retries once on 429/500/503 and asks the model once to repair broken JSON,
//   4. writes the whole exchange to the Prompt Log.
// The pages then validate the parsed result and add what they fixed to the log.
(() => {
  const { Store, Settings, Backend, wait } = SM;

  const Log = {
    max: 80,
    all() { return Store.get('log', []); },
    add(entry) {
      const cut = (s) => (s && s.length > 20000 ? s.slice(0, 20000) + '\n[... cut in the log ...]' : s);
      const list = [{ ...entry, system: cut(entry.system), user: cut(entry.user), raw: cut(entry.raw) }, ...this.all()].slice(0, this.max);
      // If storage is full, keep the newest entries rather than nothing.
      if (!Store.set('log', list)) Store.set('log', list.slice(0, 15));
    },
    update(id, patch) {
      const list = this.all();
      const i = list.findIndex((e) => e.id === id);
      if (i === -1) return;
      list[i] = { ...list[i], ...patch };
      Store.set('log', list);
    },
    find(id) { return this.all().find((e) => e.id === id); },
    clear() { Store.remove('log'); }
  };

  function parseJSON(raw) {
    const s = String(raw || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
    try { return JSON.parse(s); } catch { /* try the outer braces below */ }
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a !== -1 && b > a) {
      try { return JSON.parse(s.slice(a, b + 1)); } catch { /* fall through */ }
    }
    const err = new Error('The model sent back text that is not valid JSON. Try again.');
    err.code = 'BAD_JSON';
    throw err;
  }

  async function callGemini({ system, user, json, schema, temperature }, settings, attempt = 0) {
    const body = {
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature }
    };
    if (system) body.systemInstruction = { parts: [{ text: system }] };
    if (json) body.generationConfig.responseMimeType = 'application/json';
    if (json && schema) body.generationConfig.responseSchema = schema;

    // A key typed in Settings wins; otherwise the server's key is used.
    const viaServer = Backend.hasKey && !settings.apiKey;
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(settings.model)}:generateContent`;

    let res;
    try {
      res = viaServer
        ? await fetch('api/llm/generate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ model: settings.model, request: body })
          })
        : await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': settings.apiKey },
            body: JSON.stringify(body)
          });
    } catch {
      throw new Error('Could not reach Gemini. Check your internet connection.');
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = data.error?.message || data.detail || `Request failed (${res.status}).`;
      // A used-up daily quota does not come back after a minute, so retrying only wastes calls.
      if (res.status === 429 && /per ?day|PerDay|daily/i.test(msg + JSON.stringify(data.error?.details || ''))) {
        const err = new Error('The free daily Gemini quota for this API key is used up. It resets at 10:00 Turkish time (midnight in California). A teammate\'s key has its own quota.');
        err.code = 'QUOTA_DAY';
        err.detail = msg;
        throw err;
      }
      if ([429, 500, 503].includes(res.status) && attempt === 0) {
        await wait(res.status === 429 ? 4000 : 1500);
        return callGemini({ system, user, json, schema, temperature }, settings, 1);
      }
      // Some models reject parts of a schema; plain JSON mode still works.
      if (res.status === 400 && schema && /schema/i.test(msg)) {
        return callGemini({ system, user, json, schema: null, temperature }, settings, attempt);
      }
      if ((res.status === 400 || res.status === 403) && /API key/i.test(msg)) throw new Error('Gemini rejected the API key. Check it in Settings.');
      if (res.status === 404) throw new Error(`The model "${settings.model}" was not found. Pick another one in Settings.`);
      if (res.status === 429) throw new Error('Free-tier rate limit reached. Wait a minute and try again.');
      if (res.status === 503) throw new Error('Gemini is overloaded right now. Try again in a moment.');
      throw new Error(msg);
    }

    const cand = data.candidates?.[0];
    const text = (cand?.content?.parts || []).map((p) => p.text || '').join('');
    if (!text) {
      const reason = data.promptFeedback?.blockReason || cand?.finishReason || 'unknown';
      throw new Error(`The model returned no text (reason: ${reason}).`);
    }
    return text;
  }

  // Which prompt definitions belong to which version. v1 is the midterm
  // version, kept unchanged so the "Compare versions" page can compare against it.
  const promptSet = (version) => (version === 1 ? SM.PROMPTS_V1 : SM.PROMPTS);

  const LLM = {
    /**
     * Runs one prompt and returns { data, entry }.
     * data is parsed JSON for JSON prompts and plain text otherwise.
     * options.version = 1 runs the archived midterm prompt.
     * options.source labels where the call came from (e.g. 'lab').
     */
    async run(id, inputs, options = {}) {
      const def = promptSet(options.version)[id];
      if (!def) throw new Error('Unknown prompt: ' + id);

      const { system, user, truncated } = def.build(inputs);
      const settings = Settings.get();
      const demo = Settings.isDemo();
      const entry = {
        id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        promptId: id,
        title: def.title,
        version: def.version,
        steps: def.steps,
        source: options.source || 'app',
        mode: inputs.mode || inputs.difficulty || inputs.level || '',
        model: demo ? 'Demo mode' : settings.model,
        temperature: def.temperature,
        time: new Date().toISOString(),
        system,
        user,
        notes: truncated ? ['The material was longer than the input limit, so only its first part was sent.'] : []
      };

      const t0 = performance.now();
      try {
        let raw = demo
          ? await SM.Mock.respond(id, inputs, def.version)
          : await callGemini({ system, user, json: def.json, schema: def.schema, temperature: def.temperature }, settings);

        let data = raw;
        if (def.json) {
          try {
            data = parseJSON(raw);
          } catch (err) {
            if (demo || err.code !== 'BAD_JSON') throw err;
            // Show the model its own broken reply once and ask for clean JSON.
            const repair = `${user}\n\nYour previous reply could not be parsed as JSON:\n<previous_reply>\n${String(raw).slice(0, 8000)}\n</previous_reply>\nSend the same content again as one valid JSON object and nothing else.`;
            raw = await callGemini({ system, user: repair, json: true, schema: def.schema, temperature: 0 }, settings);
            entry.notes.push('The first reply was not valid JSON, so the model was asked once to repair it.');
            entry.repaired = true;
            data = parseJSON(raw);
          }
        }
        Object.assign(entry, { raw, ok: true, ms: Math.round(performance.now() - t0) });
        Log.add(entry);
        return { data, entry };
      } catch (err) {
        Object.assign(entry, { ok: false, error: err.detail ? `${err.message}\n\n${err.detail}` : err.message, ms: Math.round(performance.now() - t0) });
        Log.add(entry);
        err.entryId = entry.id;
        throw err;
      }
    },

    // Pages call this after validating a result, so the log shows what was fixed.
    note(entry, notes) {
      if (!notes?.length) return;
      entry.notes = [...(entry.notes || []), ...notes];
      Log.update(entry.id, { notes: entry.notes });
    }
  };

  // Notes shown above a result: demo answers about another file, cut material.
  function resultNotes(entry, doc) {
    let html = '';
    if (Settings.isDemo() && doc && !doc.sample) {
      html += '<p class="alert warn">Demo mode only knows the sample lecture, so this answer is not about your file. Add an API key in <a href="#settings">Settings</a>.</p>';
    }
    if ((entry.notes || []).some((n) => /longer than the input limit/.test(n))) {
      html += '<p class="alert info">This lecture is long, so only its first part (about 18,000 words) was sent to the model.</p>';
    }
    return html;
  }

  Object.assign(SM, { Log, LLM, parseJSON, resultNotes });
})();
