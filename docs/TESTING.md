# How we compared the prompt versions

The midterm prompts (v1, `js/prompts/v1.js`) and the current prompts (v2, `js/prompts/current.js`)
were compared on the same lecture with the **Prompt Lab → Compare versions** page.

## Set-up

- Model: `gemini-3.8-flash`, free tier
- Answer language: English (the "words also found in the slides" measure compares English words)
- Lecture: "Chapter 3: Transport Layer", Computer Networks course
- Three runs per version; v1 and v2 alternate, so a slow period of the API affects both equally

## Procedure

1. Upload the lecture PDF on the Lectures page.
2. Open Prompt Lab → Compare versions, set three runs per version.
3. Press **Run the full test on this lecture**. It runs short summary, key points, exam-eve sheet,
   quiz, flashcards and the explainer with both versions and saves every comparison.
4. Download the CSV.

## Measures

| Measure | What it shows |
|---|---|
| Format rules (length range, bullet count, paragraph, bold concepts, sections) | Whether the answer follows the requested format |
| Page citations and citations to pages not in the lecture | Whether points can be traced to a slide, and whether any page is invented |
| Words also found in the slides | Share of content words that also appear in the lecture; a rough signal for added content |
| Similarity between runs | Mean pairwise Jaccard similarity of the runs of one version |
| Usable items, JSON repairs | For quiz and flashcards: how much the app had to remove or repair |

## Outcome

The short summary and the key-point list were compared completely. The free daily API quota ran out
before the other tools could be compared (two attempts). The raw data is in
`results/comparison-transport-layer.csv`; the table and discussion are in the README and the report.
