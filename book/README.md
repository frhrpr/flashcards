# Books

Public-domain novels retold in simpler Polish (A2–B1), released part by part
on their own tile in the app. One folder per book; the folder name is the
book's id and prefixes its part ids (`dyzma-01a`).

```
book/<id>/book.json     title, author, year, source, and the parts in order
book/<id>/intro.txt     "About this book", in English, paragraphs
book/<id>/NNx.story.txt one part: text, --- pytania ---, --- lemmas ---
book/<id>/glossary.txt  headword | gloss, for every word with no approved card
book/<id>/notes.txt     part | word | context note, in English
book/<id>/phrases.txt   phrase | gloss: idioms glossed as a whole, book-wide
```

## Adding a part

1. Retell the next piece of the original into `NNx.story.txt`: about 500–700
   words, past tense, natural Polish, eight questions written to the Story
   questions rules in CLAUDE.md. Keep the original's names, and keep what is
   unpleasant in it. The teacher asked for that: the point is partly to see
   how people thought then.
   **Keep it plain.** Retell the original; do not add to it. The first
   revision of chapter 1 grew backstory and idioms the original had and the
   learner did not need (*mruknął*, *psie pieniądze*, *Pilnuj pan siebie*,
   *raut*). The teacher had them taken out again. Cut an idiom by default.
   Keep one only if it is useful or carries the original's character, and
   then list it in `phrases.txt`, so that a tap shows the whole phrase.
2. `python3 tools/storycheck.py book/<id>/NNx.story.txt --stub` for the lemma
   block, then fill it in. Run storycheck for the counts. It will report many
   new words, and that is expected here: the book is meant to be above the
   deck.
3. Add the part to `book.json`, and gloss its new headwords in `glossary.txt`.
   `python3 tools/reading.py --books-all > /dev/null` names any it lacks. A
   glossary entry wins over a card's gloss, so add one also where the card's
   sense is wrong for the book (`drogi` is "dear" in *Panie drogi*).
   **Modern Polish.** Read the draft as someone learning today's language.
   Replace dated words with current ones (*raut* → *przyjęcie*). Keep an old
   word only for a thing that has no modern name, or for character, and say
   so in its gloss or a note.
4. Notes: be liberal. History, culture, daily life, places, prices, manners:
   whatever is interesting. Readers can ignore them. Keep them factual, check
   the facts, no moral at the end, and name a prejudice as a prejudice.
5. `node tools/smoke.mjs` builds every part, approved or not.
6. Show the teacher the text, questions, glosses and any new notes. Only
   when they say yes, add the part id to `read/approved.txt`, run
   `python3 tools/reading.py`, and push. The teacher decides when parts are
   released.

Book words do not become cards (the teacher's decision, 2026-12-13). Progress is saved
under `reading` by part id, and `progress.py` lists the parts with the stories.
