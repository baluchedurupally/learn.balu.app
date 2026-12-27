# Band by Band: English and IELTS training

Live at https://learn.balu.app/ielts/

A static course for phone, tablet and computer. No build step, no accounts, no tracking.

- 22 grammar lessons (220 rules) with quizzes
- 300 words from A1 to C2, word ladders, and phrases for 12 IELTS topics
- Listening, Reading, Writing and Speaking practice with explained answers
- Works offline after the first visit. Progress is saved in the browser.

## Change the content

| File | What it holds |
| --- | --- |
| `data/grammar.js` | Lessons, rules and quizzes, one per line, fields split by `|` |
| `data/words.js` | Word lists, ladders, topics and the sentence slider |
| `data/ielts.js` | Practice tasks, model answers, level check and study route |

Rules 1 to 200 follow the topics and numbering of a "200 English Grammar Rules" checklist. The explanations, examples and quizzes are original. Rules 201 to 220 are extra.

Run it locally with `python3 -m http.server` from this folder.

The font is a renamed subset of Andika (SIL Open Font License, see `fonts/OFL.txt`).
