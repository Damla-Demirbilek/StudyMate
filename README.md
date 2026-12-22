# StudyMate

An AI study assistant for university students, built for **SE421 Prompt Engineering** (Üsküdar University, Fall 2026).

You upload a lecture once, and StudyMate turns it into summaries, a quiz, flashcards, concept explanations and a study plan. It also finds real academic papers and coaches you to write better prompts. Every prompt it sends follows the course's Five-Step Framework (Task, Role, Format, Context, Refinement), and every call is recorded in a Prompt Log.

**Team:** Elif Dalmış (230201082) · Zeynep Selin Buyruk (230201030) · Damla Demirbilek (220201044)

**Live demo:** https://damla-demirbilek.github.io/StudyMate/  ·  **Code:** https://github.com/Damla-Demirbilek/StudyMate  ·  **Video:** _YouTube link will be added here_

## What it does

| Section | What you get | Prompt techniques |
|---|---|---|
| Lectures | Upload PDF/TXT/MD or paste notes. Text is read in the browser with pdf.js and every page gets a `[Page N]` marker. | – |
| Summary | Short summary, detailed notes, key points or exam-eve sheet. Every point cites its slide page. | Grounding rule with a way out, page citations, injection guard |
| Quiz | Multiple choice with explanations, keys 1–4, "retry the ones I missed" | Few-shot examples, JSON schema, app-side validation and shuffling |
| Flashcards | One card at a time, *Knew it* / *Again* | Word limits, coverage rule, duplicate check |
| Explain | One concept for four levels (10-year-old to exam level) | Audience descriptions with word budgets |
| Planner | Day-by-day plan, catch-up for missed tasks, .ics export | Chain of thought (reasoning field first), explicit date list, constraints |
| Sources | Plan queries → search OpenAlex → rank. The AI cannot add a paper. | Task chaining, retrieval before generation |
| Prompt Lab | Prompt Coach, **Compare versions** (v1 vs v2 measured), Prompt Log, Prompt designs | Rubric with graded examples, evaluation |

The **About me** field in Settings is sent with every prompt as audience context (the "prompt as memory" idea from Lecture 1).

## Prompt versions

- `js/prompts/v1.js` – the prompts as submitted with the midterm proposal. Kept unchanged.
- `js/prompts/current.js` – version 2. Each prompt has a `changelog` with what changed and why.

**Prompt Lab → Compare versions** runs v1 and v2 on the same lecture several times and measures format compliance, page citations, invented page numbers, overlap with the slides, consistency between runs and JSON repairs. You can add your own 1–5 accuracy rating per answer. **Run the full test on this lecture** does all six lecture tools in one go and saves every comparison; the results download as CSV. See `docs/TESTING.md` for the test protocol.

## Reliability

1. **Structured output:** JSON prompts send a Gemini `responseSchema`.
2. **Retry:** 429/500/503 errors are retried once.
3. **Self-repair:** if JSON still does not parse, the model is asked once to fix its own reply.
4. **Validation:** the app checks every result (answer indexes, duplicate options, cited pages, plan dates, daily budget, source ids) and writes what it fixed to the Prompt Log.
5. **Prompt-injection guard:** lecture text is wrapped in `<material>` tags and treated as data only.

## Run it

### Front end only (no install)

```bash
cd studymate
python -m http.server 8000      # or: npx serve .
```

Open <http://localhost:8000>. Without an API key the site runs in **demo mode** with sample answers about the sample lecture, which also works offline (marked and DOMPurify are bundled in `js/vendor`).

To use real AI: get a free key at <https://aistudio.google.com/apikey>, open **Settings**, paste it and press **Test connection**.

### With the C# backend (recommended on your own computer)

Needs the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd studymate/backend
dotnet user-secrets set "Gemini:ApiKey" "YOUR_GEMINI_KEY"   # once
dotnet run
```

Open <http://localhost:5080>. The server serves the site, keeps the API key out of the browser and stores lectures in SQLite (`backend/data/studymate.db`).
API: `GET/POST /api/materials`, `PATCH/DELETE /api/materials/{id}`, `POST /api/llm/generate`, `GET /api/health`.
The server only listens on localhost and has no login, so it is not meant for public hosting.

### Deploy (GitHub Pages)

Push the repository, then **Settings → Pages → Deploy from a branch → main / root**. The public site runs without the backend: each visitor uses demo mode or their own key.

## Project structure

```
index.html              all pages
css/style.css           design (light and dark)
js/util.js              small helpers
js/store.js             browser storage, settings, backend client
js/llm.js               Gemini client, retry, JSON repair, Prompt Log
js/mock.js              demo-mode answers and the sample lecture
js/prompts/shared.js    pieces shared by all prompt versions
js/prompts/v1.js        midterm prompts (unchanged)
js/prompts/current.js   current prompts (v2) with changelog
js/pages/*.js           one file per section
js/main.js              start-up and navigation
js/vendor/              marked (MIT) and DOMPurify (Apache-2.0/MPL-2.0)
backend/                ASP.NET Core 8 server (SQLite + Gemini proxy)
docs/                   test protocol and video plan
```

## Use of AI in this project

We used AI assistants while building StudyMate, mainly to review code, suggest refactorings and check our English. The design decisions, the prompt designs, the tests and their evaluation are our own work, and we checked every suggestion before using it.
