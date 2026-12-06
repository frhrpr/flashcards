# Homework 2026-12-06 — Nad morzem (verbs of motion: all the forms)

Sheet: `out/lessons/2026-12-06-homework-nad-morzem.pdf`, three pages: glosses
and story; eight questions; the two conjugation tables and twelve sentences to
build. Also `-opowiadanie.pdf` (the story alone).

## Why this

This homework follows the *Zwykle, ale nie dzisiaj* lesson. The teacher asked
for **the full present tense of every verb** on the sheet, because they are
irregular: the lesson table showed only *ja* and *ty*.

## The tables

There are two tables, one per column of the lesson table: **one trip, one way**
(*iść, jechać, biec, lecieć, płynąć, nieść*) in gold, and **habit, or no one
way** (*chodzić, jeździć, biegać, latać, pływać, nosić*) in blue. Each has one
column per verb and a row per person.

The *ja* and *oni* rows are shaded. One note, inside the second table, says
why: *ja* and *oni* share a stem and the middle four share another (*idę, idą*
but *idziesz … idziecie*; *jeżdżę, jeżdżą* but *jeździsz*). That holds for
every verb except the three *-am* verbs, *biegać, latać, pływać*, which are
regular. It is the one pattern that makes the forms learnable rather than
twelve lists.

**If he asks:** *jadę* against *jedziesz*, and *niosę* against *niesiesz*, are
the same *a/o* before a hard consonant, *e* before a soft one, that turns up
across Polish. It is not worth more than that.

## Story

Every year Sven and Ewa go to the sea, usually by car. This year the car
doesn't work, so they take the train. At the sea Ewa runs on the beach and
swims every morning. Sven never swims: the water is cold and he is on
holiday. One day a little girl's ball floats away. Her father doesn't swim
and Ewa is off running, so Sven gets up, walks into the cold water, swims out
slowly and brings the ball back. Ewa arrives: "You swim?" "No, I don't swim,"
says Sven. "Today I'm swimming. That's different." The next morning he is
in the water again. Not because he swims now, but because the girl has two
balls today.

Sven's line is the lesson in one sentence: *Ja nie pływam. Ja dzisiaj płynę.*
Every pair is in the story with both members except running (only *biega*),
highlighted in gold and blue as on the lesson sheet. *lecieć*/*latać* is here as *leci samolot* and *ptaki latają*, which the
lesson story did not have.

**About 270 words, 6.0 words per sentence.** Five of the eight questions are
*dlaczego?*. No. 6 needs the story read closely (*płynie wolno*, so
*nieprawda*). No. 7 is the lesson's point. No. 8 is the joke.

**Word to guess** (unglossed): *dziewczynka*, from *dziewczyna*. After it goes
out, add it to `vocab.csv` as `queued`, with a tap gloss in `FUNCTION_GLOSS`.

**Prioritise on approval**: *torba*. *działać, kolacja, nosić, zwykle* are
already prioritised from the lesson.

## Exercise — choose the verb, build the sentence

Each of the twelve verbs is the answer once.

| | prompt | answer |
| --- | --- | --- |
| ex. | Ewa / teraz / (jechać \| jeździć) / do / praca | Ewa teraz jedzie do pracy. |
| 1 | ja / teraz / (iść \| chodzić) / do / sklep | Teraz idę do sklepu. |
| 2 | Sven / nigdy / nie / (iść \| chodzić) / do / kino | Sven nigdy nie chodzi do kina. |
| 3 | my / jutro / (jechać \| jeździć) / nad / jezioro | Jutro jedziemy nad jezioro. |
| 4 | wy / codziennie / (jechać \| jeździć) / do / praca / rower? | Codziennie jeździcie do pracy rowerem? |
| 5 | dlaczego / ty / teraz / (biec \| biegać)? | Dlaczego teraz biegniesz? |
| 6 | dzieci / zawsze / (biec \| biegać) / w / park | Dzieci zawsze biegają w parku. |
| 7 | dziadek i babcia / jutro / (lecieć \| latać) / do / Polska | Dziadek i babcia jutro lecą do Polski. |
| 8 | ty / zawsze / (lecieć \| latać) / samolot? | Zawsze latasz samolotem? |
| 9 | wy / teraz / (płynąć \| pływać) / do / Sven? | Teraz płyniecie do Svena? |
| 10 | my / zawsze / (płynąć \| pływać) / w / jezioro | Zawsze pływamy w jeziorze. |
| 11 | my / teraz / (nieść \| nosić) / stół / do / kuchnia | Teraz niesiemy stół do kuchni. |
| 12 | ja / zawsze / (nieść \| nosić) / czapka | Zawsze noszę czapkę. |

Every person appears. The answers lean on the forms the lesson did not use:
*jeździcie, biegniesz, lecą, płyniecie, niesiemy*. Checked mechanically: no
answer's verb form appears in the story or the questions. Accept the pronoun
kept or dropped, and any sensible word order.

## What to watch

- **6**: *dzieci* takes *oni*, so it is *biegają*.
- **3, 7**: *jutro* with the one-trip verb (*jedziemy, lecą*), the
  present used for a plan.
- **8**: *zawsze* + *samolotem* is still *latać*, not *lecieć*.
- **12**: *nosić* is to wear, as in the lesson.

## Checked

`tools/storycheck.py` on the story, exercise and questions: every word met
apart from *torba* (to prioritise), the four new verbs taught in the lesson
(*jeździć, biegać, latać, płynąć*, now `queued`) and *dziewczynka* marked to
guess. `listen.questions()`: no copied answers. The sheet takes its question
order from it.
