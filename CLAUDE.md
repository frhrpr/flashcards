# Polish vocab flashcards

Spaced-repetition vocab trainer for one adult student — Evert, 40s, A1/A2
Polish. Repo: github.com/frhrpr/flashcards, served at
https://frhrpr.github.io/flashcards/

Two modes, one site, one Firestore document per student: **vocab**
flashcards and **ear training** on minimal pairs. The ear trainer was a
separate repo (`~/projects/Polish`, "sibilants") until 2026-08-18 and was
merged in here; that repo is archived and its `CLAUDE.md` now points at
this one.

**The user does everything through Claude.** He does not edit these files by
hand and should not be told to. He supplies words after a lesson, approves
sentences and image prompts, and drops generated images into a folder;
Claude does the rest, including running the tools and pushing.

## Layout

```
index.html          the whole app — one file, no build step, served by Pages
deck/notes.json     card content, fetched by the app at load
deck/vocab.csv      every word he has met, whether or not it has a card
deck/frequency.csv  top-500 written-corpus list — half-blind, see below
lessons/*.md        one per lesson: story, new words, questions asked
media/audio/*.mp3   generated once and committed, never fetched per review
media/img/*.webp    one image per note, 800px, generated
media/manifest.json provenance for every media file — source, licence, checks
media/ATTRIBUTION.md generated from the manifest; do not edit
ear/takes/          the original recordings, one file per session — not regenerable
ear/raw/*/          per-word clips cut out of those — regenerable
ear/audio/*/        trimmed and levelled mp3s — generated, do not edit
ear/manifest.json   which clips exist for which word — generated
tools/validate.py   run after every change; exits non-zero if unshippable
tools/smoke.mjs     renders every card face AND every ear trial in node
tools/audio.py      Commons recordings for words, TTS for sentences
tools/images.py     generate / fetch / assign images, and --check them
tools/review.py     builds the approval page; records approvals
tools/progress.py   how the student is getting on; reads Firestore over REST
tools/withdraw.py   takes a word out of rotation, with a reason and a date
tools/speaking.py   say-it-he-translates sheet; every word checked against
                    what he has met, not against the deck
tools/storycheck.py checks a draft story against what he has actually met
tools/earquiz.py    say-it-he-guesses sheet of every ear word, worst set first
tools/deckio.py     shared loading, saving, attribution, out_dir (not runnable)
tools/ear_split.py  cuts one long take into ear/raw/<word>/; prints the read-aloud sheet
tools/ear_build.py  ear/raw → ear/audio + ear/manifest.json (trim, level, encode)
tools/listen.py     listening episodes: story file → listen/<slug>.mp3 + listen/episodes.json
tools/reading.py    reading stories: story files → read/stories.json
listen/             episode mp3s and episodes.json — generated, do not edit
read/stories.json   reading stories for the app — generated, do not edit
read/books.json     book parts for the app — generated, do not edit
book/<id>/          a novel retold in parts: see book/README.md
out/                sheets, PDFs, review/progress pages, image inbox — gitignored
```

The app has deliberately **no build pipeline**. Tools under `tools/` generate
data; they do not build the app. Keep `index.html` a single static file.

### notes.json

```jsonc
{ "id": "kot",              // == a note_id in vocab.csv, [a-z0-9_]+
  "word": "kot", "gloss": "cat", "pos": "noun", "ipa": "kɔt",
  "note": null,             // English, short, only when it earns its place
  "back_note": "the plural is uszy, not ucha",  // optional; backs only, see below
  "parts": "na + prawda (truth): 'in truth'",  // optional; how the word is built
  "image": "media/img/kot.webp",  // omit the key until the file exists
  "image_alt": "a cat",           // required whenever image is set
  "audio": "media/audio/kot.mp3", // omit the key until the file exists
  "sentence": {
    "pl": "Mały kot pije mleko.", "en": "The little cat is drinking milk.",
    "gap": "Mały ___ pije mleko.",  // gap + answer must rebuild pl exactly
    "answer": "kot",                // the form as it appears in the sentence
    "answer_lemma": "kot",          // the headword it belongs to
    "audio": "media/audio/kot__sentence.mp3" },
  "cards": ["recognition", "production", "listening"],
  "reviewed": false }       // true once a human has read the Polish
```

Media keys are **absent until the file exists**. A path that is set but
missing is an error; a missing key is only a to-do. The deck therefore stays
shippable, and `validate.py` still reports what is outstanding.

`vocab.csv` columns: `word, note_id, pos, flashcard, status, source, added,
notes`. `status` is `queued` → `known` → `carded`.

## Key decisions — don't relitigate without reason

- **Firebase Firestore**, chosen for *low hassle*, not for "control" — an
  earlier framing that was explicitly abandoned. Don't suggest Supabase
  (free tier pauses projects after 7 days idle) or a hand-rolled Cloudflare
  Worker unless asked. Firebase needs zero server code, just the CDN SDK.
- **One Firestore document per student**, holding all card states plus a
  review log. No per-card documents, no separate collections.
- **No login screen.** Identity is a long random id in the URL (`?u=...`),
  read from the URL or localStorage, generated via `history.replaceState`
  if absent. Explicitly *not* security — anyone with the link can read and
  write that student's progress. Fine for flashcard state.
- Firestore rule is deliberately wide open within one collection:
  `match /progress/{docId} { allow read, write: if true; }`
- **SM-2-lite, two grades** (Again / Good) — not Anki's four. Ease starts
  at 2.5 and floors at 1.3. Intervals 1 day, 6 days, then `ivl * ease`;
  after a miss 1, 3, 6, then `ivl * ease` (see below). No
  sub-day learning steps across days. Within a session, a missed card comes
  back twice — see the next point.
- **A miss is relearned in the session: three cards on, then ten on.**
  `requeue()` in `index.html`, since 2026-11-18. The old single retry three
  cards later was passed 81% of the time and the card failed the next day
  36–42% of the time, against 7% for a never-missed card; half his misses in
  the month before were a card also missed the day before, and only 28 of 213
  followed a gap over 10 days. He had said the hard cards "are too difficult
  when they come" — the data put that on the day after a miss, not on long
  intervals, where lapsed cards were 96% right after three weeks.

  **Only the first correct answer after a miss is a review.** The answers up
  to it are scheduled and logged as before; the ten-cards-on check is practice
  and touches neither state nor log. A second scheduled Good would jump reps
  1 → 2, six days out, inside one sitting. It also keeps the log comparable:
  **next-day accuracy on missed cards (58–64% before) is the number to check
  this against**, from the first answer per card per day.

  **Never back-to-back:** if fewer than two other cards are left to put
  between, the repeat is dropped — the user's rule, so a Good is never
  followed by the same card at the end of a session. The card is due tomorrow
  anyway.
- **After a miss the ladder is 1, 3, 6 days, not 1, 6** — same day,
  2026-11-18. Lapsed cards passed the 6-day review only ~81% of the time,
  against 96% for never-missed ones; about five extra reviews a day. It is
  **derived, not stored**: "ease below 2.5 and fewer than three correct since"
  is exactly "climbing back from a miss", because a lapse always cuts ease and
  zeroes reps. So no field on card state, cards already on the old ladder
  joined the new one on the day, and deleting it later leaves nothing behind.
  Measured separately from the in-session change: that one moves the
  day-after review, this one the review after it.
- **Ease recovers, but only when earned.** A lapse costs 0.2; a correct
  answer returns 0.15, and only from the third consecutive one — which is
  also where ease starts affecting the interval. Ten correct answers in a row
  climb from the floor back to 2.5. Ease used to fall only, so a word failed
  during one bad fortnight stayed on short intervals permanently, long after
  it was learned. With two grades there is no "Easy" button, so recovery has
  to be inferred from a streak.
- **Writes are deltas.** `updateDoc` with a field path for the one card that
  changed plus `arrayUnion` on the log. The old `setDoc` re-uploaded every
  card state and the whole log on every grade — hundreds of KB per button
  press once the log is long, felt on mobile long before the 1 MiB document
  ceiling matters. First run still needs `setDoc`; `updateDoc` requires an
  existing document.
- **State is keyed `${noteId}__${cardType}`**, so card types can be added
  without migrating live progress. Legacy bare-note-id state is folded in on
  load. Three types exist. Cloze was built and removed: its only unique
  contribution was drilling the *inflected* form, which is the morphology
  this tool deliberately does not teach.
  What each side shows is declared in `LAYOUT` in `index.html` — a front
  never carries anything that would give its own answer away, which is why
  production withholds the audio and IPA as well as the word.
- **`recognition` is what the user calls "comprehension".** Kept as-is: the
  id is a live Firestore field path, and renaming it would migrate real
  progress for a cosmetic gain.
- **Siblings are buried.** Answering one card of a note drops its other
  cards from today's queue, and the daily new-card budget takes at most one
  card per note. Without this he passes the second and third on ten-second
  recall rather than on knowing the word, and the scheduler believes it.
- **Staged unlock, per type.** `UNLOCK_REPS` maps each gated type to the
  number of consecutive correct answers the *recognition* card must have:
  `production` at 2, which lands the day after the word is introduced, and
  `listening` at 3, about a week in. Listening is pushed back deliberately:
  reading leaves him the spelling to lean on and the recording leaves him
  nothing. The gate governs *introducing* only: a card that already has state
  stays in rotation, so a later lapse on recognition cannot yank away work
  under way.

  **It counts reps, and that replaced a real bug.** The thresholds were
  `ivl >= 6` and `ivl >= 15`, on the reasoning that a clean card runs 1, 6,
  15, 38. But only a card at the full 2.5 ease lands on exactly 15: one that
  has ever lapsed computes `round(6 * 2.35) = 14` and misses, so listening
  waited a whole extra step — 33 days instead of 15. On 2026-09-09 six cards
  were stuck there and they were the six that needed it most: `być`,
  `chcieć`, `wiedzieć`, `iść`, `płacić`, `ręka`. Switching to reps changed
  those six and nothing else, checked against his live document first.

  The lesson generalises: **do not express a "how well is this going" test as
  an interval.** The interval is a product of ease and history and lands
  wherever it lands; reps say what was meant. `RETIRE_IVL` is the deliberate
  exception, because there the question really is about elapsed time.
- **`note_id` must match `[a-z0-9_]+`** — it is used as a Firestore field
  path, where diacritics would need backtick quoting. `słońce` → `slonce`,
  `śmiać się` → `smiac_sie`.
- **Due dates are jittered by 5%, and intervals are not.** `fuzzDays` in
  `index.html` shifts the day a card comes back by up to `max(1, 5% of ivl)`,
  derived from a hash of the card key and its state.

  Nothing in the scheduler was random before this. Two cards answered
  correctly on the same day had byte-identical intervals from then on, so a
  batch marched in lockstep for ever: measured 2026-09-09, all 8 cards
  introduced on 31 August were due on one day, and 10 of the 13 from
  5 September. His next three weeks read 0, 12, 23, 2, 15, 3, 7, 8 …

  That is two problems, and the second is the worse one. The load arrives in
  spikes — but also **a cohort carded together stays together**, which is the
  interference that took `często` to the ease floor. Jitter is the mechanical
  half of the two-at-a-time rule under `withdraw.py`.

  **The due date moves; the interval does not.** `ivl` is read directly by
  `RETIRE_IVL`, by the maturity buckets in `progress.py`, and — until the same
  day this was written — by the unlock gate. Fuzzing it would drag cards
  across those boundaries for no reason. Moving only the day leaves them all
  exact, and it still compounds, because he answers on the jittered day and
  the next interval counts from there: a cohort's spread is a random walk
  rather than a fixed offset.

  **5%, floor one day**, measured rather than guessed. Over a cohort of nine
  followed for 400 days the worst single day falls from 6.6 cards to 4.7; 10%
  gives 4.6 and 25% gives 4.2, so almost all of it is bought by the first 5%
  and the rest only distorts the schedule. Intervals under 6 are left alone —
  reps 1 always means "tomorrow" and there is nothing to spread.

  Derived from the card rather than `Math.random`, so it is a pure function of
  state and `smoke.mjs` can test it. The scheduler is now sliced into smoke
  for that reason.

- **`smoke.mjs` runs the real maturity gate, not a stub.** It used to define
  `const unlocked = () => true`, because the real one sat outside every slice.
  That left extra study's use of the gate untested — and a card offered before
  its recognition card is solid is not a visible failure, it just looks like a
  hard card. The gate, `cardKey`/`noteOf`/`typeOf` and `typesFor` are sliced in
  now and the stubs are gone. `TEST_MODE` is therefore **false** in smoke,
  because `unlocked` opens with `if (TEST_MODE) return true` and leaving it on
  would stub the gate out under another name; `TEST_MODE` appears nowhere else
  inside any slice, so nothing else moved.

  One trap worth knowing: the stubs block is a template literal, so a backtick
  in a comment inside it ends the string and the error points at the wrong
  line entirely.

- **Order is shuffled, seeded on the day plus the user id.** Due date still
  dominates; the shuffle only breaks ties and orders the new-card pool. The
  seed makes a mid-session reload stable rather than reshuffling under him,
  while every day differs. Without it the sequence was identical every
  session and new words arrived in file order, so notes at the end of the
  file would never be introduced.
- **Any user id starting `test` never writes, and skips the maturity gate**
  so every card type is visible at once. A scratch session is for looking at
  the app, not for learning; waiting a week to see a production card would
  defeat it. A banner says so, and progress dies on reload — that is the
  point. Nothing to corrupt, since these sessions never save.
- **`?u=<id>&peek` shows a student's deck without touching it.** Built after
  a scratch `?u=test` session turned out to be a poor preview: it never
  writes, so no card ever has state, so nothing is ever *due* and the app is
  permanently on day one. The "just reviews" link was invisible there, which
  is how this came up.

  The alternative considered was seeding test mode with synthetic card
  states. Rejected: that is a second, fake reality to keep in step with the
  real one, and it would drift. A peek shows the truth and has nothing to
  maintain.

  It differs from test mode in two ways beyond the data. It does **not**
  write `localStorage` — otherwise opening a student's link to check on him
  would silently make the teacher's own browser that student — and it does
  **not** skip the maturity gate, because a preview that lied about the gate
  would be worthless.

  Safety is structural rather than promised. Both modes set `READ_ONLY`, and
  every write in `index.html` goes through a single `write` object whose two
  members are stubs when `READ_ONLY` is set. `setDoc` and `updateDoc` are
  named in exactly two places: the import, and that one binding. A peek
  points at real progress, so "nothing can write" has to be a property of
  the plumbing, not a rule each caller remembers.
- **The closing screen sells coming back, not completeness.** Order is:
  you are finished, well done, come back on this day. Locked cards are last,
  small and grey, with a line saying there is nothing to do about them — a
  count he cannot act on reads as a backlog and discourages.
- **Intake is a total in cards, with a reservation for words inside it** —
  `NEW_CARDS_PER_DAY = 10`, `NEW_WORDS_PER_DAY = 3`. Two numbers answering two
  questions: cards are what cost minutes, words are what a lesson teaches.
  New words are taken in a first pass and siblings get whatever is left, so an
  unlocking backlog can never crowd vocabulary out — the failure this budget
  has always existed to prevent. The first ever session gets 10 flat, because
  nothing can be unlocked yet and finishing after two cards reads as broken.
  All counted from `introduced` stamps on card state, so the numbers survive a
  reload and a second device.

  **Ten, because the sibling arrival rate is not a free parameter.** A word
  note carries 1.99 siblings (measured over the deck: 830 cards, 278 word
  notes, four with no production card), so three words a day generate six
  sibling cards a day for ever, and the steady state is nine cards a day
  whatever you set. The previous design gave siblings a separate pool of five —
  *below* the arrival rate — so one card a day was deferred permanently rather
  than smoothed. By 2026-09-09 that had piled up 43 unlocked-but-never-shown
  cards, 32 of them listening, and the simulation had it reaching 302 within a
  year. **A queue served at its arrival rate never empties.** Ten leaves enough
  headroom to absorb a lump and drain what is behind: simulated from his real
  position it holds flat at ~26 in flight instead of growing, and 11 buys
  nothing further.

  The cost is real and was accepted deliberately: his true intake goes from
  eight cards a day to nine, which moves the one-year load from ~13.8 to
  ~16.7 min/day. The lever for spending less is `NEW_WORDS_PER_DAY`, not the
  sibling headroom — cutting the headroom only hides the shortfall again.
- **A profile can choose its own new-words-per-day: ⚙ Settings, 1 to 5.**
  Added 2026-12-02, when a friend of the teacher's started using the site;
  shown to every profile, Evert's included, by the teacher's choice. Stored as
  `settings: {newWords, at}` on the learner's own document, so it follows them
  across devices and touches nobody else. `NEW_WORDS_PER_DAY` stays as the
  default, and `progress.py` reports a profile's own rate and when it changed.

  **Only the word rate is offered, and the card total follows it**:
  `cardsForWords(w) = 10 + 3 * (w - 3)`, three cards a word plus the same one
  of headroom that ten is to three. Exposing the card total on its own would
  make the backlog described in the intake point above one tap away. Scheduling,
  relearning and retirement are not settings: they were measured, and a knob
  on them would mostly let someone make them worse. Other candidates were
  discussed (card types on/off, ear training on/off, IPA) and deliberately
  left out for now.

  The budgets are worked out once at load, so Save reloads the page. A test
  or peek session shows the sheet with its buttons disabled.

- **Conjugation drills are notes with `kind: "form"`.** `być` and `mieć` are
  his worst cards precisely because the deck teaches a headword he will never
  utter — he says *jestem*, *jest*, *są*. Each form is therefore its own note
  (`byc_jestem`, `miec_mam`, …) carrying one `form` card: a gapped sentence
  with the verb cued in brackets, plus its own image and audio.

  They are notes rather than a nested array *because* each needs its own
  media — that way `audio.py`, `images.py`, `review.py` and `smoke.mjs` work
  unchanged. They never enter `vocab.csv`: `jestem` is a form of `być`, not a
  word learned, so the word count stays honest and `validate.py` skips the
  cross-check for them.

  Two rules differ from ordinary notes. They are **not buried** — knowing
  `jest` gives away nothing about `jestem`, so when several do fall on the
  same day the contrast is welcome. And they are **gated on the parent verb's**
  recognition card, having none of their own.

  They draw on the *sibling* allowance, not the daily word budget: a form was
  already taught in the lesson, so it is not new vocabulary. An earlier
  version introduced a whole paradigm at once, exempt from both budgets; that
  was removed as unnecessary for the same reason.

  This is a deliberate, bounded exception to the no-morphology rule. It
  applies to two irregular verbs whose forms *are* the vocabulary. Do not let
  it grow into declension tables.

  **Extended on 2026-10-11 to the grammar taught in lessons, still
  bounded.** The user asked for gap-sentence cards on the rules the lessons
  introduce, and the same shape fits unchanged: the cue is the parent word,
  the answer is the form. The bound is **a handful per rule, not a
  paradigm**: four accusative cards (one per row of the lesson table: `kawę`,
  `kota`, `chleb`, `mleko`), four adjective-agreement cards and four for the
  -am verbs, one person each. The job is to practise *choosing* the ending,
  so the set deliberately includes forms identical to their cue (`chleb`,
  `mleko`, `mały`). Without those, every card changes the word, and he would
  learn that it always changes. A new rule gets its own handful when it is
  taught; a rule never gets a card per noun or per person.
  Their pictures are generated fresh rather than reused from the parent, at
  the user's request.
- **`priority: true` on a note pulls it out of the bank first.** For the
  words from a lesson, so the story he has just been told is what turns up
  next rather than whatever the day's shuffle happened to surface.

  Deliberately narrow. It reorders the bank of not-yet-seen cards and nothing
  else: **reviews are untouched** — there is no priority among due cards and
  should not be — the daily budgets are untouched, and it does **not** bypass
  the maturity gate. A prioritised production card still waits for its
  recognition card, or "priority" would come to mean "three cards for a word
  he met yesterday", which is what burying and gating exist to prevent.

  A boolean rather than a rank: the sort is stable, so the day's shuffle
  survives within each band and the prioritised words still arrive in a
  different order each day.

  Nothing needs cleaning up afterwards — priority only affects cards with no
  state, so the flag goes inert the moment the word is introduced.
  `validate.py` lists the marked notes anyway, because a flag nobody can see
  is one nobody clears, and "prioritised" would drift into meaning
  "everything".

- **A word can be withdrawn from rotation — `tools/withdraw.py`.** It deletes
  that note's card states, so the word returns to the bank as unseen and is
  reintroduced later by the ordinary shuffle. The review log is never touched:
  what he answered, he answered, and the streak, the day counts and the
  accuracy must not move because of a scheduling decision.

  It exists because a word is sometimes not hard, it is *competing*. Six
  frequency adverbs were carded and prioritised together on 2026-08-29 and
  arrived within days of each other; `często` fell to the ease floor at 1 of 8
  and `czasami` and `zawsze` to 1.70, while `lubić`, `ulica`, `karta` and
  `samochód` — introduced the same week but unrelated to each other — sat at
  2.5 on clean `vvv`. Nothing about `często` is difficult. It had five rivals.

  **So do not card a semantic set in one batch.** Two at a time, with the
  extremes first: `zawsze`/`nigdy` are easy to separate and give the middle of
  the scale something to hang on. Colours, days and numbers got away with it
  because their members are not confusable; near-synonyms are not.

  A withdrawal is a teaching decision, so it carries a date and a reason in
  `withdrawn: {"<noteId>": {at, why}}` on the student's document, and `--why`
  is required. `progress.py` lists what is out and **ignores log entries older
  than a withdrawal** when working out which cards are failing — otherwise a
  word's abandoned run follows it back and it looks broken on the day it
  returns. Dry run by default; deleting card state is not reversible.

- **Cards retire at 180 days — `RETIRE_IVL` in `index.html`.** A card whose
  interval reaches it leaves rotation for good and is never shown again.

  It is needed because intervals grow but the deck grows too, and the deck
  wins. `ivl * ease` is unbounded — a clean card runs 1, 6, 15, 38, 95, 238,
  595 days — so each card's cost decays, just not fast enough to offset a word
  a day arriving behind it. Simulated against his real numbers (calibrated at
  day 44: 48 answers / 100 words / 246 cards against an actual 55 / 113 / 247),
  three words a day with no retirement reaches 13 minutes at one year and 20 at
  five and is still climbing. With retirement it flattens at about 15.

  **180 rather than a rounder number because the thresholds are not
  continuous.** The interval ladder means every threshold from 96 to 238 days
  retires a card at the identical moment — the sixth consecutive correct
  answer, about eight months in. 120 and 180 are the same rule; 365 sits in the
  next band and costs a quarter more reviews per card for one extra look every
  twenty months. Say which *band* you mean, not which number.

  **Derived, never stored.** There is no flag on card state, no migration and
  no write: moving the constant brings cards back or sends them away on the
  next load. A stored flag would make a number chosen by simulation
  irreversible. `progress.py` parses the constant out of `index.html` for the
  same reason `intake_rate()` does, and lists what has retired and what is one
  answer away — retirement is a claim rather than an observation, so the last
  look at a card before it goes is the only look there will be.

  The honest consequence: a retired card is never shown, so its interval never
  changes, so nothing can un-retire it. If the claim turns out to be wrong the
  evidence will be indirect — a retired word failing inside another card's
  sentence — and the remedy is to lower the constant or withdraw the note.

  Nothing was affected when this shipped: his longest interval was 38 days, so
  the first retirements land around January 2027.

  It is `cardRetired`, not `retired`: the ear trainer already owns that name
  for pair retirement, `index.html` is one module scope shared by both halves,
  and the duplicate is a `SyntaxError` that kills the whole page on load.
  `smoke.mjs` caught it, and now checks that no top-level function name is
  declared twice.

- **A "just reviews" session exists, and is deliberately a lesser option.**
  A small grey link under the Vocab tile, not a third mode: it drops `fresh`
  and runs the due cards alone, for a tired or busy evening. Skipping creates
  no debt — the budget is counted from `introduced` stamps, so tomorrow is
  three again rather than six; a bad day must not buy a punishing one.

  Offered only when there is both something due and something new to skip,
  or it is an empty session or identical to the full one.

  **On a catch-up night the link stops being quiet.** When the session is at
  least `CATCHUP_RATIO` (1.5) times his own median evening, the landing says
  so in a sentence and the link is coloured instead of grey. Measured against
  **his own median rather than a fixed count**, because the right number moves
  as the deck grows — 40 cards was a heavy night in August and is an ordinary
  one now. Counted in distinct cards over his last 14 active days, excluding
  today and excluding ear trials, with no opinion at all under five days of
  history.

  1.5 was calibrated on his real log: it fires on 9 of 37 sessions and catches
  both genuine catch-ups, including 18 September (66 cards against a median of
  41). 1.75 would have missed that one; 1.3 fires on 16 of 37, and a link that
  shouts most nights is one he stops reading.

  **Be honest about what it buys.** On a catch-up night the backlog is reviews,
  so dropping the ten new cards saves barely a minute. The point is that the
  deck does not grow while he is behind, and that the hardest cards in the
  session — the new ones — are not added to a tired evening. The wording says
  that rather than promising a short session.

  It records `done: {"<day>": ["vocab-light"]}` rather than `"vocab"`, for
  one reason: without it the escape hatch is a trapdoor. Taken most evenings
  it would silently stop the deck growing while the streak, the review counts
  and the accuracy all still looked healthy. `progress.py` reports
  reviews-only days in the attendance table and counts them over the last
  fortnight. `vocabPending` reads the marker rather than the queue, because
  after a light session the new cards are still sitting in `fresh` and a
  reload would otherwise re-offer them.
- **A note can drop a card type when that type is unanswerable.** `chodzić`
  and `iść` are both "to go"; `siadać` and `siedzieć` are both about sitting.
  Shown the English and asked for the Polish there are two right answers and
  only one is marked correct, so those four notes carry no `production` card.
  The distinction is real Polish and is taught in the `note` field and in
  lessons — it is just not something a flashcard can grade. Check
  `deck/notes.json` glosses for collisions before adding a word.

  **The same applies to a word with no stable English cue.** `już` is
  "already" in one sentence and "right away" in the next (`Już idę!`), and
  English "already" is often not `już` at all — so it has recognition and
  listening only (2026-10-24, the user's call). `chyba` went the same way the
  same day: "probably" is *prawdopodobnie* and "I think" is *myślę*. The test: would the English
  gloss alone make a fair production front? Particles and discourse words
  often fail it even when they have no rival in the deck.

  **Standing rule (asked 2026-10-24): every word proposed for carding is put
  to that test, and the proposal says which card types each word gets.** Not
  a footnote for the odd case — a line per batch, naming any word that loses
  production and why.

  **Amended 2026-12-04: a shared English gloss no longer costs a word its
  production card.** The teacher's reasoning: he is Dutch, English is not
  the language he thinks in, and two Polish words meaning the same in English
  is not a problem in itself. Separate them with the gloss instead, e.g.
  `zgubić` "to lose (something)" beside `przegrać` "to lose (a game)". A
  bracket, the picture and the sentence on the front all do that job. Where
  Dutch makes the distinction (*kennen*/*weten*, *gaan zitten*/*zitten*), it
  is solved outright. The four notes above that lost production to a shared
  gloss are reconsidered one at a time, not restored wholesale. The
  no-stable-cue test (`już`, `chyba`) is a different failure and still
  stands.

  **Do not drop production because a card is hard.** A low production score
  on a fair cue (`włączyć`, `wysoki`, `ciężki`) is memory or interference,
  and removing the card only hides it. The question is whether the front is
  answerable, never whether he is answering it.
- **`parts` says how a word is built, on the back of every card only.**
  `naprawdę` is *na + prawda*, `wychodzić` is *wy- (out) + chodzić*. Added
  2026-10-24 at the user's suggestion. It is a separate field rather than
  part of `note` because `note` sits on the production front, and parts
  would give the game away on any front: the meaning on recognition, the
  word on production, the spelling on listening. `smoke.mjs` asserts it is
  on no front and on every back.

  Only where the split is transparent and the parts are words he knows or
  can take in at a glance. A strained etymology is worse than none. Prefixes
  are where it pays most, because they are a system: once *wy-* means out,
  *wynosić* comes nearly free.
- **Grammar words don't get cards.** `deck/vocab.csv` marks prepositions,
  conjunctions and similar `flashcard: no`. They still count as known and
  stay in the sentence allowlist — `na` is learned through the case it
  governs, not from a card saying "na = on".

## Listening episodes

Added 2026-10-21. Short stories read by TTS, about a minute each, with
multiple-choice questions, on a **Listening** page in the app. Its labels
are English like the rest of the app; the stories and questions are Polish. The skill is
following spoken Polish at all, so the vocabulary is deliberately easy (only
words he knows well) and the sentences short; difficulty comes from the
audio, not the words.

- **Every lesson and every homework comes with a new listening episode.**
  The teacher's standing rule, 2026-12-10, after the 2026-12-06 lesson went
  out without one and nobody noticed. Draft it alongside the homework,
  unasked, and show both together. Not "if there is time", and not only when
  the teacher remembers to ask.
- **Source is a story file**, `lessons/<date>-sluchanie-<NN>-<slug>.story.txt`:
  paragraphs, then `--- pytania ---` with one question per line
  (`Co pije Marek rano? | wodę | *kawę | lody`, star on the answer), then the
  lemma block. Questions sit before the lemmas so **storycheck covers their
  words too**. `tools/listen.py <story> --go` makes the mp3 and regenerates
  `listen/episodes.json`; the list is never edited by hand.
- **How the audio is made, all decided by ear** — see the docstring of
  `tools/listen.py`. In short: voice River, not Antoni (aggressive over a
  minute), pinned to Polish. **One take of the whole story**, then the pause
  after each sentence lengthened to 0.7 s / 1.5 s using the per-character
  timestamps the API returns. Before 2026-10-25 it was one request per
  sentence with silence between (because a paragraph read in one go ran its
  first sentences together); that sounded stitched — tone reset, in-breaths
  at every join, and stray end-of-take blips — and the teacher chose the
  single take. `--per-sentence` still exists.
  **`--voice <name>` reads an episode in another voice** (2026-12-02), and
  `listen/voices.json` remembers it per episode, so a later retake keeps it.
  Episodes 1–11 are River. Changing a finished episode's voice needs
  `--retake`. **From episode 12 on, vary the voice** (asked 2026-12-10):
  not River every time, and not the same voice twice in a row. Pick from
  `SENTENCE_POOL` in `audio.py`, and say which voice was used when the
  episode is shown. A voice nobody has heard read a whole minute yet gets
  extra attention when the teacher listens (Antoni was dropped for sounding
  aggressive over a minute). Per-character voices in dialogue are not built: a take per
  speaker would bring back the stitched sound the single take replaced.
- **Own cast: Marek, Ania and their cat.** Not Sven and Ewa. A foreign name
  makes the model switch to English even when pinned to Polish — "Swen" got
  an English W. Reading stories keep their cast; a name on paper is harmless.
- **A "Words you may not know" box sits under the player** (2026-12-10, the
  teacher's idea). `listen.py` writes every headword of the story into
  `episodes.json` with its gloss (from the card, else `FUNCTION_GLOSS`), and
  the card id when the card is approved. Grammar words and names are left
  out. The app picks, per learner, the words that are **new** (no approved
  card yet, or a card they have not met) or **still learning** (met under 7
  days ago, or the recognition or listening card missed in the last 14 days).
  New words are listed first, at most 8, with "and N more" behind a tap. A
  tap opens the Reading word sheet, with the card's picture and recording.
  It is shown before the first listen, like a textbook's vocabulary box,
  because it lists words, not the text. A missed production card does not
  count: it put *mieć* and *brać* in nearly every box. **After approving a
  card for a word an episode uses, run `listen.py --index`**, or the box
  keeps offering the plain gloss instead of the card.
- **Questions only after he has heard it to the end once** (the `ended`
  event, stored as `heard`). Questions read first turn listening into
  keyword-spotting. The player stays above them, sticky, so he can go back.
- **Every wrong option occurs somewhere in the story**, so recognising a word
  is not enough to pick it. See **Story questions** below for how questions
  are written since 2026-12-04. Who did what, where, and negation (*kot nie
  śpi*) are what the questions test.
- **Retry until right, but only the first answer is stored.** An episode
  always ends on a success; the first answer is what says whether he
  understood. Then "Show the text" shows the story.
- **Firestore: one top-level field, `listen: {"<episode id>": {heard, first:
  [true|false|null…], done}}`**, written with `FieldPath` because ids carry
  "-". Not in the log — `progress.py` buckets the log by `grade`. The report
  lists each episode with first-time answers.
- **On the landing**: a tile ("1 new story") while any episode is
  unfinished; afterwards the same tile in the finished style ("✓ 1 story
  done", dashed like a finished Vocab), but still tappable, because episodes
  can be re-listened. It was a quiet grey link until 2026-10-25, when the
  teacher could not find it; the Reading tile does the same.
  **An episode left unfinished for more than 7 days turns the tile green**
  (the `urge` style of the catch-up link), with "N new stories waiting for
  you!" (`epOverdue`, 2026-12-10). It goes by the episode's own date, not
  by when he last listened. That is the teacher's rule: at one episode a week,
  a student who keeps up never sees it. Evert had left 5–7 unopened for
  weeks behind the plain tile. Reading does not get it, by the teacher's
  choice, because he reads the stories on the PDFs he is sent.
  **And once, ever, a note says it out loud** (`nudgeListening`,
  2026-12-13, the teacher's request): on the first landing with an overdue
  episode, a sheet says how many stories are waiting, "no pressure", with
  Take a look / Maybe later. It is recorded in a top-level `nudges: {listen:
  ts}` field when shown, so it never comes back on a reload or another device.
  Peek and test sessions show it without recording it.
- **Stepped up a little on 2026-11-23** (episode 6), at the teacher's
  request: about 140 words and 70 seconds instead of 75 and 50, sentences
  joined with *bo, ale, więc, kiedy*, three options per question, some
  *dlaczego?*. Still linear, and each answer is still one sentence.
- ElevenLabs free tier is 10,000 characters a month, shared with card
  sentences; a one-minute episode is about 500.

## Reading stories

Added 2026-10-24. Every homework or lesson story from 2026-10-21 on is also
on a **Reading** page in the app; earlier ones stay paper-only, by request.
So **every new story gets a `--- pytania ---` section** (same format as
listening, every wrong option taken from the story) and then
`python3 tools/reading.py`. The tool includes a story only when it has
questions **and its id is in `read/approved.txt`**. Add the id only after the
teacher has read the story and said yes: on 2026-10-25 a lesson story went
live before they had seen it. The tool prints what is waiting.

- **Any word can be tapped**: a sheet at the bottom shows the headword, its
  gloss, and the card's picture and recording when it has an approved card.
  The token → headword mapping is the storycheck lemma block, so the app
  needs no Polish morphology. Names (`-`) are not tappable. Words with no
  card take their gloss from `FUNCTION_GLOSS` in the tool — never from
  vocab.csv's `notes` column, which records why a word has no card and once
  showed him "possessive; given free" for *mój*. A headword with no gloss
  fails the build.
- **Taps are counted per headword** (`reading: {"<id>": {read, first, done,
  taps}}`, outside the log like `listen`). The words he looks up are the
  words he does not know, and no card score shows that; `progress.py` lists
  them per story.
- **Questions wait behind "I've read it"**, as listening's wait for the end
  of the audio, and behave the same: retry until right, first answer kept.
  The story stays above them.
- The story on screen ends at the questions or at the first paragraph with
  a `(…)` gap: lesson files carry their gap exercises after the text, and
  those are for paper.

## Books

Added 2026-12-13, for a learner who found the stories too easy: *Kariera
Nikodema Dyzmy* (Dołęga-Mostowicz, 1932, public domain), retold part by part
at A2–B1 on its own tile, which every profile sees. How to add a part is in
`book/README.md`. The decisions, all the teacher's:

- **Public domain only.** A simplified retelling is a derivative work
  (*opracowanie*), and this site is public. In 2026 that means an author who
  died in 1955 or earlier.
- **Harder on purpose**: past tense, many new words, natural Polish. So
  storycheck's new-word errors are expected here. It still maps every token,
  and that mapping is the tap gloss. No audio. Book words do not become cards
  (not yet, anyway).
- **Parts of about 500–700 words**, two or three per original chapter (split
  by scene), eight questions each. Chapter 3 went to three shorter parts after
  the 720-word part 4 took half as many look-ups again as the others. The teacher sets the release pace. A part goes live only once its id
  is in `read/approved.txt`.
- **Nothing unpleasant is cut.** Mańka's trade, Walenty's remark about Jews:
  part of the value is seeing how people thought then. Context goes in a
  one-off English **introduction** and in **notes** (`notes.txt`, a dotted
  word with *, read on a tap). They are factual, with no moral, and they name
  a prejudice as a prejudice. The original's names are kept.
- **Be liberal with the notes** (standing rule, 2026-12-24; it replaced "two
  or three per part at most"). History, culture, daily life, places, prices,
  manners: anything that is fun or interesting to know. A note costs nothing,
  because a reader who does not care does not tap it. Check the facts.
- **Write for someone learning modern Polish** (standing rule, 2026-12-24).
  Read every draft from that side, and replace a dated word with what people
  say today: *raut* → *przyjęcie*, *posada* → *praca*. A thing that no longer
  exists (*dorożka*, *monokl*) keeps its name and gets a note. So does a dated
  form kept for character (*siadaj pan*), and the gloss says it is dated or
  rude, so that nobody learns it as normal.
- **Plain retelling, idioms cut.** Chapter 1 was revised on the day because
  the retelling had grown extras (*mruknął*, *psie pieniądze*, *raut*,
  *Pilnuj pan siebie*) and an odd Mańka scene. An idiom is cut unless it is
  useful or characteristic. Then it goes in `phrases.txt`, and a tap on any
  word of it lights up the whole phrase and shows what it means together.
- **A glossary per book**, growing part by part. It wins over a card's gloss
  because the book uses other senses, and then shows no card picture.
- Progress is saved under `reading` by part id, exactly as for a story.
  `smoke.mjs` builds every part, approved or not, through
  `reading.py --books-all`.

## Story questions

This applies to every story's `--- pytania ---`, whether for reading,
listening or a paper sheet, from 2026-12-04. A learner said the questions
could be answered without understanding the story: the right option was
written first in 110 of 169 questions and shown in that order, and it usually
copied the story's own words (*Dlaczego Ewa jest zła?* → *bo jest zmęczona i
chce spać*, verbatim). The teacher set the mechanics below the same day and
asked that the rest be guidelines, not rules.

**Enforced by `listen.questions()`**, which the reading tool and the sheets use
too:

- **Options are shuffled,** with a seed taken from the question and its
  options, so the order is the same on screen, on paper and after a reload,
  and does not depend on where the star was written. Every existing story was
  reshuffled on the day. That was safe, because progress stores the first
  answer per question, not per option. **A line starting `[order] `
  keeps its written order**, for options with a natural sequence: numbers,
  times, days, or *prawda / nieprawda / nie wiemy*.
- **A right answer that copies four words in a row from the story is
  flagged** when the story is built, for stories dated 2026-12-04 or later.
  It is a safety net, not the aim itself: a shorter copy passes the check
  and can still be answered by matching words.
- **Paper sheets take the question order from `listen.questions()`**, never
  from the file, so paper and app agree.

**What questions are for, and some ideas.** These are guidelines, not
quotas; the teacher was explicit that the outcome matters, not the form. The
aim: **a question should need the story understood, at least a little.**
Skimming for matching words should not be enough. Questions should not be
tricky either: no lures, and no false clues planted for the sake of it. Mix
the ideas below as each story suggests, and use none of them where a plain
question does the job.

- **Say the right answer in other words**, e.g. with a paraphrase, the
  opposite turned round (*bo nie może spać*), or a different construction.
  This is the one habit worth keeping in every question, because it is what
  stops word-matching. It is also the only one checked, by the copy flag above.
- **Wrong options that are true in the story but do not answer this
  question.** For *Dlaczego Sven idzie do sąsiada?*: *bo Ewa chce spać / bo
  sąsiad ma gitarę*. Good now and then, not as a template.
- **A question that puts two facts together**, or reads a little between
  the lines (*Czy Sven naprawdę lubi muzykę?*: he only says yes because he
  does not know what to say), with one clearly right answer.
- **A true / false / not-said statement**, reworded rather than quoted:
  `[order] Sven zna Kubę od dawna. | prawda | *nieprawda | nie wiemy`. Use
  *nie wiemy* only when the story really does not say.
- **For listening, go gentler.** Its difficulty is meant to come from the
  audio, and the story stays linear (see the listening section).

From before, and still sensible: wrong options come from the story's world,
*dlaczego?* questions suit the current level, and storycheck covers every
word of the questions.

## Ear training

Merged in from the sibilants repo on 2026-08-18. Forced-choice minimal
pairs: hear a word, tap which of two you heard.

- **A separate session, not cards in the vocab queue.** The interaction
  models are opposites — a flashcard is revealed and self-graded, a minimal
  pair is tapped and graded automatically — and they want different
  schedulers. SM-2 pushes a known item toward long maintenance intervals,
  which is exactly wrong for a perceptual skill measured across many
  exemplars.
- **The unit is the confusion pair, not the word.** `SETS` in `index.html`
  declares contrast families; `PAIRS` expands each into its two-way
  combinations at runtime, so `kos/kosz/koś` is three pairs. The old app
  showed all three at once, which half-reports: a miss tells you which
  confusion, but a hit only tells you he avoided both. And s-vs-sz is a
  different skill from s-vs-ś — only pair-level state can see which one he
  is failing, or aim the next trial at it.
- **Twenty trials, shrinking.** Length is set by trial count, never by
  mastery: if "done" meant clearing the failing pairs, a bad day would get
  longer exactly when he is having the worst time. The block does shrink as
  pairs retire — `clamp(round(20 * active / total), 6, 20)` — and that is
  the reward.
- **Sampling is weighted toward what he is currently failing**, and every
  active pair is guaranteed one appearance before anything repeats. Both
  were on the old repo's roadmap and never done; trials there were uniformly
  random.
- **Retirement at 9 of the last 10, and any miss un-retires.** Those two
  rules only coexist if a retired pair's window *restarts* on a miss —
  otherwise 10/10 followed by a miss is still 9/10 and the pair never comes
  back. So it does restart. Once every pair has retired, a 6-trial
  maintenance block from the longest-unseen pairs, at most every third day;
  on other days the landing shows ear training as satisfied. Never offer a
  mode you cannot fill.
- **Firestore: two new top-level fields, and `cards` is untouched.**
  `ear: { "kos|kosz": { seen, hist, last } }` where `hist` is the trailing
  ten outcomes, and `done: { "<dayMs>": ["vocab","ear"] }` pruned at 90 days.
  Putting pair items in `cards` would entangle a perceptual drill with the
  daily budgets, the unlock gates and sibling burying for no gain and real
  risk to live progress. Burying needs no exemption as a result: `kasa` is
  both a vocab note and an ear word, but an ear trial never touches `queue`.
- **Ear keys need `FieldPath`.** They carry `|` and `-`, and `done` keys are
  bare digits; none are legal in an unquoted dotted field path, so ear writes
  use `new FieldPath("ear", key)` rather than a template string. Renaming the
  ids to dodge this was rejected — the ids are `ear/raw/` folder names, and
  renaming them orphans the recordings.
- **One log shape.** Ear entries are `{card: "kos__ear", grade, ts, chose, vs}`.
  Keying `<word>__ear` matches `${noteId}__${cardType}`, and keeping `grade`
  means the day buckets, the streak and the sittings split in `progress.py`
  work untouched — attendance is unified for free. `chose` powers the
  confusion matrix. `vs` names the distractor, and is a deliberate addition
  to the merge plan's shape: on a correct answer `chose == played`, so
  without it the pair a trial belonged to is unrecoverable from the log and
  only the ten-trial window could say anything about it.
- **One streak, not two**, derived from the shared log's day buckets. Two
  streaks would let a good day on one side visibly break the other's,
  manufacturing a failure out of a success. The per-mode breakdown is fully
  available to the teacher because the log is granular; this is a display
  decision only.
- **The landing states each mode's size**, and a satisfied mode is greyed and
  not tappable — tapping in and landing on "nothing due" reads as broken
  rather than finished. When both are open ear training gets the visual
  default: it is short, it is a warm-up, and there is no
  did-I-remember-this pressure in it. Completion is read from `done`, not
  session state, so a reload or his other device does not re-offer it.
- **TTS clips are in, as extra voices, each one approved by ear.** Added
  2026-10-25 for the nine hardest sets: River, Antoni and Sarah, 83 clips
  (see `ear/takes/README.md`). More voices per word is what perceptual
  training wants, and they cost four characters each. The worry below
  about TTS not rendering the contrast still stands *as a reason to check*:
  the teacher listened to every clip and rejected one, and any new TTS
  clip goes through the same audition before it reaches `ear/raw/`.
- **`FALLBACK_TTS` is gone.** It existed so the app was testable before any
  audio existed. Worse than useless now: for c/cz/ć before recordings exist
  it would drill him against a TTS voice that may not render the contrast at
  all. Skipping sets with no audio is the right fallback and already works.
- **A `?` in the top bar opens the sibilant reminder.** Written articulatory
  instruction is thin for a contrast he cannot yet hear, and 247 clips
  already exist — so the sheet carries the sounds rather than only describing
  them: `kasa · Kasia · kasza` and `wieś · wiesz`, tap to play.

  A sheet over everything rather than a sidebar, because he uses this on a
  phone: there is no horizontal room, and a persistent panel would compete
  with the answer buttons. Available *during* a trial as well as between —
  it is reference, not an answer, and nothing in it says which word was just
  played. Hidden on vocab cards, where it would be an irrelevant control
  next to Show answer, and hidden entirely when no pair has audio.

  **Opens are counted in a new top-level field, `hints`, and deliberately
  not in the log.** `progress.py` buckets the log by `grade` for the streak,
  the day counts and the accuracy; a non-review entry would corrupt all
  three. It reports "opened N times on M days, last …", which answers the
  question worth asking — not only whether he uses it, but whether he stops,
  which would mean it has done its job.

  The Dutch on it deliberately does **not** claim he already has the
  contrast. An earlier draft anchored `ś` to *meisje* and `sz` to *sjaal*;
  standard descriptions transcribe both with [ʃ], so the anchor was
  overclaimed and risked teaching him the two Polish sounds are one. It now
  says Polish makes two sounds where Dutch makes one, and treats Dutch `sj`
  as the right neighbourhood rather than the answer. Lip protrusion is a
  practice aid, not an identification test — it varies with the neighbouring
  vowel and the speaker.

- **Pairs are not vocabulary.** Like `kind: "form"` notes they never enter
  `deck/vocab.csv`, so the word count stays honest. They live in `WORDS` and
  `SETS` in `index.html` rather than a JSON file because `ear_build.py` and
  `ear_split.py` parse them straight out of it.
- **A pair differs in the sibilant and in nothing else.** Same letters
  before it, same letters after it. The teacher caught three that broke this
  on 2026-12-11: `czy/ci`, `leci/leczy` and `kosi/koszy`. All three put the
  contrast before i/y, where it cannot be minimal at all: `ś`/`ć` before a
  vowel are spelled `si`/`ci` and take [i], while `sz`/`cz` take [ɨ],
  spelled `y`. So the vowel gives the answer away. `czy/ci` and
  `leci/leczy` came over with the sibilants repo; `kosi/koszy` was added
  here on 2026-11-22 and recorded twice before anyone noticed. They are out
  of `SETS`, and their `WORDS` entries and recordings stay so the old log
  keeps its labels. `smoke.mjs` now fails any pair whose letters around the
  contrast differ (a name's capital aside). Test the contrast word-finally
  (`leć/lecz`) or before another vowel (`cieszę/czeszę`), never before i/y.
- The old per-browser `localStorage` stats (`pl-sibilants-v1`) were dropped
  rather than migrated — per-browser, modest, and never reached the teacher.

### Recording new pairs

1. Add the words to `WORDS` and the row to `SETS` in `index.html`. They ship
   immediately and are skipped until audio exists. Only true minimal pairs:
   see the rule above, which `smoke.mjs` enforces.
2. `python3 tools/ear_split.py` — rewrites `ear/reading-order.txt`, marking
   what is already recorded and printing the `--subset` line for the rest.
3. Read the unmarked words into one take, ~1 s of silence between each.
   `--reps N` if each word is read N times in a row; the app picks one take
   at random per trial, so extra tokens stop him learning a single clip.
4. `python3 tools/ear_split.py take.wav --subset a,b,c` then
   `python3 tools/ear_build.py`. The split refuses to write anything if the
   number of segments it finds disagrees with the number expected, so a
   miscount can never quietly shift every word into the wrong folder.

**There is exactly one reading order, and it lives in
`ear/reading-order.txt`.** It is generated once, stored, and reused — not
derived from `SETS` per run. Two reasons. It deliberately keeps a contrast
set's members four or more positions apart, because reading `kos / kosz /
koś` in a row invites contrastive stress and a trainer built from
hyperarticulated tokens is easier than speech. And more importantly, order
is load-bearing: `--subset` must match what the reader actually read, and a
mismatch files an entire take into the wrong folders *while the segment
count still comes out exactly right*, so nothing downstream would catch it.

`ear_split.py` therefore validates the stored order against `WORDS`/`SETS`
on every run and refuses if they disagree, naming the words that drifted.
Adding a pair means running `--reorder`, which invalidates any sheet already
sent out and says so. The file is parsed from its `--subset` line rather
than its numbered list — the list carries `(done)` marks and column padding
meant for a person, and reading that half is how this broke the first time,
so the writer now asserts the file reads back as it was written.

**Keep the source takes.** `ear/takes/` holds every original recording with
a README giving, per file, who read it, what they read, how many repetitions
and the exact `--noise` floor that made the segment count come out right.
That floor is a property of the room rather than of the words — frank2
needed -40dB, alan1 -30dB — and without it written down a re-cut is
guesswork. `ear/raw/` and `ear/audio/` are both regenerable from these;
these are not regenerable from anything.

The 150 ms silence pad and the RMS levelling in `ear_build.py` are tuned for
frication onsets and have nothing to do with `tools/audio.py`. The ffmpeg
version check in both scripts must survive: it exists because an ancient 2013
`ffmpeg.exe` in `Python310\Scripts` once shadowed the real one on this user's
PATH and every call failed confusingly.

## Current state

Working and deployed. Firebase config is live in `index.html` and
`FIREBASE_READY` is true.

`deck/notes.json` holds **78 complete, human-approved notes** — 66 words, every
one in
`vocab.csv` marked `flashcard: yes`. Each has an image, word audio (human,
from Wikimedia Commons, except `siadać` which is TTS), sentence audio, an
example sentence with translation and gap, gloss, part of speech and IPA.
plus 12 `kind: "form"` conjugation drills. 206 cards across four types
(66 recognition, 66 listening, 62 production, 12 form); four notes carry no
`production` card (see the gloss-collision rule above).

Ear training holds **25 minimal pairs** derived from 19 contrast sets, all
recorded by Alan, Frank and Mikołaj, some with TTS voices too (see
`ear/takes/README.md`). Three pairs were taken out on 2026-12-11 for not
being minimal (see the rule under Ear training). Five more were added on
2026-12-17 and wait for audio from the Poland recording session: `leć/lecz`,
`cieszę/czeszę`, `siał/szał`, `siew/szew`, `Kaśka/kaszka` (30 pairs from 24
sets once recorded; sheet and cutting lines in `ear/takes/`).
The c/cz/ć pairs were recorded on 2026-08-24 — this line said otherwise until
2026-10-25 and sent a reminder about them round for two months.

Live since 2026-07-26 at `?u=evert`, and he is using it — ~390 reviews over
15 days, 90%+ correct in the most recent week. Three lessons taught, all in
`lessons/`, and their words are carded.

**No grammar metadata.** Gender, aspect, and declension tables were tried
and deliberately removed: this trains vocabulary, not morphology, and
sentences are free to use any inflected form (`Nie mam psa.` for `pies`).
Don't reintroduce them. For the same reason the validator does not try to
check sentence words against the allowlist — that needs a lemmatiser, and a
prefix heuristic warns on every correct sentence.

The Firestore rule **is** published — confirmed by reading and deleting
documents over the REST API with only the web key, which is exactly what the
open rule permits. Delta writes work against a real document. Documents can
be listed and deleted from here:

    K=$(grep -o 'apiKey: "[^"]*"' index.html | cut -d'"' -f2)
    curl -s "https://firestore.googleapis.com/v1/projects/flashcards-f5b40/databases/(default)/documents/progress?key=$K"

## Roadmap

Full Anki-style notes: image, audio, IPA, example sentence, gapped sentence
part of speech, short Polish definition. One note produces up to four cards
(recognition, production, listening, and `form` for conjugation drills).

Decided so far:

- **Text** (POS, definition, sentence, gap) — written by Claude in session
  per word with structured outputs. The sentence allowlist is **all of
  `deck/vocab.csv` plus all of `deck/frequency.csv`** — deliberately not just
  the words already carded (but read the warning about that list below). Restricting it to carded words was the practice
  for a while and it was a mistake: with sixty-odd words and none for people,
  sentences got assembled from whatever was sayable rather than describing
  anything, which is how *a bird that walks* and *a dog fed milk* happened.
  A word from the allowlist he has not met yet is fine — the image carries
  the meaning, and he only ever produces the one gapped word. Record any such
  word in `vocab.csv` with status `queued`: met, uncarded, cardable later.
  Simple where possible, but no simpler than the picture needs.
- **IPA** — carried in the data whether or not it's displayed. Polish
  orthography is near-phonemic, so this is low value next to audio.
- **Images** — generated with `gemini-2.5-flash-image`, ~4 euro cents each,
  billing enabled on the Gemini key (the free tier reports `limit: 0` for
  every image model — it has never been free). Flash not pro: these render
  at 800px on a phone.
- **Search before generating** (since 2026-11-30, asked by the teacher).
  `images.py --fetch` searches Unsplash, Pixabay, Openverse and Wikipedia
  (keys in `.env`; Pexels was not issuing keys). A note's `image_query`
  is the search term; a scene ("friends watching football on tv") beats the
  bare gloss. Claude looks through every candidate, narrows each word to three
  or four with `--shortlist`, and the teacher picks. Generate only what no
  photo covers. Stock photos are strongest for objects, food, places and
  plain scenes. Leave out any that would cue another card's word (a ball
  on grass is `piłka`, not `gol`), and any whose lettering spoils the card
  (see the lettering rule below) — but not photos merely because they
  contain text.
- **Every image is square.** `convert()` cuts the centre square and never
  letterboxes; the picker previews the same crop. Crop an off-centre
  subject by hand before `--assign`. 11 images from before this rule are
  not square and were left alone.

**`validate.py` prints the queue of words wanted but not carded**, split into
those already used in a sentence — he is reading them now, so they come first
— and the rest. Anything in `vocab.csv` with `flashcard: yes` and a status
short of `carded` appears. It once watched sentences only and so lost sight
of the seven day names, which arrive on the `tydzień` card image rather than
in any sentence; a queue that quietly omits things is the failure it exists
to prevent.

**Borrowing an unrecorded word into a sentence is good, not a cost.** The
sentence introduces the word in a context it has earned, `validate.py` puts
it in the queue automatically, and it gets carded next round. That is a
better selection mechanism than picking off a list, because the word arrives
with a reason to exist. Six words were carded on 2026-08-24 that way.

The constraint is not "borrow nothing" — an early draft of those six was
rewritten to borrow nothing, which was needless caution. It is only the same
test as for any card: `sierpień`, `jabłko`, `morze`, `znać` yes; `stanowić`
no. Record the borrowed word in `vocab.csv` as `queued` at the time, and it
turns up under `next` on the following run.

### `deck/frequency.csv` is half-blind — do not use it as a syllabus

**It also holds only nouns, verbs and adjectives** — all 500 rows, checked.
There is not one adverb or function word in it, so `bardzo`, `teraz`, `rano`,
`zawsze`, `często` and `dzisiaj` all read as "absent" no matter how common
they are. For any word outside those three classes the frequency test is not
merely unreliable, it is inapplicable, and the ordinary-week test is the only
one that can apply. Say so rather than reporting it as absent.

It is a **written-corpus** list: the `ARF` column is Average Reduced
Frequency, a corpus statistic, and `source_tags` holds Polish morphological
tags. News, official prose and literature is what it counts, and those
genres are full of *matters*, *situations* and *cases* and contain almost no
coffee, beds or Tuesdays.

Tested against 57 ordinary A1/A2 words, **49 are absent**: `kawa`, `herbata`,
`chleb`, `mleko`, `obiad`, `talerz`, `nóż`, `kuchnia`, `łóżko`, `krzesło`,
`buty`, `pociąg`, `autobus`, `bilet`, `sklep`, `apteka`, `poniedziałek`,
`styczeń`, `zima`, `siostra`, `zielony`, `zimny`, `spać`, `gotować`,
`płacić`, `dziękować` — and `pies` and `kot`. Meanwhile `sprawa` is rank 26,
`sposób` 39, `własny` 53, `sytuacja` 62, `przypadek` 74.

**33 of the deck's own 106 carded words are not on it at all**, including
`pies`, `kot`, `chleb`, `mleko`, `sklep`, `park`, `słońce`, `ptak`, `ryba`
and `zielony`. Those came from lessons and judgement, which is how it should
be. Four sets were once picked by leaning on the list hard, and it showed.

So: it is right about the half of the language a written corpus can see —
verbs, function words, abstract nouns. `być`, `mieć`, `robić`, `móc`,
`chcieć`, `musieć`, `pytać`, `rozumieć` all came from it correctly. It is
structurally unable to tell you which concrete everyday nouns a beginner
needs, because those are rare in print and constant in life.

**A word earns a card if either** it is in `frequency.csv`, **or** an adult
would plausibly use it in an ordinary week — food, home, clothes, transport,
time, weather, money, body, people, everyday actions. Say which of the two
applies when proposing it. If neither does, it does not go in.

There is no thematic list and deliberately so; picking ad hoc each time
weighs utility, depictability and gloss collisions better than any list. The
cost is that gaps accumulate invisibly: as of 2026-08-24 the deck had eight
ways to talk about time and no numbers, no days of the week, no clothes, no
weather, and one word each for transport and money.

**Follow the sentence's scene when it is easy, and keep the two related even
when it is not.** An image that shows what the sentence says reinforces the
card as one unit. Take it whenever the sentence is a subject doing one plain
action — `Mały kot pije mleko.` is a cat drinking milk from a bowl, and that
beats a cat standing about.

Fall back to the word alone when the sentence hinges on a **spatial relation**
(`pod ławką`, `na ławkę`, `w parku`) or needs several elements arranged just
so. Those are what these models fumble, and a wrong picture is worse than a
plain one.

But `word` basis is not licence for the two to be strangers. Even then the
picture should sit in the sentence's world where that costs nothing — same
object, same setting, same person. A card whose picture and sentence have
plainly nothing to do with each other is teaching two unrelated things at
once. `image_basis` records which was used, and the check prompt depends on
it.

Writing the sentence *after* looking at the picture is a legitimate and often
better order. Several notes here were fixed that way.

**Check the neighbouring images before writing a prompt.** `teraz` was
already a clock face and `czas` already an hourglass when `godzina` was given
a clock too — a duplicate picture is worse than a weak one, because two cards
then cue each other's word.

**But the bar is "would cue the wrong word", not "shares an element".** Over
150 images, roads and men and cups will recur, and that is fine. `duży` and
`mały` had byte-identical prompts and `godzina` repeated `teraz`; those are
duplicates. A doctor at a window and a doctor with a stethoscope are not, and
regenerating one of them was churn. Ask before "fixing" a resemblance that
only you have noticed.

**"Plain background" is for objects, not people.** It suits a single concrete
noun, where anything else in frame competes with the thing being named. Asked
for a *person*, the same phrase produces a figure marooned in a grey studio,
which looks synthetic and gives the sentence nothing to sit in. Let the scene
be wherever the sentence implies — a kitchen, a shop, a park — and simply say
nothing about the background when the sentence names no place. Do not invent
a setting for its own sake either; an unstated one is fine.

**Keep image prompts as simple as the word allows.** Every clause is a
chance to be wrong. The first `skakać` prompt asked for a cat jumping *onto*
a bench and got one jumping away — spatial relations are what these models
fumble. Describe a position ("above the bench, about to land") rather than a
direction, and drop any detail the word does not need. Two generated attempts
at *walking into an office* both walked out.

**Lettering is fine unless it spoils the card or looks broken.** Amended by
the teacher on 2026-11-30, after months of treating any text as a fault. What
is actually wrong with words in a picture is narrow: they **spell out the
answer**, which means the Polish word in any form, they **name a different
word**, or they are the **garbled
pseudo-type** image models produce. Anything else is just the world. English
is not a spoiler: a picture is on a front only on production and `form` cards,
next to the English gloss that is printed there anyway (`LAYOUT`), so the
"SHOPPING LIST" heading on the `lista` photo gives nothing away. A French
canteen menu behind two colleagues spoils nothing about `kolega`, and that
picture went in uncropped. Do not filter found photos for lettering, do not
crop text out of a supplied picture unasked, and do not flag it.

Generation prompts still say "no text or lettering", and for a different
reason: generated type comes out garbled, which is one of the real faults.
A digit is not garbled: `14` cannot give away a Polish word, and short
numerals come out right first time. Taken literally, the prompt's ban
produces a calendar with no dates, which reads as a notepad. That is what
happened to `jutro`, and `miesiąc` has the same fault. So say **"no words,
only the numbers"** whenever the object *is* its numbers: a calendar, a
clock face, a house number, a shirt, a platform sign, a keypad.

**A number card shows the digit, not that many things.** A picture of twelve
tulips is useless unless the learner counts them, and counting is exactly
what these models get wrong — see below. A numeral in the world is read at a
glance and rendered reliably: a house number, a shirt, a platform sign, a
segment display. `siedem` is a brass 7 on a front door, `dwanaście` a 12 on
the back of a football shirt, and the sentences were rewritten to match
(`Mój dom ma numer siedem.`) rather than the other way round.

**These models cannot count.** Asked for one hour marked on a dial they drew
a quarter, three times running, however the fraction was phrased. Asked for
twelve calendar pages they drew sixteen. What finally worked was stating the
count twice and forbidding the alternative — "twelve in total, no more and no
fewer". If a picture depends on a number being right, verify it by eye; the
check will not always.

`tools/images.py --check` asks a vision model specific yes/no questions and
flags rather than blocks. It caught the `skakać` direction fault on its own.
Two calibration lessons, both learned by getting 24 flags out of 43:

- Judging a `word`-basis image against the sentence is pure noise, so the
  prompt is conditional on `image_basis`. That conditioning had a side
  effect worth knowing: labelling a note `word` also silences the sentence
  question, so there was quiet pressure to label things `word` and keep the
  check quiet. Under the rule above more notes should be `sentence` basis,
  and the check should have correspondingly more to bite on.
- The bar is **misleading, not merely insufficient**. The card also shows the
  gloss and the sentence, so a picture only has to be a memory hook. Asking
  "would a learner guess this word from the picture alone" flags every verb,
  because a bird in flight does also contain a bird.

**The check asks whether text spoils the card, not whether there is text.**
Since 2026-11-30 it flags only lettering that spells the Polish word, names a
different word, or is garbled — the rule above. Before that it
asked twice over the wrong question. First it asked "is there any written
text" flat, so every card whose whole point is a digit flagged —
the numbers batch produced 8 flags of which 7 read "the image contains the
digit 8" or similar. That is how a person learns to ignore flags. When a
note's `image_prompt` contains "only the numbers", the check now asks about
*words* instead and is told digits are expected. Re-running it on the same
nine images left one flag, and that one was real: a letter B in "B2" on a
lift panel.

**The check is advisory and it misses things.** It waved through all three
wrong clocks, including one whose red arc spanned six hours, and it passed
`praca` walking out of the office twice. It reliably catches lettering and
countable errors it was told to expect. Treat an `ok` as "nothing obvious",
not as approval — look at any image whose prompt contains a number, a
direction, or a spatial relation.

Some words cannot be depicted at all — `być`, `teraz`. They keep their
flagged image; the gloss and sentence carry the meaning.

**Do not keep regenerating a bad image. Say what is wrong and stop.** Each
attempt costs money and, more to the point, a second and third roll of the
same dice usually fails the same way — the podium came back numbered 2, 2, 3
and the lift panel had 10 on four buttons, both the same counting fault, and
a reroll would not have fixed either. One regeneration after a prompt has
genuinely been rethought is fine. After that, describe the fault and let the
user supply a picture; he has done this several times and it is faster and
better than another spin. Asked on 2026-08-26.

**Do not revise an approved note to tidy something up.** Once `reviewed` is
set, changing its sentence or regenerating its image spends money and, more
to the point, spends the user's attention on re-reviewing a card he had
already signed off. Raise the observation instead and let him decide. This
applies to resemblances between images, wording you would now phrase
differently, and anything else that is an improvement rather than a fault.

**Notes are in English, and they exist to separate confusable pairs.** Where
the student's own language already carries the distinction, say so:
`znać`/`wiedzieć` cite Dutch *kennen*/*weten*, which is an exact match and
does more than any English paraphrase can.

**The front separates by meaning; the back names the rival.** Since
2026-12-04, at the teacher's request, `note` (shown on the production front)
never contains another Polish word. Until then each side of a pair named the
other on its front ("one trip, right now, is iść"), and the card stopped
testing meaning → word: he could answer "the other one from iść" from the
pair alone, and a Good then credited a word known only by association.
Opposites were the plainest case ("the other end from otworzyć" on `zamknąć`),
and build hints were near-spoilers ("niebieski is built on this" on `niebo`).
So the front says what the word means or gives the Dutch ("the movement — you
are taking a seat (Dutch: gaan zitten)"), and the rival goes in `back_note`
("already seated is siedzieć"), where seeing it straight after answering is
what fixes the contrast. 44 notes were moved that day; `smoke.mjs` fails any
production-front note that names another headword. Exempt: `nie`, and
headwords spelled like an English word in some gloss (`list`, `film`), which
the string check cannot tell from English.

**A note about the answer's form goes in `back_note`, never in `note`.**
`note` is shown on the production front, which is right for its job: he
needs "the movement, not the state" before he answers. But "the plural is uszy, not
ucha" sat above `Pies ma duże ___.` and handed over the answer, and
`dziękować`'s note on *dziękuję* did the same above `___ ojcu.` (the teacher
caught it, 2026-12-01). `back_note` is drawn on every back, in the same place
and style, and on no front. So sort every new note by its job: what the word
means, or its Dutch, goes in `note`; explaining a form, or naming the other
Polish word of a pair, goes in `back_note`.
`smoke.mjs` checks both fields' placement, and checks that the production front
does not contain the gap's answer, which it did not do before.

**A `note` must never name its own word.** It is shown on the production
*front*, where the word is the answer — so `musieć: "stronger than móc, musieć
is have to"` handed it straight over. Say "this" instead, as the siadać and
siedzieć notes do. `tools/smoke.mjs` catches it: that is what its
"production front hides the word" assertion is for, and it is why the test
compares visible text rather than the raw HTML.

**A sentence-initial gap is fine.** `validate.py` used to warn about it, on
the theory that the answer's capital is ambiguous. It is not: the blank hides
the capital, so nothing leaks before he answers, and whether the capital is
positional or lexical changes nothing he would write. Polish drops pronouns,
so `Lubię mojego psa.` cannot avoid starting with its verb — the check fired
on correct sentences, which is how a person learns to ignore warnings. It was
replaced by one that can only fire on a real fault: an answer capitalised
mid-sentence when the headword is not a proper noun.

Deferred on purpose: 4 grades instead of 2, and a stats screen.

## Working notes

- **`node --check` is not enough for index.html.** It parses; it does not
  resolve names, so it passes a file that calls a function an edit has
  deleted. That happened. Run `node tools/smoke.mjs` after any change to
  the app — it renders every card face against the real deck, drives a whole
  ear session, and catches it in a second. It works by slicing three regions
  out of `index.html` between literal markers rather than copying them, so it
  cannot drift; if a marker moves it fails loudly. A slice must not end
  inside a comment — one did, silently commenting out the block after it,
  which is why `/* ── end of ear content ── */` exists as an explicit
  boundary.
- **Verify, don't assume.** Check `git log`, `git status`, and the actual
  file contents. This file has been wrong before.
- **Fail loudly.** The user has asked explicitly for the pipeline to be
  bulletproof and to surface errors rather than swallow them. Validate at
  every boundary, make re-runs idempotent and resumable, put failures in a
  visible list rather than a log, dry-run anything that spends money.
- **Stories must sound like Polish people talk, not like a textbook.**
  The teacher flagged this on 2026-12-10. Adults in everyday narration are
  not *szczęśliwy*: "Marek jest szczęśliwy" is something nobody says, and the
  stories had used it 24 times. Say *zadowolony*, or show it some other way.
  The drafts also kept falling back on the same stock pieces: fish with rice
  whenever anyone orders, and the cat waiting hungry in the kitchen at the
  end. Vary them, and read each draft once asking "would a Pole say this?".
  If a phrase is only there because the vocabulary allows it, rewrite it or
  card the word that would make it natural.

  **Something not there is *nie ma* + genitive, never *nie jest w*.** The
  teacher caught *Telefon nie jest w lodówce* on 2026-12-15: no Pole says it.
  It is *Telefonu nie ma w lodówce*. The English "is not in" pulls the wrong
  verb in; any negated "there is / is in" wants *nie ma*.
- **Lessons are stories.** Each lesson introduces ~10 new words inside a
  short story built from the deck plus those words, because a narrative gives
  each word a hook and the story's lines can become the card sentences later.
  Words are picked from `deck/frequency.csv` *and* for whether a story can be
  written round them — utility first, coherence second. Ten a week sits under
  the 3-a-day intake cap, so a lesson is absorbed without backing up. Kept in
  `lessons/` as the teaching record; a page for use during the lesson goes to
  `out/lessons/`. Cards are made **after** the lesson, so
  only words that actually landed get carded.
- **Run `tools/storycheck.py` on every story before it goes out** — lesson
  stories, homework, anything he reads. It is not optional and it is not a
  reminder to be careful: the manual version of this check failed twice on
  2026-08-26, both times the same way, and both times by checking the draft
  against `deck/vocab.csv`.

  That file is the *sentence allowlist*. What he has actually met is a set
  less than half its size, and only the second one decides whether he can read
  a story. A word can be carded, imaged, audioed and shippable and still be
  one he has never once seen, because it is sitting unintroduced in the bank
  where the shuffle has not reached it. Fifteen such words went into one
  lesson story; three more went into the homework written to fix it.

  The story file carries its own lemma map after a `--- lemmas ---` line, and
  `--stub` writes the skeleton. Supplying that mapping by hand is deliberate.
  An earlier version guessed with stem-matching and needed four patches in
  twenty minutes — it missed every infinitive, read sentence-initial verbs as
  proper nouns, and resolved `duże` to `dużo`. Whoever writes the story has
  already made those judgements; what they cannot reliably do is check sixty
  headwords against a database, which is the half the tool keeps.

  An unmapped token is an error rather than a warning, because a token nobody
  classified is a word nobody checked.

  **`-` is checked too, because it is the one mapping the tool cannot
  verify.** It says "trust me, that is not a Polish word", and everything
  downstream then ignores the token — so it is the obvious way to silence the
  check by accident, and on 2026-09-09 it was. A homework draft said `Jak
  często czytasz?` with `często = -`, and `często` had been withdrawn from his
  deck four days earlier. The sheet passed clean because the map had told the
  tool not to look. A `-` whose token is spelled like a word in `vocab.csv` or
  `frequency.csv` is now an error.

  There is deliberately **no escape hatch** for a name that really does share
  a spelling with a deck word. One would get used, and this repo has already
  watched an optional label become the path of least resistance — see
  `image_basis` above. Rename the character instead; we choose the names.
  Checked against all 41 `-` mappings ever written here: fourteen distinct
  tokens, every one a personal name, no collision with either list.

  **The one sanctioned exception is a word to guess: `koncert = koncert ?`.**
  Added 2026-11-22, when the teacher agreed the readings had become too easy.
  A trailing `?` marks a word that is new on purpose: the sheet leaves it
  unglossed and tells him some words are new. Capped at three per story, and
  a `?` on a word he has already met is an error. Choose cognates for a Dutch
  speaker or words the sentence pins down, gloss them in reading.py's
  `FUNCTION_GLOSS` for the app's tap sheet, and add them to `vocab.csv` as
  `queued` once the story has gone out. The same decision set the new bar for
  stories: sentences joined with *bo, ale, więc, kiedy, że, który* (about 6–7
  words a sentence rather than 3–4), roughly 350 words, and mostly
  *dlaczego?* questions. See `lessons/2026-11-23-dwa-bilety.md`.
  After that lesson the teacher said this level was right and should be kept
  for every story from now on, homework included.

- **`review.py --approve` refuses a note that changed after the page was
  built.** Approving asserts a human looked at it; if the sentence or a clip
  was replaced since the page was written, nobody has looked at the version
  being approved. That is not hypothetical — three sentences and their audio
  were rewritten and approved in one step on 2026-08-28, and those clips had
  never appeared on any page. Rebuild, look, then approve. `--force` exists
  and should be explained when used.

  Note it cannot check that anyone *listened* — nothing can. It checks only
  that what is being approved is what the page last showed.

  **`review.py --show id,id` builds `problems.html`** — just those notes, in
  the order given, never dimmed, with every answer he has given each card
  type underneath. It is for looking at cards that are going wrong. It
  deliberately does **not** write `review-state.json`: that file records what
  the *approval* page showed, and a page built for another purpose must not
  change what `--approve` will accept.

- **The user spot-checks the Polish.** Generated sentences go to a real
  student, so build a review step rather than trusting generation. He caught
  `Czy mogę mieć wodę?` as a calque — Polish uses `mieć` to possess, never to
  request. Watch for English idioms carried over word-for-word; the validator
  cannot see them and neither can the generator that wrote them.
- **Use the implicit subject.** The allowlist contains no words for people,
  so sentences kept reaching for animals and came out absurd — a bird that
  walks, a dog fed milk. Polish drops pronouns, so a conjugated verb supplies
  a human subject at zero vocabulary cost: `Rano jem chleb.` is natural where
  `Pies je chleb.` is not. Prefer 1st and 2nd person for verbs, and reach for
  `deck/frequency.csv` when a sentence needs a noun the deck lacks — a
  natural sentence with one unmet common word beats a strange one.
- **`tools/audio.py --tts-words` without `--only` rebuilds every word.** The
  flag changes each clip's fingerprint, so a run meant to replace one poor
  Commons recording re-synthesised all 166 of them, deleted `ATTRIBUTION.md`
  and cleared `reviewed` on every note. Recoverable — `git checkout -- media/`
  restored the audio, and the flags were rebuilt from `git show HEAD` — but
  scope it: `--go --tts-words --only piekny`. The same applies to any flag
  that alters the fingerprint.
- **Audio is generated once and committed**, never fetched per review — a
  card is seen ~20 times, so on-demand would re-synthesise the same string
  every time and put a round-trip in front of every flip. `tools/tts.py`
  fingerprints each clip over text + voice + model, so a corrected sentence
  regenerates exactly one file. ElevenLabs, free tier, voice Antoni
  (`ErXwobaYiN019PkySvjV`), `eleven_multilingual_v2`. Key in `.env`,
  gitignored. Free-tier keys **cannot use Voice Library voices via the API**,
  only certain built-ins.

  **New sentences get varied voices, from 2026-12-02.** It was the teacher's
  idea, and their workflow: they catch a bad voice while reviewing a batch.
  `VOICES` and `SENTENCE_POOL` in `audio.py` list them, four male, four female
  and River, all English premade voices reading Polish. A sentence's
  `voice` is stored on it. **Unset means Antoni and hashes exactly as
  before**, so no existing clip was re-recorded or un-approved, and the teacher
  asked that nothing existing change. A voice is picked only for a clip that
  has never existed, so a corrected old sentence also stays Antoni. Set
  `sentence.speaker` (`f`/`m`) on any first-person sentence with a gendered
  form (*byłam*, *zmęczony*), and the pick keeps to that gender. The validator
  refuses a mismatch. The review page names the voice on every sentence. When
  the teacher rejects a voice, take it out of `SENTENCE_POOL` but leave it in
  `VOICES`.

  Synthesised **words** work, mostly. Nineteen of them are in the deck and
  only one has ever been objected to. The model is already right and is not
  the variable: word clips use `eleven_turbo_v2_5` with `language_code: "pl"`,
  because `multilingual_v2` cannot pin a language for a word with no context.

  What varies is the word. All 21 usable voices are English built-ins, so a
  Polish word whose spelling also reads as English gets the English reading —
  `lody` came back sounding like an English plural on 2026-09-03. `dziwny`,
  `siadać` and `uczyć się` are fine, because no English word looks like that
  and there is nothing to fall back on. So the question to ask of a new TTS
  word is not "is it isolated" but "could an English speaker read this".

  The key *can see* one Polish voice — **Piotr**, `S1uaQ66tHSeCjgsWYpGI`,
  `standard/pl` — and requesting it returns HTTP 402 `paid_plan_required` on
  both models. That is the fix if the plan is ever upgraded, and it would
  improve every synthesised word clip rather than one. Until then, a word
  that sounds wrong wants a human recording, not another generation.
- **Verify audio before adopting it.** A 256-byte JSON error page passes an
  existence check happily; `tts.py` writes to a temp file and only keeps it
  once ffprobe confirms real audio of non-zero length.
- **Generated pages are dark by default.** Everything this repo emits as HTML
  — the review page, the progress page, the audition pages, lesson and
  homework sheets — uses the dark palette established in `tools/review.py`:
  `--bg:#15171a`, `--card:#1d2024`, `--ink:#e6e8e6`, `--dim:#9aa0a6`,
  `--line:#2e3339`. Asked on 2026-08-26; the user reads these on a screen at
  night and a white page is the thing that hurts.

  Three details carry over from doing it to the review page:

  - **Declare `color-scheme`** in a meta tag or the native controls stay
    light — an `<audio>` player on a dark card renders as a white pill.
  - **Images need their own near-white mount** (`background:#f4f5f2`). These
    are lit photographs of objects on pale grounds, and letting a dark page
    show through the transparent edges makes them look broken.
  - **Paper stays light.** A `@media print` block puts the light palette back
    for any sheet that will be printed. Dark backgrounds print as either
    nothing or a solid black rectangle depending on the browser, and the
    lesson sheets exist to be printed. Screen is the default; paper is the
    documented exception, not an oversight.

  One class of page is exempt: anything sent to a **third party** rather than
  to the user — the reading-order sheet volunteers read from, for instance.
  They did not ask for dark and may well print it.

- Auth is an SSH key; the remote is `git@github.com:frhrpr/flashcards.git`.
  Pushing and any non-allowlisted network call need
  `dangerouslyDisableSandbox` — the sandbox denies `~/.ssh` and allows only
  github/npm/pypi. Running a Windows program (Edge, to print a sheet to PDF)
  needs it too.
- **Everything the tools write for a person to open goes in `out/`** —
  sheets, PDFs, the review and progress pages, the image inbox. Gitignored,
  one root, `deckio.out_dir()`. Windows reaches it as
  `\\wsl.localhost\Ubuntu\home\frhrpr\projects\flashcards\out`; give links
  as `file://///wsl.localhost/Ubuntu/home/frhrpr/projects/flashcards/out/...` (five slashes; two does not open when pasted).
  It was `Downloads\flashcards` until 2026-10-24: project files outside the
  project, and every write needing the sandbox lifted. Edge prints from the
  WSL path fine (`--print-to-pdf='\\wsl.localhost\...'`).
- **The Google Drive connector is read-and-create only** — no update, no
  delete, so nothing there can be maintained in place. The repo is the only
  store both sides can write to. Superseded in practice: the user works
  through Claude at this machine rather than editing files from a phone.
