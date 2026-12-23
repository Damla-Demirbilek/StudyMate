# StudyMate

An AI study assistant for university students, built for **SE421 Prompt Engineering** (Üsküdar University, Fall 2026).

You upload a lecture once, and StudyMate turns it into summaries, a quiz, flashcards, concept explanations and a study plan. It also finds real academic papers and coaches you to write better prompts. Every prompt it sends follows the course's Five-Step Framework (Task, Role, Format, Context, Refinement), and every call is recorded in a Prompt Log.

**Team**

| Member | Student ID | Role |
|---|---|---|
| Elif Dalmış | 230201082 | Interface and user experience |
| Zeynep Selin Buyruk | 230201030 | AI integration, reliability and the C# backend |
| Damla Demirbilek | 220201044 | Prompt design and evaluation |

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

**Prompt Lab → Compare versions** runs v1 and v2 on the same lecture several times, alternating between the versions, and measures format compliance, page citations, invented page numbers, overlap with the slides, consistency between runs and JSON repairs. You can add your own 1–5 accuracy rating per answer. **Run the full test on this lecture** does all six lecture tools in one go and saves every comparison; it stops when the free daily API quota is used up and, when pressed again, skips the tools that are already done. The results download as CSV. See `docs/TESTING.md` for the test protocol.

## Results

We compared v1 and v2 on "Chapter 3: Transport Layer" from our Computer Networks course with `gemini-3.8-flash`, three runs per version. The raw data is in `docs/results/comparison-transport-layer.csv`.

| Task | Measure | v1 | v2 |
|---|---|---|---|
| Short summary | Runs within 120–150 words, one paragraph, exactly 3 bold concepts | 3 of 3 | 3 of 3 |
| Short summary | Page citations per summary | 0 | 11.3 |
| Short summary | Words also found in the slides | 70.5% | 70.6% |
| Short summary | Similarity between runs | 41.5% | 44.9% |
| Key points | Runs within 8–12 bullets, none over 25 words | 3 of 3 | 3 of 3 |
| Key points | Bullets with a page citation | 0% | 100% |
| Key points | Words also found in the slides | 75.4% | 78.3% |
| Key points | Similarity between runs | 47.8% | 40.5% |
| Both | Citations to pages not in the lecture | 0 | 0 |

Version 1 already met every format rule, so the gain of version 2 is verifiability: every key point names its slide page and none of the cited pages was invented. Consistency between runs did not clearly change. The free daily API quota ran out after 13 successful calls, so the quiz, flashcards and explainer could not be compared; the results are indicative, not general.

## Reliability

1. **Structured output:** JSON prompts send a Gemini `responseSchema`.
2. **Retry:** 429/500/503 errors are retried once, except a used-up daily quota, which stops the run.
3. **Self-repair:** if JSON still does not parse, the model is asked once to fix its own reply.
4. **Validation:** the app checks every result (answer indexes, duplicate options, cited pages, plan dates, daily budget, source ids) and writes what it fixed to the Prompt Log.
5. **Prompt-injection guard:** lecture text is wrapped in `<material>` tags and treated as data only.

## Run it

### Front end only (no install)

```bash
git clone https://github.com/Damla-Demirbilek/StudyMate.git
cd StudyMate
python -m http.server 8000      # or: npx serve .
```

Open <http://localhost:8000>. Without an API key the site runs in **demo mode** with sample answers about the sample lecture, which also works offline (marked and DOMPurify are bundled in `js/vendor`).

To use real AI: get a free key at <https://aistudio.google.com/apikey>, open **Settings**, paste it and press **Test connection**.

Find sources uses OpenAlex, which allows only a few searches a day without a key. For regular use, add a free OpenAlex key from <https://openalex.org/settings/api> under **Settings → OpenAlex API key**.

### With the C# backend (recommended on your own computer)

Needs the [.NET 8 SDK](https://dotnet.microsoft.com/download/dotnet/8.0).

```bash
cd StudyMate/backend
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
docs/                   test protocol and test results
```

## Use of AI in this project

We used Claude Opus 5.5 (Anthropic) as an AI assistant throughout the project: to help write and refactor code, to draft documentation and parts of the report, and to check the language. Working with it was also practice in what this course teaches, since every request to it was itself a prompt. We decided what to build, chose the prompt designs and the evaluation, ran the tests, and reviewed and edited everything it produced before using it.
