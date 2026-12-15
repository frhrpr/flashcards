# Homework 2026-12-13 — Nowe mieszkanie (which verb group? refresher)

Sheet: `out/lessons/2026-12-13-homework-nowe-mieszkanie.pdf`, three pages:
glosses and story; eight questions; the two tables and twelve sentences to
build. Also `-opowiadanie.pdf` (the story alone). Built by
`out/lessons/_mieszkanie_sheet.py`. Listening episode 12, *Śniadanie*, goes
with it.

## Why this

The lesson (*Raz w miesiącu*) did not reach its grammar, so the *już/jeszcze*
exercise drafted for this homework was replaced: homework practises what was
taught, not what was not. Instead, a refresher on the three verb groups, last
drilled in *Nowy sąsiad* (2026-11-30). Same format as then: build the sentence
from bare words, table at the top. The teacher considered and declined a
question-and-answer variant (*— Słyszysz psa? — Tak, …*, switching ty → ja):
a new format is introduced in a lesson first, not in homework.

The verbs are his hard ones and last week's motion verbs: *odpowiadać,
słyszeć, chcieć, myć, jeździć (jeżdżę), chodzić, jechać (jedzie), pływać,
biegać*. Cases are the accusative only; the instrumental column was left off
the table.

The story still uses *już* and *jeszcze* naturally; it does not depend on the
untaught table.

## Story

Sven and Ewa have just moved in. The fridge works, but there is no water in
the bathroom and the TV is dead. The phone goes missing (*Może jest w
lodówce?* — it is in a bag of books). The old neighbour with the dog fixes
the water in a minute; he has no TV and does not miss it. In the evening
friends come and nobody needs the TV either. Next morning Ewa opens the
fridge and laughs. About 260 words.

The teacher corrected *Telefon nie jest w lodówce* to **Telefonu nie ma w
lodówce**: absence is *nie ma* + genitive, never *nie jest w*.

## Questions — answers

Options are shuffled by `listen.questions()`; the letters below are as printed.

1. *Dlaczego Sven nie może rano oglądać telewizji?* — b) *bo telewizor nie działa*
2. *Sven i Ewa mieszkają tutaj od niedzieli.* — b) *nieprawda* (since Saturday)
3. *Gdzie jest telefon Svena, kiedy go szuka?* — a) *w torbie*
4. *Dlaczego sąsiad codziennie wychodzi z domu?* — b) *bo jego pies musi iść do parku*
5. *Dlaczego w łazience nagle jest woda?* — c) *bo sąsiad wie, co robić*
6. *Dlaczego sąsiad nie ogląda telewizji?* — a) *bo nie ma telewizora*
7. *Wieczorem przyjaciele oglądają telewizję.* — b) *nieprawda*
8. *Gdzie jest telefon Svena w poniedziałek rano?* — a) *w lodówce*

## Exercise — build a sentence

| | prompt | answer | group (ty) | case |
| --- | --- | --- | --- | --- |
| ex. | my / pić / kawa | Pijemy kawę. | -esz | acc |
| 1 | ja / odpowiadać / na / pytanie | Odpowiadam na pytanie. | -asz | acc (no change) |
| 2 | ty / słyszeć / pies? | Słyszysz psa? | -ysz | acc, living |
| 3 | wy / chcieć / oglądać / film? | Chcecie oglądać film? | -esz | acc (no change) |
| 4 | dzieci / szybko / biegać | Dzieci szybko biegają. | -asz | — |
| 5 | ja / codziennie / jeździć / na / basen | Codziennie jeżdżę na basen. | -isz (*żdż*) | acc (no change) |
| 6 | oni / myć / samochód | Myją samochód. | -esz (*-yć* trap) | acc (no change) |
| 7 | wy / pływać / codziennie? | Pływacie codziennie? | -asz | — |
| 8 | my / chodzić / na / spacer | Chodzimy na spacer. | -isz | acc (no change) |
| 9 | Sven / jutro / jechać / nad / morze | Sven jutro jedzie nad morze. | -esz (*jadę/jedzie*) | acc (no change) |
| 10 | ty / oglądać / mecz? | Oglądasz mecz? | -asz | acc (no change) |
| 11 | Ewa / lubić / herbata | Ewa lubi herbatę. | -isz | acc |
| 12 | ja / pić / woda | Piję wodę. | -esz (*pij-*) | acc |

Four per group; every person appears (ja 1, 5, 12; ty 2, 10; on/ona 9, 11;
my 8; wy 3, 7; oni 4, 6). Accept the pronoun kept or dropped and any sensible
word order. Checked mechanically: no answer's verb form or changed noun
appears in the story or the questions.

## What to watch

- **5**: *jeżdżę*, last week's verb, against the plain *-isz* pattern.
- **6 and 12**: *-yć* and *-ić* verbs in the *-esz* group (*myją, piję*).
- **9**: *jedzie*; *jechać* goes *jadę, jedziesz … jadą*, explained out loud if he asks.
- **2**: *psa*, the living accusative with a vowel dropped.

## Checked

`tools/storycheck.py --user evert` on story, exercise and questions: every
word met or prioritised (*basen, biegać, nikt, telewizja* arriving within
days). `listen.questions()`: no copied answers.
