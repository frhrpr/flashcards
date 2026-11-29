# Homework 2026-11-30 — Nowy sąsiad (which verb group? with accusative and instrumental)

Sheet: `out/lessons/2026-11-30-homework-sasiad.pdf`, three pages: glosses and
story; eight questions; the two tables and twelve sentences to build. Also
`-opowiadanie.pdf` (the story alone). Listening episode 7, *Jezioro*, goes
with it.

## Why this

This homework follows the *Lista* lesson and has the same task: choose the
verb group from the *ty* form, then put the noun in its case. The tables are
the lesson's, with one change. **The case table now names each case**
(*nominative, accusative, instrumental*) above its cue words. The teacher
asked for this on 2026-11-30, and it is now the rule for every sheet.

## Story

A new neighbour moves in upstairs and plays guitar and sings late every
night. On Saturday Ewa sends Sven to complain. The neighbour, Kuba, is so
friendly that Sven never mentions the noise. He gets coffee and cake, says he
likes music, and comes home with two tickets to Kuba's concert in the park.
Ewa says nothing, closes the window and goes to bed. Upstairs, Kuba is
playing again.

**299 words, 6.2 words per sentence.** Six of the eight questions are
*dlaczego?*. Question 4 (*why does Sven go?*) is an
inference: Ewa only looks at him.

Cases highlighted: accusative *gitarę, kawę, muzykę, Svena*; instrumental
*nad Svenem i Ewą, z mlekiem*. There is one instrumental after *nad* rather
than *z*, so the table's instrumental column says *z…, nad…*.

**Words to guess** (unglossed): *gitara, muzyka*. After it goes out, add both
to `vocab.csv` as `queued`. *koncert* was guessed in *Dwa bilety*.

**Prioritise on approval**: *młody, mieszkanie*.

## Exercise — build a sentence

| | prompt | answer | group (ty) | case |
| --- | --- | --- | --- | --- |
| ex. | ja / czekać / na / Ewa | Czekam na Ewę. | -asz | acc |
| 1 | wy / lubić / Ola? | Lubicie Olę? | -isz | acc |
| 2 | ja / myć / samochód | Myję samochód. | -esz (*-yć* trap) | acc (no change) |
| 3 | ty / oglądać / film / z / Adam | Oglądasz film z Adamem. | -asz | acc (no change), ins |
| 4 | oni / siedzieć / z / dziadek | Siedzą z dziadkiem. | -isz (*-eć*) | ins |
| 5 | my / chcieć / ciasto / z / czekolada | Chcemy ciasto z czekoladą. | -esz (*-eć*) | acc (no change), ins |
| 6 | ty / słyszeć / ptak? | Słyszysz ptaka? | -isz (*-eć*, *-y*) | acc, living |
| 7 | my / mieć / kot / i / ryba | Mamy kota i rybę. | -asz (*-eć* trap) | acc, living and ona |
| 8 | Sven / kupować / chleb / i / masło | Sven kupuje chleb i masło. | -esz (*-ować*) | acc (no change) |
| 9 | oni / pamiętać / babcia | Pamiętają babcię. | -asz | acc |
| 10 | ja / robić / kolacja / z / Ola | Robię kolację z Olą. | -isz | acc, ins |
| 11 | wy / pić / herbata / z / cytryna | Pijecie herbatę z cytryną. | -esz (*-ić* trap) | acc, ins |
| 12 | ja / śpiewać / z / siostra | Śpiewam z siostrą. | -asz | ins |

There are four per group, and every person appears. Checked mechanically:
no answer's verb form or changed noun appears in the story or the questions.
*mamy* and *z Ewą* were in the story, so the story says *ja mam* and item 3
uses Adam.

## Listening — episode 7, Jezioro

`lessons/2026-11-30-sluchanie-07-jezioro.story.txt` →
`listen/07-jezioro.mp3`, one take, 1:02. At the level of episode 6, and
linear. On a warm Saturday Marek and Ania cycle to the lake. The cat stays
home, because it doesn't like bikes. Ania swims. Marek thinks the water is
too cold, so he reads and plays football with the children. The birds want
the cheese, but Ania says it is for the cat. At home the hungry cat gets the
cheese.

132 words. Eight questions, three options each, four *dlaczego?*. Each is
answered by one sentence. **Prioritise on approval**: *długi* (*długo
pływa*). *pływać* is already prioritised from *Lista*.

## Checked

`tools/storycheck.py` on both files, including the exercise and questions.
Every word is met apart from the bank words above and the guess words.
