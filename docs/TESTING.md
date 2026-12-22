# How we test the prompts (v1 vs v2)

The goal is the before/after comparison promised in the midterm proposal: run the
midterm prompts (v1) and the current prompts (v2) on the same lecture files and
compare format, accuracy, consistency and how often the app had to correct the answer.

## Set-up (once)

- Settings → Model: `gemini-3.8-flash` (if you use another model, change it in the report too).
- Settings → Answer language: **English** (the "words also found in the slides" measure compares English words).
- Settings → About me: the same short line for everyone, e.g. "Fourth-year computer engineering student."

## Lecture files

Each of us takes **one lecture PDF from a course we are taking this term** (3 files in total).
Use PDFs with real text (you can select the words), 15–40 pages.

| # | File | Course | Pages | Tested by |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

## The test (about 15 minutes per lecture, mostly waiting)

1. Lectures → upload the PDF and type its course name in the table.
2. Prompt Lab → Compare versions.
3. Runs per version: **3**. Concept for "Explain": one key term of that lecture.
4. Press **Run the full test on this lecture** and keep the tab open until it says *Done*.
   It runs short summary, key points, exam-eve sheet, quiz, flashcards and the explainer,
   each with v1 and v2, and saves every comparison.
5. If many calls failed (rate limit), wait a few minutes and run it again.

When all three lectures are done, one person presses **Download CSV** (on the computer
where the tests ran; each browser keeps its own results) and **Prompt Log → Download log**.
If the tests ran on different computers, every one of you downloads the CSV.

## Manual accuracy check (10 minutes per lecture)

Swap lectures: check a lecture that someone else tested.
In Prompt Log, open the **Lecture Summarizer · short** and **Quiz Generator** entries marked
"comparison" for that lecture. For each answer, count the statements or questions that the
slides do **not** support. Write the numbers here:

| Lecture | v1 summaries: unsupported statements (run 1/2/3) | v2 summaries | v1 quiz: unsupported questions | v2 quiz |
|---|---|---|---|---|
| 1 | | | | |
| 2 | | | | |
| 3 | | | | |

Also note one short example of a mistake that v1 made and v2 did not (or the other way round).
It goes into the report.

## If v2 is worse somewhere

That is a valid result: do not hide it. It goes into the report as it is.

## Functional checks before submitting

- [ ] Upload a PDF, rename its course, switch lectures from the top bar
- [ ] Each tool works with a real key and in demo mode
- [ ] Quiz: keys 1–4, "retry the ones I missed"
- [ ] Flashcards: Space, K, A
- [ ] Planner: make a plan, tick tasks, catch up, export .ics and import it into Google Calendar
- [ ] Sources: high-relevance APA references copy correctly
- [ ] Backend: `dotnet run`, lectures survive a page reload, key not visible in the browser
- [ ] The GitHub Pages link opens in an incognito window
